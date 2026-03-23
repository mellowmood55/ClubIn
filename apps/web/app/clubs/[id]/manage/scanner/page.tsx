'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PulseLiveCode } from '@/components/pulse-live-code';
import { Switch } from '@/components/ui/switch';
import { LiveStats } from '@/components/attendance/LiveStats';
import { ClubAdminSidebar } from '@/components/layout/ClubAdminSidebar';
import { AccessDeniedPanel } from '@/components/layout/AccessDeniedPanel';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type ClubEvent = {
  id: string;
  title: string;
  startsAt: string;
  isCheckInActive?: boolean;
};

type ClubPayload = {
  id: string;
  name: string;
  events: ClubEvent[];
};

type RegisteredMember = {
  id: string;
  paymentStatus: 'PENDING' | 'PENDING_VERIFICATION' | 'PAID' | 'COMPLETED' | 'ATTENDED' | 'FAILED';
  attendanceStatus: 'NOT_ATTEMPTED' | 'FAILED' | 'PRESENT';
  user: {
    id: string;
    fullName: string | null;
    email: string;
  };
};

const ATTENDANCE_STATUS_STYLES: Record<RegisteredMember['attendanceStatus'], string> = {
  NOT_ATTEMPTED: 'border border-white/20 bg-white/10 text-white/80',
  FAILED: 'border border-red-400/45 bg-red-500/15 text-red-300',
  PRESENT: 'border border-emerald-400/45 bg-emerald-500/15 text-emerald-300',
};

export default function ScannerPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const clubId = params.id;

  const [token, setToken] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentClubRole, setCurrentClubRole] = useState<string | null>(null);
  const [clubName, setClubName] = useState('');
  const [events, setEvents] = useState<ClubEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [registeredMembers, setRegisteredMembers] = useState<RegisteredMember[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isRunningAction, setIsRunningAction] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isAccessResolved, setIsAccessResolved] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [destructiveToastMessage, setDestructiveToastMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const localToken = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const currentUserRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;
    setToken(localToken);

    if (currentUserRaw) {
      try {
        const user = JSON.parse(currentUserRaw) as { role?: string };
        setCurrentUserRole(user.role ?? null);
      } catch {
        setCurrentUserRole(null);
      }
    }

    if (!localToken) {
      setError('Login required to view live attendance code');
      return;
    }

    const loadMembershipRole = async () => {
      try {
        const res = await fetch(`${API_URL}/memberships/mine`, {
          headers: {
            Authorization: `Bearer ${localToken}`,
          },
        });

        if (!res.ok) {
          return;
        }

        const payload = (await res.json()) as Array<{ clubId: string; clubRole?: string }>;
        const current = payload.find((item) => item.clubId === clubId);
        setCurrentClubRole(current?.clubRole ?? null);
      } catch {
        setCurrentClubRole(null);
      } finally {
        setIsAccessResolved(true);
      }
    };

    void loadMembershipRole();

    const loadClub = async () => {
      try {
        const res = await fetch(`${API_URL}/clubs/${clubId}`);
        if (!res.ok) {
          throw new Error('Unable to load club events');
        }

        const payload = (await res.json()) as ClubPayload;
        setClubName(payload.name);

        const sortedEvents = [...payload.events].sort(
          (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
        );
        setEvents(sortedEvents);

        const requestedEvent = searchParams.get('eventId');
        if (requestedEvent && sortedEvents.some((event) => event.id === requestedEvent)) {
          setSelectedEventId(requestedEvent);
          return;
        }

        if (sortedEvents[0]) {
          setSelectedEventId(sortedEvents[0].id);
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load club events');
      }
    };

    void loadClub();
  }, [clubId, searchParams]);

  const selectedEvent = useMemo(
    () => events.find((event) => event.id === selectedEventId) || null,
    [events, selectedEventId],
  );

  const canAccessRecycleBin =
    currentUserRole === 'ADMIN' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'SECRETARY';

  const canAccessScanner =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'SECRETARY';

  const canRunScannerActions =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'SECRETARY';

  const isBeforeEventStart = useMemo(() => {
    if (!selectedEvent) {
      return false;
    }

    return new Date() < new Date(selectedEvent.startsAt);
  }, [selectedEvent]);

  const handleAttendanceToggle = async (checked: boolean) => {
    if (!token || !selectedEventId || isUpdatingStatus) {
      return;
    }

    if (checked && isBeforeEventStart) {
      setDestructiveToastMessage('Check-in cannot be activated before the event commences.');
      setTimeout(() => setDestructiveToastMessage(null), 2600);
      return;
    }

    setIsUpdatingStatus(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/api/events/${selectedEventId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isCheckInActive: checked }),
      });

      const payload = (await res.json().catch(() => null)) as { message?: string; isCheckInActive?: boolean } | null;
      if (!res.ok) {
        if (res.status === 400) {
          setDestructiveToastMessage(payload?.message || 'Check-in cannot be activated before the event commences.');
          setTimeout(() => setDestructiveToastMessage(null), 2600);
        }
        throw new Error(payload?.message || 'Failed to update attendance status');
      }

      const nextStatus = Boolean(payload?.isCheckInActive ?? checked);
      setEvents((prev) => prev.map((event) => (
        event.id === selectedEventId ? { ...event, isCheckInActive: nextStatus } : event
      )));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Failed to update attendance status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  useEffect(() => {
    if (!token || !selectedEventId) {
      setRegisteredMembers([]);
      return;
    }

    const loadRegisteredMembers = async () => {
      setIsLoadingMembers(true);
      try {
        const res = await fetch(`${API_URL}/api/events/${selectedEventId}/registrations`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const payload = (await res.json().catch(() => null)) as
          | { members?: RegisteredMember[]; message?: string }
          | null;

        if (!res.ok) {
          throw new Error(payload?.message || 'Failed to load guest list');
        }

        setRegisteredMembers(payload?.members ?? []);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load guest list');
      } finally {
        setIsLoadingMembers(false);
      }
    };

    void loadRegisteredMembers();
  }, [selectedEventId, token]);

  const handleExportAttendance = async () => {
    if (!token || !selectedEventId || isExporting) {
      return;
    }

    setIsExporting(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/api/events/${selectedEventId}/export-attendance`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        let message = 'Failed to export attendance';
        const payload = (await res.json().catch(() => null)) as { message?: string } | null;
        if (payload?.message) {
          message = payload.message;
        }
        throw new Error(message);
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition');
      const match = disposition?.match(/filename="?([^";]+)"?/i);
      const fallback = `attendance-${selectedEventId}.csv`;
      const fileName = match?.[1] ?? fallback;
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);

      setToastMessage('Attendance export downloaded');
      setTimeout(() => setToastMessage(null), 2400);
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : 'Failed to export attendance');
    } finally {
      setIsExporting(false);
    }
  };

  if (token && isAccessResolved && !canAccessScanner) {
    return <AccessDeniedPanel dashboardHref={`/clubs/${clubId}/manage`} />;
  }

  return (
    <section className="mx-auto w-full max-w-md space-y-5 px-4 py-6 sm:max-w-lg sm:py-8">
      <ClubAdminSidebar
        clubId={clubId}
        currentUserRole={currentUserRole}
        currentClubRole={(currentClubRole as 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' | null) ?? null}
        active="attendance"
      />

      {token && selectedEvent ? (
        <LiveStats eventId={selectedEvent.id} accessToken={token} isActive={Boolean(selectedEvent.isCheckInActive)} />
      ) : null}

      <div className="rounded-3xl border border-white/10 bg-primary p-5 shadow-glow backdrop-blur-md">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-300/40 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
          <ShieldCheck size={14} />
          Club Officer View
        </div>
        <h1 className="font-[var(--font-heading)] text-2xl font-bold text-white sm:text-3xl">Live Check-In Pulse</h1>
        <p className="mt-2 text-sm text-white/65">Show this rotating 6-digit code to students for attendance.</p>
        {canAccessRecycleBin ? (
          <div className="mt-4">
            <Link href={`/clubs/${clubId}/manage/trash`}>
              <Button type="button" variant="outline" className="w-full justify-center gap-2 border-accent/55 text-accent hover:bg-accent/10">
                <Trash2 size={14} />
                Recycle Bin
              </Button>
            </Link>
          </div>
        ) : null}
      </div>

      <div className="rounded-2xl border border-white/10 bg-primary p-4 backdrop-blur-md">
        <label htmlFor="event-select" className="text-xs font-semibold uppercase tracking-wider text-white/60">
          Event
        </label>
        <select
          id="event-select"
          className="mt-2 h-11 w-full rounded-xl border border-white/15 bg-primary/90 px-3 text-sm text-white outline-none"
          value={selectedEventId}
          onChange={(event) => setSelectedEventId(event.target.value)}
        >
          {events.length === 0 ? <option value="">No events available</option> : null}
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
            </option>
          ))}
        </select>
        {clubName ? <p className="mt-2 text-xs text-white/50">{clubName}</p> : null}

        {selectedEvent ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-primary/90 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-white/55">Activate Live Check-in</p>
                <p className="mt-1 text-xs text-white/65">
                  {selectedEvent.isCheckInActive ? 'Check-in is live for this event.' : 'Attendance is paused.'}
                </p>
              </div>
              <Switch
                checked={Boolean(selectedEvent.isCheckInActive)}
                disabled={!token || isUpdatingStatus || isBeforeEventStart || !canRunScannerActions}
                onCheckedChange={(checked) => {
                  void handleAttendanceToggle(checked);
                }}
                aria-label="Toggle attendance status"
              />
            </div>
            <p className="mt-2 text-xs text-white/60">
              Unlocks at {new Date(selectedEvent.startsAt).toLocaleString()}
            </p>

            <Button
              type="button"
              className="mt-3 w-full gap-2 bg-accent text-primary hover:bg-accent/90"
              disabled={!token || !selectedEventId || isExporting || !canRunScannerActions}
              onClick={() => {
                void handleExportAttendance();
              }}
            >
              <Download size={14} />
              {isExporting ? 'Preparing Export...' : 'Export to Excel'}
            </Button>
          </div>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</div>
      ) : null}

      {token && selectedEvent ? <PulseLiveCode eventId={selectedEvent.id} accessToken={token} /> : null}

      <div className="rounded-2xl border border-white/10 bg-primary p-4 backdrop-blur-md">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-white/65">Guest List</h2>

        {isLoadingMembers ? (
          <p className="mt-3 text-sm text-white/60">Loading registered students...</p>
        ) : registeredMembers.length === 0 ? (
          <p className="mt-3 text-sm text-white/60">No registered students yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-xl border border-white/10">
            <table className="min-w-full divide-y divide-white/10 text-sm text-white/85">
              <thead className="bg-white/5 text-xs uppercase tracking-wider text-white/60">
                <tr>
                  <th className="px-3 py-2 text-left">Name</th>
                  <th className="px-3 py-2 text-left">Email</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {registeredMembers.map((member) => (
                  <tr key={member.id}>
                    <td className="px-3 py-2">{member.user.fullName || 'Unnamed Student'}</td>
                    <td className="px-3 py-2 text-white/70">{member.user.email}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-semibold ${ATTENDANCE_STATUS_STYLES[member.attendanceStatus]}`}>
                        {member.attendanceStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {member.attendanceStatus === 'FAILED' ? (
                          <Button
                            type="button"
                            size="lg"
                            className="h-8 px-3 text-xs"
                            disabled={isRunningAction || !canRunScannerActions}
                            onClick={async () => {
                              if (!canRunScannerActions) {
                                return;
                              }

                              if (!token || !selectedEventId) {
                                return;
                              }

                              setIsRunningAction(true);
                              setError(null);

                              try {
                                const res = await fetch(
                                  `${API_URL}/api/events/${selectedEventId}/registrations/${member.user.id}/reset-attempt`,
                                  {
                                    method: 'PATCH',
                                    headers: {
                                      Authorization: `Bearer ${token}`,
                                    },
                                  },
                                );

                                const payload = (await res.json().catch(() => null)) as { message?: string } | null;
                                if (!res.ok) {
                                  throw new Error(payload?.message || 'Failed to reset attempt');
                                }

                                setRegisteredMembers((prev) =>
                                  prev.map((item) =>
                                    item.user.id === member.user.id
                                      ? { ...item, attendanceStatus: 'NOT_ATTEMPTED' }
                                      : item,
                                  ),
                                );
                                setToastMessage('Attempt reset successfully');
                                router.refresh();
                                setTimeout(() => setToastMessage(null), 2200);
                              } catch (actionError) {
                                setError(actionError instanceof Error ? actionError.message : 'Failed to reset attempt');
                              } finally {
                                setIsRunningAction(false);
                              }
                            }}
                          >
                            Reset Attempt
                          </Button>
                        ) : null}

                        <Button
                          type="button"
                          variant="mint"
                          size="lg"
                          className="h-8 px-3 text-xs"
                          disabled={isRunningAction || member.attendanceStatus === 'PRESENT' || !canRunScannerActions}
                          onClick={async () => {
                            if (!canRunScannerActions) {
                              return;
                            }

                            if (!token || !selectedEventId) {
                              return;
                            }

                            setIsRunningAction(true);
                            setError(null);

                            try {
                              const res = await fetch(
                                `${API_URL}/api/events/${selectedEventId}/registrations/${member.user.id}/mark-present`,
                                {
                                  method: 'PATCH',
                                  headers: {
                                    Authorization: `Bearer ${token}`,
                                  },
                                },
                              );

                              const payload = (await res.json().catch(() => null)) as { message?: string } | null;
                              if (!res.ok) {
                                throw new Error(payload?.message || 'Failed to mark present');
                              }

                              setRegisteredMembers((prev) =>
                                prev.map((item) =>
                                  item.user.id === member.user.id
                                    ? { ...item, attendanceStatus: 'PRESENT', paymentStatus: 'ATTENDED' }
                                    : item,
                                ),
                              );
                              setToastMessage(payload?.message || 'Student marked present');
                              router.refresh();
                              setTimeout(() => setToastMessage(null), 2200);
                            } catch (actionError) {
                              setError(actionError instanceof Error ? actionError.message : 'Failed to mark present');
                            } finally {
                              setIsRunningAction(false);
                            }
                          }}
                        >
                          Mark Present
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {toastMessage ? (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 shadow-lg backdrop-blur-sm">
          {toastMessage}
        </div>
      ) : null}

      {destructiveToastMessage ? (
        <div className="fixed bottom-5 left-5 z-50 rounded-xl border border-red-400/40 bg-red-500/15 px-4 py-3 text-sm font-semibold text-red-200 shadow-lg backdrop-blur-sm">
          {destructiveToastMessage}
        </div>
      ) : null}

      <Button type="button" variant="outline" className="w-full" onClick={() => window.history.back()}>
        Back
      </Button>
    </section>
  );
}

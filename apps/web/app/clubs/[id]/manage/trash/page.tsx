"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ClubAdminSidebar } from '@/components/layout/ClubAdminSidebar';
import { AccessDeniedPanel } from '@/components/layout/AccessDeniedPanel';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type TrashEvent = {
  id: string;
  title: string;
  startsAt: string;
  deletedAt: string | null;
  clubId: string;
  club?: {
    name: string;
  };
};

type TrashResponse = {
  events: TrashEvent[];
};

const RETENTION_DAYS = 14;

function getDaysRemaining(deletedAt: string | null) {
  if (!deletedAt) {
    return RETENTION_DAYS;
  }

  const deletedAtDate = new Date(deletedAt).getTime();
  const retentionMs = RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const expiresAt = deletedAtDate + retentionMs;
  const diffMs = expiresAt - Date.now();
  return Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}

export default function ClubTrashPage() {
  const { id: clubId } = useParams<{ id: string }>();
  const router = useRouter();

  const [events, setEvents] = useState<TrashEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutatingId, setIsMutatingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentClubRole, setCurrentClubRole] = useState<'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' | null>(null);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

    if (userRaw) {
      try {
        const user = JSON.parse(userRaw) as { role?: string };
        setCurrentUserRole(user.role ?? null);
      } catch {
        setCurrentUserRole(null);
      }
    }

    if (!token) {
      setError('Login required to access recycle bin');
      setIsLoading(false);
      return;
    }

    const loadTrash = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const [res, myMembershipRes] = await Promise.all([
          fetch(`${API_URL}/api/events/trash`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(`${API_URL}/memberships/mine`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
        ]);

        if (myMembershipRes.ok) {
          const memberships = (await myMembershipRes.json()) as Array<{ clubId: string; clubRole?: 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' }>;
          const current = memberships.find((item) => item.clubId === clubId);
          setCurrentClubRole(current?.clubRole ?? null);
        }

        const payload = (await res.json().catch(() => null)) as TrashResponse | { message?: string } | null;
        if (!res.ok) {
          const message = payload && 'message' in payload && payload.message ? payload.message : 'Failed to load recycle bin';
          throw new Error(message);
        }

        const data = payload as TrashResponse;
        const scoped = (data.events ?? []).filter((event) => event.clubId === clubId);
        setEvents(scoped);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load recycle bin');
      } finally {
        setIsLoading(false);
      }
    };

    void loadTrash();
  }, [clubId]);

  const sortedEvents = useMemo(() => {
    return [...events].sort((a, b) => {
      const aTime = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
      const bTime = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [events]);

  const canManageTrash =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON';

  if (!isLoading && !canManageTrash) {
    return <AccessDeniedPanel dashboardHref={`/clubs/${clubId}/manage`} />;
  }

  const callAction = async (eventId: string, action: 'restore' | 'hard-delete') => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) {
      setError('Login required');
      return;
    }

    if (action === 'hard-delete') {
      const firstConfirm = window.confirm('Purge this event permanently? This cannot be undone.');
      if (!firstConfirm) {
        return;
      }

      const secondConfirm = window.confirm('Final confirmation: permanently delete now?');
      if (!secondConfirm) {
        return;
      }
    }

    setIsMutatingId(eventId);
    setError(null);
    try {
      const isRestore = action === 'restore';
      const res = await fetch(
        `${API_URL}/api/events/${eventId}/${isRestore ? 'restore' : 'hard-delete'}`,
        {
          method: isRestore ? 'PATCH' : 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Action failed');
      }

      setEvents((prev) => prev.filter((event) => event.id !== eventId));
      setToastMessage(payload?.message || (isRestore ? 'Event restored' : 'Event deleted permanently'));
      setTimeout(() => setToastMessage(null), 2600);
      router.refresh();
      if (isRestore) {
        router.push(`/clubs/${clubId}`);
      }
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Action failed');
    } finally {
      setIsMutatingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <ClubAdminSidebar
        clubId={clubId}
        currentUserRole={currentUserRole}
        currentClubRole={currentClubRole}
        active="trash"
      />

      <div className="rounded-3xl border border-accent/25 bg-primary p-6 shadow-glow backdrop-blur-sm sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white sm:text-4xl">Recycle Bin</h1>
            <p className="mt-2 text-sm text-white/65">Deleted events are retained for 14 days before permanent cleanup.</p>
          </div>
          <Link href={`/clubs/${clubId}/manage`}>
            <Button type="button" variant="outline" className="border-accent/55 text-accent hover:bg-accent/10">Back to Manage</Button>
          </Link>
        </div>
      </div>

      {isLoading ? <p className="text-sm text-white/65">Loading deleted events...</p> : null}

      {error ? (
        <div className="rounded-xl border border-red-400/35 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>
      ) : null}

      {!isLoading && !error && sortedEvents.length === 0 ? (
        <div className="rounded-2xl border border-white/15 bg-primary p-6 text-sm text-white/70">
          Recycle bin is empty for this club.
        </div>
      ) : null}

      {!isLoading && !error && sortedEvents.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {sortedEvents.map((event) => {
            const daysRemaining = getDaysRemaining(event.deletedAt);
            const isCritical = daysRemaining < 3;
            return (
              <article key={event.id} className="rounded-2xl border border-dashed border-white/25 bg-primary/95 p-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03)]">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-semibold text-white">{event.title}</h2>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isCritical
                      ? 'border border-red-400/45 bg-red-500/15 text-red-200'
                      : 'border border-accent/55 bg-accent/15 text-accent'
                  }`}>
                    {daysRemaining} day{daysRemaining === 1 ? '' : 's'} remaining
                  </span>
                </div>
                <p className="mt-2 text-xs text-white/60">Starts: {new Date(event.startsAt).toLocaleString()}</p>
                <p className="mt-1 text-xs text-white/50">Deleted: {event.deletedAt ? new Date(event.deletedAt).toLocaleString() : 'Unknown'}</p>

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isMutatingId === event.id || !canManageTrash}
                    className="border-accent/55 text-accent hover:bg-accent/10"
                    onClick={() => {
                      void callAction(event.id, 'restore');
                    }}
                  >
                    Restore
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isMutatingId === event.id || !canManageTrash}
                    className="border-red-400/45 text-red-300 hover:bg-red-500/10"
                    onClick={() => {
                      void callAction(event.id, 'hard-delete');
                    }}
                  >
                    Purge
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {toastMessage ? (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 shadow-lg backdrop-blur-sm">
          {toastMessage}
        </div>
      ) : null}
    </section>
  );
}

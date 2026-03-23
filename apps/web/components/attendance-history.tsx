"use client";

import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadAttendanceCertificate } from '@/lib/certificate';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type AttendanceHistoryItem = {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  clubId: string;
  clubName: string;
  attendanceStatus: 'PRESENT';
  recordedAt: string;
};

type AttendanceHistoryResponse = {
  history: AttendanceHistoryItem[];
};

type AttendanceHistoryProps = {
  clubIdFilter?: string;
  sectionTitle?: string;
  sectionSubtitle?: string;
};

export function AttendanceHistory({
  clubIdFilter,
  sectionTitle = 'My Attendance History',
  sectionSubtitle = 'Track events where your attendance was successfully recorded.',
}: AttendanceHistoryProps) {
  const [history, setHistory] = useState<AttendanceHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [studentName, setStudentName] = useState('Student');

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const rawUser = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

    if (rawUser) {
      try {
        const user = JSON.parse(rawUser) as { fullName?: string | null; email?: string };
        setStudentName(user.fullName || user.email || 'Student');
      } catch {
        setStudentName('Student');
      }
    }

    if (!token) {
      setIsLoading(false);
      return;
    }

    const loadHistory = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const res = await fetch(`${API_URL}/api/users/me/attendance-history`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const payload = (await res.json().catch(() => null)) as
          | AttendanceHistoryResponse
          | { message?: string }
          | null;

        if (!res.ok) {
          const message = payload && 'message' in payload && payload.message
            ? payload.message
            : 'Unable to load attendance history';
          throw new Error(message);
        }

        const data = payload as AttendanceHistoryResponse;
        const allHistory = data.history ?? [];
        setHistory(clubIdFilter ? allHistory.filter((item) => item.clubId === clubIdFilter) : allHistory);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load attendance history');
      } finally {
        setIsLoading(false);
      }
    };

    void loadHistory();
  }, [clubIdFilter]);

  const committedClubIds = useMemo(() => {
    const counts = history.reduce<Record<string, number>>((acc, item) => {
      acc[item.clubId] = (acc[item.clubId] ?? 0) + 1;
      return acc;
    }, {});

    return new Set(Object.entries(counts).filter(([, count]) => count > 3).map(([clubId]) => clubId));
  }, [history]);

  return (
    <section className="rounded-3xl border border-white/10 bg-primary p-6 shadow-glow backdrop-blur-sm sm:p-8">
      <h2 className="font-[var(--font-heading)] text-2xl font-semibold text-white">{sectionTitle}</h2>
      <p className="mt-2 text-sm text-white/70">{sectionSubtitle}</p>

      {isLoading ? <p className="mt-4 text-sm text-white/65">Loading attendance history...</p> : null}

      {!isLoading && error ? (
        <p className="mt-4 rounded-lg border border-red-400/40 bg-red-500/10 p-3 text-sm text-red-200">{error}</p>
      ) : null}

      {!isLoading && !error && history.length === 0 ? (
        <p className="mt-4 text-sm text-white/65">No attendance records yet. Attend an event to build your history.</p>
      ) : null}

      {!isLoading && !error && history.length > 0 ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {history.map((item) => (
            <article key={item.eventId} className="rounded-xl border border-accent/30 bg-white/5 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-white">{item.eventTitle}</h3>
                  <p className="mt-1 text-xs text-white/70">{new Date(item.eventDate).toLocaleString()}</p>
                </div>
                <span className="rounded-full border border-accent/50 bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                  PRESENT
                </span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-sm text-white/80">{item.clubName}</p>
                {committedClubIds.has(item.clubId) ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-accent/45 bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                    <BadgeCheck size={12} />
                    Committed Member
                  </span>
                ) : null}
              </div>

              <div className="mt-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full justify-center gap-2 border-accent/45 text-accent hover:bg-accent/10"
                  onClick={() => {
                    downloadAttendanceCertificate({
                      studentName,
                      eventName: item.eventTitle,
                      eventDate: item.eventDate,
                    });
                  }}
                >
                  <Download size={14} />
                  Download Certificate
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

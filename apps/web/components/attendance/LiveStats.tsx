"use client";

import { useEffect, useMemo, useState } from 'react';

type RegisteredMember = {
  id: string;
  paymentStatus: 'PENDING' | 'PENDING_VERIFICATION' | 'PAID' | 'COMPLETED' | 'ATTENDED' | 'FAILED';
  attendanceStatus: 'NOT_ATTEMPTED' | 'FAILED' | 'PRESENT';
  checkedInAt?: string | null;
  user: {
    id: string;
    fullName: string | null;
    email: string;
  };
};

type LiveStatsProps = {
  eventId: string;
  accessToken: string;
  isActive: boolean;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

const CONFIRMED_STATUSES = new Set<RegisteredMember['paymentStatus']>(['PAID', 'COMPLETED', 'ATTENDED']);

export function LiveStats({ eventId, accessToken, isActive }: LiveStatsProps) {
  const [members, setMembers] = useState<RegisteredMember[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!eventId || !accessToken || !isActive) {
      setMembers([]);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/api/events/${eventId}/registrations`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });

        const payload = (await res.json().catch(() => null)) as
          | { members?: RegisteredMember[]; message?: string }
          | null;

        if (!res.ok) {
          throw new Error(payload?.message || 'Failed to load live stats');
        }

        if (!cancelled) {
          setMembers(payload?.members ?? []);
          setError(null);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load live stats');
        }
      }
    };

    void load();
    const interval = setInterval(() => {
      void load();
    }, 10_000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [eventId, accessToken, isActive]);

  const totalRegistered = useMemo(
    () => members.filter((member) => CONFIRMED_STATUSES.has(member.paymentStatus)).length,
    [members],
  );

  const checkedIn = useMemo(
    () => members.filter((member) => member.attendanceStatus === 'PRESENT').length,
    [members],
  );

  const progressPercent = totalRegistered === 0
    ? 0
    : Math.min(100, Math.round((checkedIn / totalRegistered) * 100));

  const recentArrivals = useMemo(() => {
    return members
      .filter((member) => member.attendanceStatus === 'PRESENT' && member.checkedInAt)
      .sort((a, b) => new Date(b.checkedInAt ?? 0).getTime() - new Date(a.checkedInAt ?? 0).getTime())
      .slice(0, 5);
  }, [members]);

  return (
    <section className="rounded-2xl border border-accent/35 bg-primary p-4 shadow-glow backdrop-blur-md">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-white/75">Enhanced Live Stats</h2>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <article className="rounded-xl border border-white/15 bg-primary/90 p-3">
          <p className="text-[11px] uppercase tracking-wide text-white/60">Total Registered</p>
          <p className="mt-1 text-2xl font-bold text-white">{totalRegistered}</p>
        </article>
        <article className="rounded-xl border border-accent/40 bg-accent/10 p-3">
          <p className="text-[11px] uppercase tracking-wide text-accent">Checked In</p>
          <p className="mt-1 text-2xl font-bold text-white">{checkedIn}</p>
        </article>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between text-xs text-white/70">
          <span>Arrival Progress</span>
          <span>{progressPercent}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full border border-white/20 bg-primary/80">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-white/10 bg-primary/90 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/60">Recent Arrivals</p>
        {recentArrivals.length === 0 ? (
          <p className="mt-2 text-xs text-white/55">No recent arrivals yet.</p>
        ) : (
          <ul className="mt-2 max-h-28 space-y-1 overflow-y-auto pr-1 text-xs text-white/80">
            {recentArrivals.map((member) => (
              <li key={member.id} className="rounded-md border border-white/10 bg-white/5 px-2 py-1">
                {(member.user.fullName || member.user.email)} verified at {new Date(member.checkedInAt as string).toLocaleTimeString()}
              </li>
            ))}
          </ul>
        )}
      </div>

      {error ? (
        <p className="mt-3 text-xs text-red-300">{error}</p>
      ) : null}
    </section>
  );
}

"use client";

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ClubAdminSidebar } from '@/components/layout/ClubAdminSidebar';
import { AccessDeniedPanel } from '@/components/layout/AccessDeniedPanel';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type GrowthPoint = {
  date: string;
  revenue: number;
};

type RevenueByEvent = {
  eventId: string;
  eventTitle: string;
  revenue: number;
};

type FinancialPayload = {
  totalRevenue: number;
  pendingPayments: number;
  growth: GrowthPoint[];
  revenueByEvent: RevenueByEvent[];
};

type ClubRole = 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' | null;

export default function FinancialsPage() {
  const { id: clubId } = useParams<{ id: string }>();
  const router = useRouter();

  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentClubRole, setCurrentClubRole] = useState<ClubRole>(null);
  const [data, setData] = useState<FinancialPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

    if (!token || !userRaw) {
      router.replace('/login');
      return;
    }

    try {
      const user = JSON.parse(userRaw) as { role?: string };
      setCurrentUserRole(user.role ?? null);
    } catch {
      router.replace('/login');
      return;
    }

    const loadFinancials = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [membershipRes, financialsRes] = await Promise.all([
          fetch(`${API_URL}/memberships/mine`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/clubs/${clubId}/financials`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (membershipRes.ok) {
          const memberships = (await membershipRes.json()) as Array<{ clubId: string; clubRole?: ClubRole }>;
          const current = memberships.find((item) => item.clubId === clubId);
          setCurrentClubRole(current?.clubRole ?? null);
        }

        const payload = (await financialsRes.json().catch(() => null)) as FinancialPayload | { message?: string } | null;
        if (!financialsRes.ok) {
          const message = payload && 'message' in payload && payload.message ? payload.message : 'Failed to load financials';
          throw new Error(message);
        }

        setData(payload as FinancialPayload);
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load financials');
      } finally {
        setIsLoading(false);
      }
    };

    void loadFinancials();
  }, [clubId, router]);

  const chartPoints = useMemo(() => {
    const points = data?.growth ?? [];
    if (points.length === 0) {
      return [] as Array<{ x: number; y: number; label: string; value: number }>;
    }

    const width = 640;
    const height = 220;
    const padX = 30;
    const padY = 20;
    const maxValue = Math.max(...points.map((point) => point.revenue), 1);

    return points.map((point, index) => {
      const x = padX + (index * (width - padX * 2)) / Math.max(points.length - 1, 1);
      const y = height - padY - (point.revenue / maxValue) * (height - padY * 2);
      return {
        x,
        y,
        label: point.date,
        value: point.revenue,
      };
    });
  }, [data]);

  const linePath = useMemo(() => {
    if (chartPoints.length === 0) {
      return '';
    }
    return chartPoints.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  }, [chartPoints]);

  const canAccessFinancials =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'TREASURER';

  if (!isLoading && !canAccessFinancials) {
    return <AccessDeniedPanel dashboardHref={`/clubs/${clubId}/manage`} />;
  }

  return (
    <section className="space-y-6">
      <ClubAdminSidebar
        clubId={clubId}
        currentUserRole={currentUserRole}
        currentClubRole={currentClubRole}
        active="treasury"
      />

      <div className="rounded-3xl border border-accent/35 bg-primary p-6 shadow-glow sm:p-8">
        <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white">Club Treasury Dashboard</h1>
        <p className="mt-2 text-sm text-white/75">Track paid revenue, pending balances, and event-wise performance.</p>
      </div>

      {isLoading ? <p className="text-sm text-white/70">Loading treasury...</p> : null}

      {error ? (
        <div className="rounded-2xl border border-red-400/35 bg-primary p-4 text-sm text-white">{error}</div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <article className="rounded-2xl border border-accent/35 bg-primary p-5">
              <p className="text-xs uppercase tracking-wider text-white/65">Total Revenue</p>
              <p className="mt-1 text-3xl font-bold text-white">KES {data.totalRevenue.toFixed(2)}</p>
            </article>
            <article className="rounded-2xl border border-white/20 bg-primary p-5">
              <p className="text-xs uppercase tracking-wider text-white/65">Pending Payments</p>
              <p className="mt-1 text-3xl font-bold text-white">KES {data.pendingPayments.toFixed(2)}</p>
            </article>
          </div>

          <article className="rounded-2xl border border-accent/35 bg-primary p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-accent">Revenue Growth</h2>
            {chartPoints.length === 0 ? (
              <p className="mt-3 text-sm text-white/70">No paid transactions yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <svg viewBox="0 0 640 220" className="h-56 w-full min-w-[620px]">
                  <rect x="0" y="0" width="640" height="220" fill="transparent" />
                  <path d={linePath} stroke="#C5A028" strokeWidth="3" fill="none" />
                  {chartPoints.map((point) => (
                    <g key={`${point.label}-${point.value}`}>
                      <circle cx={point.x} cy={point.y} r="3" fill="#C5A028" />
                    </g>
                  ))}
                </svg>
              </div>
            )}
          </article>

          <article className="rounded-2xl border border-white/20 bg-primary p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white/80">Revenue by Event</h2>
            {data.revenueByEvent.length === 0 ? (
              <p className="mt-3 text-sm text-white/70">No event revenue data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {data.revenueByEvent.map((event) => (
                  <li key={event.eventId} className="flex items-center justify-between rounded-xl border border-white/15 bg-primary/90 px-3 py-2 text-sm text-white">
                    <span>{event.eventTitle}</span>
                    <span className="font-semibold text-accent">KES {event.revenue.toFixed(2)}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </>
      ) : null}
    </section>
  );
}

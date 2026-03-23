"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CalendarDays, LayoutDashboard, Receipt, ScanLine, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ClubAdminSidebar } from '@/components/layout/ClubAdminSidebar';
import { AccessDeniedPanel } from '@/components/layout/AccessDeniedPanel';
import { EditClub } from '@/components/clubs/EditClub';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type ClubRole = 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' | null;

type ClubPayload = {
  id: string;
  name: string;
  leaderboardLabel: string;
  memberTerm: string;
  pointsTerm: string;
  secretaryRoleDescription?: string | null;
  treasurerRoleDescription?: string | null;
};

type TrashEvent = {
  id: string;
  clubId: string;
};

type TrashResponse = {
  events: TrashEvent[];
};

type FinancialResponse = {
  totalRevenue: number;
  pendingPayments: number;
  growth: Array<{ date: string; revenue: number }>;
};

type FeedbackInsightsResponse = {
  insights: Array<{
    eventId: string;
    eventTitle: string;
    averageRating: number;
    responses: number;
  }>;
};

export default function ManageHubPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const clubId = params.id;

  const [clubName, setClubName] = useState('Club');
  const [memberTerm, setMemberTerm] = useState('Member');
  const [leaderboardLabel, setLeaderboardLabel] = useState('Top Participants');
  const [pointsTerm, setPointsTerm] = useState('Points');
  const [secretaryRoleDescription, setSecretaryRoleDescription] = useState<string | null>(null);
  const [treasurerRoleDescription, setTreasurerRoleDescription] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentClubRole, setCurrentClubRole] = useState<ClubRole>(null);
  const [trashCount, setTrashCount] = useState(0);
  const [financials, setFinancials] = useState<FinancialResponse | null>(null);
  const [insights, setInsights] = useState<FeedbackInsightsResponse['insights']>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

    if (!token || !userRaw) {
      router.replace('/login');
      return;
    }

    let role: string | null = null;
    try {
      role = (JSON.parse(userRaw) as { role?: string }).role ?? null;
      setCurrentUserRole(role);
    } catch {
      router.replace('/login');
      return;
    }

    const loadHubData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [clubRes, membershipsRes, trashRes, financialRes, insightsRes] = await Promise.all([
          fetch(`${API_URL}/clubs/${clubId}`),
          fetch(`${API_URL}/memberships/mine`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/events/trash`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/clubs/${clubId}/financials`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${API_URL}/api/clubs/${clubId}/feedback-insights`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (clubRes.ok) {
          const clubPayload = (await clubRes.json()) as ClubPayload;
          setClubName(clubPayload.name || 'Club');
          setMemberTerm(clubPayload.memberTerm || 'Member');
          setLeaderboardLabel(clubPayload.leaderboardLabel || 'Top Participants');
          setPointsTerm(clubPayload.pointsTerm || 'Points');
          setSecretaryRoleDescription(clubPayload.secretaryRoleDescription ?? null);
          setTreasurerRoleDescription(clubPayload.treasurerRoleDescription ?? null);
        }

        if (membershipsRes.ok) {
          const payload = (await membershipsRes.json()) as Array<{ clubId: string; clubRole?: ClubRole }>;
          const current = payload.find((item) => item.clubId === clubId);
          setCurrentClubRole(current?.clubRole ?? null);
        }

        if (trashRes.ok) {
          const trashPayload = (await trashRes.json()) as TrashResponse;
          const scopedCount = (trashPayload.events ?? []).filter((event) => event.clubId === clubId).length;
          setTrashCount(scopedCount);
        }

        if (financialRes.ok) {
          const financialPayload = (await financialRes.json()) as FinancialResponse;
          setFinancials(financialPayload);
        } else {
          setFinancials(null);
        }

        if (insightsRes.ok) {
          const insightsPayload = (await insightsRes.json()) as FeedbackInsightsResponse;
          setInsights(insightsPayload.insights ?? []);
        } else {
          setInsights([]);
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load management hub');
      } finally {
        setIsLoading(false);
      }
    };

    void loadHubData();
  }, [clubId, router]);

  const canSeeEverything =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON';
  const isTreasurer = currentClubRole === 'TREASURER';
  const isSecretary = currentClubRole === 'SECRETARY';
  const canAccessHub = canSeeEverything || isSecretary || isTreasurer;

  if (!isLoading && !canAccessHub) {
    return <AccessDeniedPanel dashboardHref={`/clubs/${clubId}`} />;
  }

  const cards = useMemo(() => {
    const base = [
      {
        key: 'events',
        title: 'Events',
        description: 'Publish and review events that are visible to students and members.',
        href: `/clubs/${clubId}`,
        cta: 'Open Events',
        icon: CalendarDays,
        requiredRoles: ['CHAIRPERSON', 'SECRETARY'],
      },
      {
        key: 'members',
        title: `Manage ${memberTerm}s`,
        description: 'Review member records and keep club leadership aligned.',
        href: `/clubs/${clubId}/manage/members`,
        cta: 'Open Members',
        icon: Users,
        requiredRoles: ['CHAIRPERSON', 'SECRETARY', 'TREASURER'],
      },
      {
        key: 'scanner',
        title: 'Attendance Pulse',
        description: 'Monitor attendance pulse and latest arrival verification activity.',
        href: `/clubs/${clubId}/manage/scanner`,
        cta: 'Open Pulse',
        icon: ScanLine,
        requiredRoles: ['CHAIRPERSON', 'SECRETARY'],
      },
      {
        key: 'treasury',
        title: 'Treasury',
        description: 'Approve pending payment confirmations and track event-level revenue.',
        href: `/clubs/${clubId}/manage/treasury`,
        cta: 'Open Treasury',
        icon: Receipt,
        requiredRoles: ['CHAIRPERSON', 'TREASURER'],
      },
      {
        key: 'trash',
        title: 'Recycle Bin',
        description: 'Restore deleted events or purge expired items before retention ends.',
        href: `/clubs/${clubId}/manage/trash`,
        cta: 'Open Recycle Bin',
        icon: Trash2,
        requiredRoles: ['CHAIRPERSON', 'SECRETARY'],
      },
    ];

    return base.filter((card) => {
      if (canSeeEverything) {
        return true;
      }

      if (!currentClubRole) {
        return false;
      }

      return card.requiredRoles.includes(currentClubRole);
    });
  }, [clubId, canSeeEverything, currentClubRole, memberTerm]);

  const growthPreview = (financials?.growth ?? []).slice(-6);
  const previewMax = Math.max(...growthPreview.map((item) => item.revenue), 1);

  return (
    <section className="space-y-8">
      <ClubAdminSidebar
        clubId={clubId}
        currentUserRole={currentUserRole}
        currentClubRole={currentClubRole}
        active="hub"
      />

      <div className="rounded-3xl border border-accent/35 bg-primary p-6 shadow-glow sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
          <LayoutDashboard size={14} />
          Management Hub
        </div>
        <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white sm:text-4xl">
          {clubName} Hub
        </h1>
        <p className="mt-2 text-sm text-white/75">
          Central control for members, attendance pulse, treasury analytics, and club insights.
        </p>
      </div>

      {(currentUserRole === 'ADMIN' || currentUserRole === 'PATRON') ? (
        <EditClub
          clubId={clubId}
          clubName={clubName}
          initialLeaderboardLabel={leaderboardLabel}
          initialMemberTerm={memberTerm}
          initialPointsTerm={pointsTerm}
          initialSecretaryRoleDescription={secretaryRoleDescription}
          initialTreasurerRoleDescription={treasurerRoleDescription}
          onSaved={(payload) => {
            setLeaderboardLabel(payload.leaderboardLabel);
            setMemberTerm(payload.memberTerm);
            setPointsTerm(payload.pointsTerm);
            setSecretaryRoleDescription(payload.secretaryRoleDescription);
            setTreasurerRoleDescription(payload.treasurerRoleDescription);
          }}
        />
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-red-400/35 bg-primary p-4 text-sm text-white">
          {error}
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          const isTrash = card.key === 'trash';
          const isTreasuryCard = card.key === 'treasury';

          return (
            <article key={card.key} className="rounded-2xl border border-accent/25 bg-primary p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.03)]">
              <div className="flex items-start justify-between gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-accent/45 bg-accent/15 text-accent">
                  <Icon size={18} />
                </span>
                {isTrash ? (
                  <span className="rounded-full border border-accent/55 bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent">
                    {trashCount}
                  </span>
                ) : null}
              </div>

              <h2 className="mt-4 text-lg font-semibold text-white">{card.title}</h2>
              <p className="mt-2 text-sm text-white/75">{card.description}</p>

              {isTreasuryCard && financials ? (
                <div className="mt-3 rounded-xl border border-accent/30 bg-primary/90 p-3">
                  <p className="text-xs text-white/70">Total: KES {financials.totalRevenue.toFixed(2)}</p>
                  <div className="mt-2 flex h-10 items-end gap-1">
                    {growthPreview.length === 0 ? (
                      <p className="text-xs text-white/60">No trend data yet.</p>
                    ) : (
                      growthPreview.map((point, index) => (
                        <div
                          key={`${point.date}-${index}`}
                          className="w-2 rounded-t bg-accent"
                          style={{ height: `${Math.max(8, Math.round((point.revenue / previewMax) * 36))}px` }}
                          title={`${point.date}: KES ${point.revenue.toFixed(2)}`}
                        />
                      ))
                    )}
                  </div>
                </div>
              ) : null}

              <Link href={card.href} className="mt-4 block">
                <Button type="button" className="w-full bg-accent text-primary hover:bg-accent/90" disabled={isLoading}>
                  {card.cta}
                </Button>
              </Link>
            </article>
          );
        })}
      </div>

      {canSeeEverything ? (
        <article className="rounded-2xl border border-white/20 bg-primary p-5">
          <h2 className="text-lg font-semibold text-white">Insights</h2>
          <p className="mt-1 text-sm text-white/70">Average rating by past event.</p>

          {insights.length === 0 ? (
            <p className="mt-3 text-sm text-white/65">No feedback insights available yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {insights.map((item) => (
                <li key={item.eventId} className="flex items-center justify-between rounded-xl border border-white/15 bg-primary/90 px-3 py-2 text-sm text-white">
                  <span>{item.eventTitle}</span>
                  <span className="text-accent">{item.averageRating.toFixed(1)} / 5 ({item.responses})</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      ) : null}
    </section>
  );
}

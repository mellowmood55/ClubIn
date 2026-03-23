"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ClubAdminSidebar } from '@/components/layout/ClubAdminSidebar';
import { AccessDeniedPanel } from '@/components/layout/AccessDeniedPanel';
import { useTreasurerNotifications } from '@/hooks/useTreasurerNotifications';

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

type PendingVerification = {
  rsvpId: string;
  eventId: string;
  eventTitle: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  amount: number;
  currency: string;
  requestedAt: string;
};

type RecentCollection = {
  rsvpId: string;
  eventTitle: string;
  studentName: string;
  amount: number;
  currency: string;
  confirmedAt: string;
};

type ExpenseItem = {
  id: string;
  description: string;
  amount: number;
  date: string;
};

type FinancialPayload = {
  total?: number;
  totalRevenue: number;
  pendingRevenue: number;
  totalExpenses: number;
  netBalance: number;
  pendingPayments: number;
  growth: GrowthPoint[];
  revenueByEvent: RevenueByEvent[];
  topEvent: string;
  recentCollections: RecentCollection[];
  pending?: PendingVerification[];
  payments?: PendingVerification[];
  pendingVerifications: PendingVerification[];
};

type ClubRole = 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' | null;

export default function TreasuryPage() {
  const { id: clubId } = useParams<{ id: string }>();
  const router = useRouter();

  const [token, setToken] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentClubRole, setCurrentClubRole] = useState<ClubRole>(null);
  const [data, setData] = useState<FinancialPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [notificationMessage, setNotificationMessage] = useState<string | null>(null);
  const [verifyingRsvpId, setVerifyingRsvpId] = useState<string | null>(null);
  const [latestNotifiedRequestId, setLatestNotifiedRequestId] = useState<string | null>(null);
  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [isAddingExpense, setIsAddingExpense] = useState(false);

  const totalRevenue = Number(data?.totalRevenue ?? 0);
  const pendingRevenue = Number(data?.pendingRevenue ?? 0);
  const totalExpenses = Number(data?.totalExpenses ?? 0);
  const netBalance = Number(data?.netBalance ?? totalRevenue - totalExpenses);
  const topEventName = data?.topEvent || 'N/A';

  const loadFinancials = useCallback(
    async (accessToken: string) => {
      setIsLoading(true);
      setError(null);

      try {
        const [membershipRes, financialsRes, expensesRes] = await Promise.all([
          fetch(`${API_URL}/memberships/mine`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          }),
          fetch(`${API_URL}/api/clubs/${clubId}/financials`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          }),
          fetch(`${API_URL}/api/clubs/${clubId}/expenses`, {
            headers: { Authorization: `Bearer ${accessToken}` },
          }),
        ]);

        if (membershipRes.ok) {
          const memberships = (await membershipRes.json()) as Array<{ clubId: string; clubRole?: ClubRole }>;
          const current = memberships.find((item) => item.clubId === clubId);
          setCurrentClubRole(current?.clubRole ?? null);
        }

        const payload = (await financialsRes.json().catch(() => null)) as FinancialPayload | { message?: string } | null;
        if (!financialsRes.ok) {
          const message = payload && 'message' in payload && payload.message ? payload.message : 'Failed to load treasury';
          throw new Error(message);
        }

        setData(payload as FinancialPayload);

        const expensePayload = (await expensesRes.json().catch(() => [])) as ExpenseItem[] | { message?: string };
        if (expensesRes.ok && Array.isArray(expensePayload)) {
          setExpenses(expensePayload);
        } else {
          setExpenses([]);
        }
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load treasury');
      } finally {
        setIsLoading(false);
      }
    },
    [clubId],
  );

  useEffect(() => {
    const accessToken = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

    if (!accessToken || !userRaw) {
      router.replace('/login');
      return;
    }

    setToken(accessToken);

    try {
      const user = JSON.parse(userRaw) as { role?: string };
      setCurrentUserRole(user.role ?? null);
    } catch {
      router.replace('/login');
      return;
    }

    void loadFinancials(accessToken);
  }, [clubId, router, loadFinancials]);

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

  const canAccessTreasury =
    currentUserRole === 'ADMIN' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'TREASURER';

  const {
    pendingCount,
    requests,
  } = useTreasurerNotifications(clubId, token, canAccessTreasury);

  useEffect(() => {
    const newest = requests[0];
    if (!newest) {
      return;
    }

    if (!latestNotifiedRequestId) {
      setLatestNotifiedRequestId(newest.id);
      return;
    }

    if (newest.id !== latestNotifiedRequestId) {
      setLatestNotifiedRequestId(newest.id);
      setNotificationMessage(`New Payment Pending! ${newest.studentName} is awaiting verification.`);
    }
  }, [requests, latestNotifiedRequestId]);

  const handleVerify = async (rsvpId: string) => {
    if (!token) {
      return;
    }

    setVerifyingRsvpId(rsvpId);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${clubId}/finance/verify/${rsvpId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to verify payment');
      }

      setToastMessage(payload?.message || 'Payment verified successfully');
      setTimeout(() => setToastMessage(null), 2400);
      await loadFinancials(token);
      router.refresh();
    } catch (verifyError) {
      setError(verifyError instanceof Error ? verifyError.message : 'Failed to verify payment');
    } finally {
      setVerifyingRsvpId(null);
    }
  };

  const handleAddExpense = async () => {
    if (!token) {
      return;
    }

    const description = expenseDescription.trim();
    const amount = Number(expenseAmount);

    if (!description) {
      setError('Expense description is required');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Expense amount must be greater than 0');
      return;
    }

    setError(null);
    setIsAddingExpense(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${clubId}/expenses`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ description, amount }),
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to add expense');
      }

      setToastMessage('Expense added successfully');
      setTimeout(() => setToastMessage(null), 2400);
      setExpenseDescription('');
      setExpenseAmount('');
      setIsExpenseModalOpen(false);
      await loadFinancials(token);
      router.refresh();
    } catch (addExpenseError) {
      setError(addExpenseError instanceof Error ? addExpenseError.message : 'Failed to add expense');
    } finally {
      setIsAddingExpense(false);
    }
  };

  if (!isLoading && !canAccessTreasury) {
    return <AccessDeniedPanel dashboardHref={`/clubs/${clubId}/manage`} />;
  }

  return (
    <section className="space-y-6">
      <ClubAdminSidebar
        clubId={clubId}
        currentUserRole={currentUserRole}
        currentClubRole={currentClubRole}
        active="treasury"
        pendingVerificationCount={pendingCount}
      />

      <div className="rounded-3xl border border-accent/35 bg-primary p-6 shadow-glow sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white">Treasury Verification Desk</h1>
            <p className="mt-2 text-sm text-white/75">Confirm pending student payments, track expenses, and monitor net club balance.</p>
          </div>
          <Button
            type="button"
            className="bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90"
            onClick={() => setIsExpenseModalOpen(true)}
          >
            Add Expense
          </Button>
        </div>
      </div>

      {isLoading ? <p className="text-sm text-white/70">Loading treasury...</p> : null}

      {error ? (
        <div className="rounded-2xl border border-red-400/35 bg-primary p-4 text-sm text-white">{error}</div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <article className="rounded-2xl border-2 border-[#C5A028] bg-[#1B2238] p-6">
              <p className="text-xs uppercase tracking-widest text-[#C5A028]/80">Total Collected</p>
              <p className="mt-3 text-4xl font-bold text-[#C5A028]">
                KES {totalRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="mt-1 text-xs text-white/60">From {(data.payments ?? data.pendingVerifications)?.length ?? 0} confirmed payments</p>
            </article>

            <article className="rounded-2xl border-2 border-[#C5A028] bg-[#1B2238] p-6">
              <p className="text-xs uppercase tracking-widest text-[#C5A028]/80">Awaiting Verification</p>
              <p className="mt-3 text-4xl font-semibold text-[#C5A028]/75">
                KES {pendingRevenue.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="mt-1 text-xs text-white/60">From {pendingCount} requests awaiting verification</p>
            </article>

            <article className="rounded-2xl border-2 border-[#C5A028] bg-[#1B2238] p-6">
              <p className="text-xs uppercase tracking-widest text-[#C5A028]/80">Highest Earning Event</p>
              <p className="mt-3 truncate text-xl font-bold text-white">{topEventName}</p>
            </article>

            <article className="rounded-2xl border-2 border-white/70 bg-[#1B2238] p-6">
              <p className="text-xs uppercase tracking-widest text-white/80">Net Balance</p>
              <p className="mt-3 text-4xl font-bold text-white">
                KES {netBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="mt-1 text-xs text-white/65">
                Revenue KES {totalRevenue.toFixed(2)} - Expenses KES {totalExpenses.toFixed(2)}
              </p>
            </article>
          </div>

          <article className="rounded-2xl border border-white/20 bg-primary p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white/80">Pending Payments</h2>
            {((data.payments ?? data.pendingVerifications)?.length ?? 0) > 0 ? (
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-left text-sm text-white">
                  <thead className="text-xs uppercase tracking-wide text-white/65">
                    <tr>
                      <th className="pb-2 pr-4">Student</th>
                      <th className="pb-2 pr-4">Event</th>
                      <th className="pb-2 pr-4">Amount</th>
                      <th className="pb-2 pr-4">Requested</th>
                      <th className="pb-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.payments ?? data.pendingVerifications).map((item) => (
                      <tr key={item.rsvpId} className="border-t border-white/10">
                        <td className="py-2 pr-4">
                          <p>{item.studentName}</p>
                          <p className="text-xs text-white/65">{item.studentEmail}</p>
                        </td>
                        <td className="py-2 pr-4">{item.eventTitle}</td>
                        <td className="py-2 pr-4">{item.currency} {item.amount.toFixed(2)}</td>
                        <td className="py-2 pr-4">{new Date(item.requestedAt).toLocaleString()}</td>
                        <td className="py-2 text-right">
                          <Button
                            type="button"
                            className="bg-accent text-primary hover:bg-accent/90"
                            disabled={verifyingRsvpId === item.rsvpId}
                            onClick={() => {
                              void handleVerify(item.rsvpId);
                            }}
                          >
                            {verifyingRsvpId === item.rsvpId ? 'Loading...' : 'Confirm Receipt'}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-3 text-sm text-white/70">No pending payments at the moment. You are all caught up! ✨</p>
            )}
          </article>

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

          <article className="rounded-2xl border border-[#C5A028]/40 bg-[#1B2238]/50 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C5A028]">Recent Collections</h2>
            {(data.recentCollections?.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-white/60">No confirmed payments yet.</p>
            ) : (
              <div className="mt-3 space-y-2">
                {(data.recentCollections ?? []).map((collection) => (
                  <div
                    key={collection.rsvpId}
                    className="flex items-center justify-between rounded-lg border border-[#C5A028]/20 bg-primary/60 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-white">{collection.studentName}</p>
                      <p className="truncate text-xs text-white/60">{collection.eventTitle}</p>
                    </div>
                    <div className="ml-3 flex flex-col items-end">
                      <p className="font-semibold text-[#C5A028]">
                        {collection.currency} {collection.amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                      <p className="text-xs text-white/50">
                        {new Date(collection.confirmedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="rounded-2xl border border-[#C5A028]/40 bg-[#1B2238]/50 p-5">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[#C5A028]">Recent Expenses</h2>
            {expenses.length === 0 ? (
              <p className="mt-3 text-sm text-white/60">No expenses logged yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-left text-sm text-white">
                  <thead className="text-xs uppercase tracking-wide text-white/65">
                    <tr>
                      <th className="pb-2 pr-4">Description</th>
                      <th className="pb-2 pr-4">Amount</th>
                      <th className="pb-2">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.slice(0, 10).map((expense) => (
                      <tr key={expense.id} className="border-t border-white/10">
                        <td className="py-2 pr-4">{expense.description}</td>
                        <td className="py-2 pr-4 text-[#C5A028]">KES {Number(expense.amount).toFixed(2)}</td>
                        <td className="py-2">{new Date(expense.date).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </article>
        </>
      ) : null}

      <Dialog open={isExpenseModalOpen} onOpenChange={setIsExpenseModalOpen}>
        <DialogContent className="border border-[#C5A028]/35 bg-[#1B2238]">
          <DialogHeader>
            <DialogTitle>Add Expense</DialogTitle>
            <DialogDescription>Record a new club expense for treasury tracking.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-wide text-white/75">Description</label>
                <Input
                  value={expenseDescription}
                  onChange={(event) => setExpenseDescription(event.target.value)}
                  placeholder="e.g. Venue transport"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs uppercase tracking-wide text-white/75">Amount (KES)</label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={expenseAmount}
                  onChange={(event) => setExpenseAmount(event.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsExpenseModalOpen(false)}
              disabled={isAddingExpense}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                void handleAddExpense();
              }}
              disabled={isAddingExpense}
            >
              {isAddingExpense ? 'Saving...' : 'Save Expense'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {toastMessage ? (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 shadow-lg backdrop-blur-sm">
          {toastMessage}
        </div>
      ) : null}

      {notificationMessage ? (
        <div className="fixed right-5 top-5 z-50 max-w-md rounded-xl border border-[#C5A028]/55 bg-[#1B2238] px-4 py-3 text-sm font-semibold text-[#C5A028] shadow-lg backdrop-blur-sm">
          <div className="flex items-start justify-between gap-3">
            <p>{notificationMessage}</p>
            <button
              type="button"
              className="text-xs uppercase tracking-wide text-[#C5A028]/85 hover:text-[#C5A028]"
              onClick={() => setNotificationMessage(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

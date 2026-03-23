"use client";

import { useEffect, useState } from 'react';
import { ShieldCheck, UsersRound } from 'lucide-react';
import { useRouter } from 'next/navigation';

type UserRole = 'STUDENT' | 'PATRON' | 'ADMIN';

type CurrentUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: UserRole;
};

type AdminUser = {
  id: string;
  email: string;
  fullName: string | null;
  role: UserRole;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export default function AdminPage() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [totalClubs, setTotalClubs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const bootstrap = async () => {
      if (typeof window === 'undefined') {
        return;
      }

      const token = window.localStorage.getItem('clubin.accessToken');
      const serializedUser = window.localStorage.getItem('clubin.currentUser');
      const currentUser = serializedUser ? (JSON.parse(serializedUser) as CurrentUser) : null;

      if (!token || currentUser?.role !== 'ADMIN') {
        router.replace('/login');
        return;
      }

      try {
        const [usersResponse, clubsResponse] = await Promise.all([
          fetch(`${API_URL}/admin/users`, {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }),
          fetch(`${API_URL}/clubs`),
        ]);

        if (!usersResponse.ok) {
          throw new Error('Failed to load users');
        }

        const usersData = (await usersResponse.json()) as AdminUser[];
        setUsers(usersData);

        if (clubsResponse.ok) {
          const clubsData = (await clubsResponse.json()) as Array<{ id: string }>;
          setTotalClubs(clubsData.length);
        }
      } catch (adminError) {
        setError(adminError instanceof Error ? adminError.message : 'Failed to load users');
      } finally {
        setLoading(false);
      }
    };

    void bootstrap();
  }, [router]);

  const handleRoleToggle = async (targetUser: AdminUser) => {
    if (typeof window === 'undefined') {
      return;
    }

    const token = window.localStorage.getItem('clubin.accessToken');
    if (!token) {
      router.replace('/login');
      return;
    }

    if (targetUser.role === 'ADMIN') {
      return;
    }

    const nextRole: UserRole = targetUser.role === 'PATRON' ? 'STUDENT' : 'PATRON';
    setUpdatingUserId(targetUser.id);
    setError(null);

    // Optimistic update so UI reacts immediately.
    setUsers((currentUsers) =>
      currentUsers.map((user) => (user.id === targetUser.id ? { ...user, role: nextRole } : user)),
    );

    try {
      const response = await fetch(`${API_URL}/admin/users/${targetUser.id}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });

      if (!response.ok) {
        throw new Error('Failed to update role');
      }

      const updatedUser = (await response.json()) as AdminUser;
      setUsers((currentUsers) =>
        currentUsers.map((user) => (user.id === updatedUser.id ? { ...user, role: updatedUser.role } : user)),
      );
    } catch (roleError) {
      // Roll back optimistic update if API fails.
      setUsers((currentUsers) =>
        currentUsers.map((user) => (user.id === targetUser.id ? { ...user, role: targetUser.role } : user)),
      );
      setError(roleError instanceof Error ? roleError.message : 'Failed to update role');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const totalStudents = users.filter((user) => user.role === 'STUDENT').length;
  const totalPatrons = users.filter((user) => user.role === 'PATRON').length;

  if (loading) {
    return (
      <section className="flex min-h-[calc(100vh-9rem)] items-center justify-center">
        <div className="text-sm text-white/75">Loading admin panel...</div>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 backdrop-blur-sm">
        <h1 className="font-[var(--font-heading)] text-3xl font-semibold text-white">Admin Control Center</h1>
        <p className="mt-2 text-sm text-white/70">Manage user access tiers and monitor network growth in real time.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-primary/30 bg-primary/10 p-5 shadow-glow">
          <p className="text-xs uppercase tracking-wider text-white/60">Total Students</p>
          <p className="mt-3 text-3xl font-semibold text-white">{totalStudents}</p>
        </div>
        <div className="rounded-2xl border border-accent/35 bg-accent/10 p-5 shadow-[0_0_20px_rgba(45,212,191,0.32)]">
          <p className="text-xs uppercase tracking-wider text-white/60">Total Patrons</p>
          <p className="mt-3 text-3xl font-semibold text-white">{totalPatrons}</p>
        </div>
        <div className="rounded-2xl border border-white/15 bg-white/[0.05] p-5 shadow-[0_0_24px_rgba(255,255,255,0.06)]">
          <p className="text-xs uppercase tracking-wider text-white/60">Total Clubs</p>
          <p className="mt-3 text-3xl font-semibold text-white">{totalClubs}</p>
        </div>
      </div>

      {error ? <p className="text-sm text-red-300">{error}</p> : null}

      <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] backdrop-blur-sm">
        <table className="min-w-full divide-y divide-white/10 text-left text-sm text-white/85">
          <thead className="bg-white/[0.03] text-white/60">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {users.map((user) => {
              const isAdmin = user.role === 'ADMIN';
              const isSaving = updatingUserId === user.id;
              const actionLabel = user.role === 'PATRON' ? 'Make Student' : 'Make Patron';

              return (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <UsersRound size={14} className="text-white/45" />
                      <span>{user.fullName || 'Unnamed user'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-white/70">{user.email}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/25 px-3 py-1 text-xs font-medium">
                      {isAdmin ? <ShieldCheck size={13} /> : null}
                      {user.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={isAdmin || isSaving}
                      onClick={() => void handleRoleToggle(user)}
                      className="rounded-xl border border-accent/35 bg-accent/15 px-3 py-2 text-xs font-semibold text-accent transition hover:bg-accent/25 disabled:cursor-not-allowed disabled:border-white/10 disabled:bg-white/5 disabled:text-white/40"
                    >
                      {isAdmin ? 'Protected' : isSaving ? 'Updating...' : actionLabel}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

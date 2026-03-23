"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ClubAdminSidebar } from '@/components/layout/ClubAdminSidebar';
import { AccessDeniedPanel } from '@/components/layout/AccessDeniedPanel';
import { ClubRoleValue, formatClubRole } from '@/components/role-selector';
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuStyledContent,
  DropdownMenuStyledLabel,
  DropdownMenuStyledRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type MemberRow = {
  id: string;
  userId: string;
  clubId: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  clubRole: ClubRoleValue;
  createdAt: string;
  user: {
    id: string;
    fullName: string | null;
    email: string;
  };
};

type ClubInfo = {
  id: string;
  name: string;
  createdById: string;
  memberTerm?: string;
  secretaryRoleDescription?: string | null;
  treasurerRoleDescription?: string | null;
};

export default function ManageMembersPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const clubId = params.id;

  const [club, setClub] = useState<ClubInfo | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingMembershipId, setUpdatingMembershipId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);
  const [currentClubRole, setCurrentClubRole] = useState<ClubRoleValue | null>(null);
  const [secretaryRoleDescription, setSecretaryRoleDescription] = useState('');
  const [treasurerRoleDescription, setTreasurerRoleDescription] = useState('');
  const [isSavingRoleDescriptions, setIsSavingRoleDescriptions] = useState(false);

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    const userRaw = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

    if (!token || !userRaw) {
      router.replace('/login');
      return;
    }

    let globalRole: string | null = null;
    try {
      globalRole = (JSON.parse(userRaw) as { role?: string }).role ?? null;
      setCurrentUserRole(globalRole);
    } catch {
      router.replace('/login');
      return;
    }

    const loadMembers = async () => {
      try {
        const [membershipsRes, myMembershipRes] = await Promise.all([
          fetch(`${API_URL}/clubs/${clubId}/memberships`, {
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
          const myMemberships = (await myMembershipRes.json()) as Array<{ clubId: string; clubRole?: ClubRoleValue }>;
          const current = myMemberships.find((item) => item.clubId === clubId);
          setCurrentClubRole(current?.clubRole ?? null);
        }

        if (membershipsRes.status === 403) {
          setError('Only club leadership can view member records.');
          return;
        }

        if (!membershipsRes.ok) {
          throw new Error('Failed to load members');
        }

        const payload = (await membershipsRes.json()) as { club: ClubInfo; memberships: MemberRow[] };
        setClub(payload.club);
        setMembers(payload.memberships);
        setSecretaryRoleDescription(payload.club.secretaryRoleDescription ?? '');
        setTreasurerRoleDescription(payload.club.treasurerRoleDescription ?? '');
      } catch {
        setError('Could not load members. Please try again.');
      } finally {
        setIsLoading(false);
      }
    };

    void loadMembers();
  }, [clubId, router]);

  const canManageRoles =
    currentUserRole === 'PATRON' ||
    currentUserRole === 'ADMIN' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'SECRETARY';
  const canAccessMembers =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'SECRETARY' ||
    currentClubRole === 'TREASURER';

  if (!isLoading && !canAccessMembers) {
    return <AccessDeniedPanel dashboardHref={`/clubs/${clubId}/manage`} />;
  }

  const handleRoleChange = async (membershipId: string, nextRole: ClubRoleValue) => {
    if (!canManageRoles) return;

    const token = localStorage.getItem('clubin.accessToken');
    if (!token) return;

    const previous = members;
    setUpdatingMembershipId(membershipId);
    setMembers((prev) => prev.map((row) => (row.id === membershipId ? { ...row, clubRole: nextRole } : row)));

    try {
      const res = await fetch(`${API_URL}/memberships/${membershipId}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ clubRole: nextRole }),
      });

      if (!res.ok) {
        throw new Error('Failed to update role');
      }

      const updated = (await res.json()) as MemberRow;
      setMembers((prev) => prev.map((row) => (row.id === membershipId ? { ...row, ...updated } : row)));
      setToastMessage('Role updated successfully');
      setTimeout(() => setToastMessage(null), 2200);
    } catch {
      setMembers(previous);
    } finally {
      setUpdatingMembershipId(null);
    }
  };

  const handleSaveRoleDescriptions = async () => {
    if (!canManageRoles) return;

    const token = localStorage.getItem('clubin.accessToken');
    if (!token || isSavingRoleDescriptions) return;

    setIsSavingRoleDescriptions(true);
    try {
      const res = await fetch(`${API_URL}/api/clubs/${clubId}/branding`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          secretaryRoleDescription: secretaryRoleDescription.trim() || null,
          treasurerRoleDescription: treasurerRoleDescription.trim() || null,
        }),
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to save role descriptions');
      }

      setToastMessage('Role descriptions updated successfully');
      setTimeout(() => setToastMessage(null), 2200);
    } catch (saveError) {
      setToastMessage(saveError instanceof Error ? saveError.message : 'Failed to save role descriptions');
      setTimeout(() => setToastMessage(null), 2200);
    } finally {
      setIsSavingRoleDescriptions(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (error) {
    return (
      <section className="space-y-6">
        <ClubAdminSidebar
          clubId={clubId}
          currentUserRole={currentUserRole}
          currentClubRole={currentClubRole}
          active="members"
        />

        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-6 text-center text-red-300">
          <p className="font-semibold">{error}</p>
          <Button variant="mint" className="mt-4" onClick={() => router.push(`/clubs/${clubId}/manage`)}>
            Back to Club Manage
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-8">
      <ClubAdminSidebar
        clubId={clubId}
        currentUserRole={currentUserRole}
        currentClubRole={currentClubRole}
        active="members"
      />

      <div className="rounded-3xl border border-white/10 bg-primary p-6 shadow-glow backdrop-blur-sm sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
          <Users size={14} />
          ExBo Management
        </div>
        <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white sm:text-4xl">
          {club?.name ?? 'Club'} {club?.memberTerm ?? 'Member'} Registry
        </h1>
        <p className="mt-2 text-sm text-white/60">
          Assign executive board roles to accepted members. Treasurers have view-only access.
        </p>
      </div>

      {(currentUserRole === 'PATRON' || currentUserRole === 'ADMIN' || currentClubRole === 'CHAIRPERSON' || currentClubRole === 'SECRETARY') ? (
        <div className="rounded-2xl border border-[#C5A028]/40 bg-[#1B2238] p-5">
          <h2 className="text-lg font-semibold text-white">Role Descriptions</h2>
          <p className="mt-1 text-sm text-white/70">Customize Secretary and Treasurer descriptions for this club.</p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label htmlFor="secretaryRoleDescription" className="text-sm font-medium text-white/90">Secretary Role Description</label>
              <textarea
                id="secretaryRoleDescription"
                rows={3}
                value={secretaryRoleDescription}
                onChange={(event) => setSecretaryRoleDescription(event.target.value)}
                placeholder="Describe Secretary duties in this club"
                className="w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="treasurerRoleDescription" className="text-sm font-medium text-white/90">Treasurer Role Description</label>
              <textarea
                id="treasurerRoleDescription"
                rows={3}
                value={treasurerRoleDescription}
                onChange={(event) => setTreasurerRoleDescription(event.target.value)}
                placeholder="Describe Treasurer duties in this club"
                className="w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              type="button"
              className="bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90"
              disabled={isSavingRoleDescriptions}
              onClick={() => {
                void handleSaveRoleDescriptions();
              }}
            >
              {isSavingRoleDescriptions ? 'Saving...' : 'Save Role Descriptions'}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-primary backdrop-blur-md">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-white/10 bg-white/[0.02] text-xs uppercase tracking-wide text-white/60">
            <tr>
              <th className="px-4 py-3 font-semibold">Member</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {members.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-white/50" colSpan={4}>
                  No accepted members yet.
                </td>
              </tr>
            ) : (
              members.map((member) => (
                <tr key={member.id} className="border-b border-white/5 text-white/85">
                  <td className="px-4 py-3">{member.user.fullName ?? member.user.email ?? 'Unnamed Member'}</td>
                  <td className="px-4 py-3 text-white/65">{member.user.email}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-xs font-semibold text-accent">
                      {formatClubRole(member.clubRole)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {member.status === 'ACCEPTED' && canManageRoles ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="outline"
                            className="h-8 px-3 py-1 text-xs"
                            disabled={updatingMembershipId === member.id}
                          >
                            Actions
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuStyledContent align="end">
                          <DropdownMenuStyledLabel>Promote To</DropdownMenuStyledLabel>
                          <DropdownMenuRadioGroup
                            value={member.clubRole}
                            onValueChange={(next) =>
                              void handleRoleChange(member.id, next as ClubRoleValue)
                            }
                          >
                            <DropdownMenuStyledRadioItem value="SECRETARY">Secretary</DropdownMenuStyledRadioItem>
                            <DropdownMenuStyledRadioItem value="TREASURER">Treasurer</DropdownMenuStyledRadioItem>
                            <DropdownMenuStyledRadioItem value="VICE_CHAIR">Vice-Chair</DropdownMenuStyledRadioItem>
                            <DropdownMenuStyledRadioItem value="CHAIRPERSON">Chairperson</DropdownMenuStyledRadioItem>
                            <DropdownMenuStyledRadioItem value="MEMBER">Member</DropdownMenuStyledRadioItem>
                          </DropdownMenuRadioGroup>
                        </DropdownMenuStyledContent>
                      </DropdownMenu>
                    ) : (
                      <span className="text-xs text-white/40">View only</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {toastMessage ? (
        <div className="fixed bottom-5 right-5 z-50 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-sm font-semibold text-emerald-300 shadow-lg backdrop-blur-sm">
          {toastMessage}
        </div>
      ) : null}
    </section>
  );
}

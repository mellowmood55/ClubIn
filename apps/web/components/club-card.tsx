"use client";

import { ArrowRight, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type MembershipStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | null;

type MembershipItem = {
  id: string;
  clubId: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  clubRole?: 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON';
};

type ClubCardProps = {
  id: string;
  name: string;
  description: string;
  category?: string;
  currentUserRole?: string | null;
  currentUserId?: string | null | undefined;
  creatorId?: string | null;
  memberships?: MembershipItem[];
};

export function ClubCard({
  id,
  name,
  description,
  category,
  currentUserRole,
  currentUserId,
  creatorId = null,
  memberships = [],
}: ClubCardProps) {
  const [localStatus, setLocalStatus] = useState<MembershipStatus>(null);
  const [isLoading, setIsLoading] = useState(false);
  const club = useMemo(() => ({ id, creatorId, name }), [id, creatorId, name]);

  const isOwner = String(currentUserId) === String(creatorId);
  const foundMembership = memberships.find((entry) => entry.clubId === club.id);
  const membershipStatus = (localStatus ?? foundMembership?.status ?? null) as MembershipStatus;
  const isLeadershipRole =
    foundMembership?.status === 'ACCEPTED' &&
    (foundMembership?.clubRole === 'CHAIRPERSON' ||
      foundMembership?.clubRole === 'SECRETARY' ||
      foundMembership?.clubRole === 'TREASURER');
  const canManage = isOwner || currentUserRole === 'ADMIN' || Boolean(isLeadershipRole);

  const handleJoinRequest = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token) return;

    setIsLoading(true);
    setLocalStatus('PENDING');

    try {
      const res = await fetch(`${API_URL}/clubs/${id}/join`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        setLocalStatus(null);
      }
    } catch {
      setLocalStatus(null);
    } finally {
      setIsLoading(false);
    }
  };

  const renderAction = () => {
    // Auth context still loading from storage; avoid rendering incorrect action state.
    if (currentUserId === undefined) {
      return <div className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.02]" />;
    }

    // Owner/Admin sees both manage + view actions.
    if (canManage) {
      return (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="default" className="w-full justify-center bg-accent text-primary hover:bg-accent/90" asChild>
            <Link href={`/clubs/${id}/manage`}>
              <LayoutDashboard size={15} />
              Manage Club
            </Link>
          </Button>
          <Button variant="outline" className="w-full justify-center" asChild>
            <Link href={`/clubs/${id}`}>
              View Club
              <ArrowRight size={15} />
            </Link>
          </Button>
        </div>
      );
    }

    // Student (logged in) — handle membership status explicitly.
    if (currentUserRole === 'STUDENT') {
      if (membershipStatus === 'PENDING') {
        return (
          <Button variant="outline" className="w-full justify-center" disabled>
            Request Pending
          </Button>
        );
      }

      if (membershipStatus === 'ACCEPTED') {
        return (
          <Button variant="mint" className="w-full justify-center" asChild>
            <Link href={`/clubs/${id}`}>
              View Club
              <ArrowRight size={15} />
            </Link>
          </Button>
        );
      }

      // REJECTED or no request yet — show join button
      return (
        <Button
          variant="mint"
          className="w-full justify-center"
          onClick={() => void handleJoinRequest()}
          disabled={isLoading}
        >
          {isLoading ? 'Sending…' : 'Request to Join'}
          {!isLoading && <ArrowRight size={15} />}
        </Button>
      );
    }

    // Not logged in or non-leadership users — default View Club
    return (
      <Button variant="mint" className="w-full justify-center" asChild>
        <Link href={`/clubs/${id}`}>
          View Club
          <ArrowRight size={15} />
        </Link>
      </Button>
    );
  };

  return (
    <article className="group rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-md transition hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-glow">
      <div className="mb-5 space-y-2">
        {category ? (
          <span className="inline-flex rounded-full border border-accent/40 bg-accent/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-accent">
            {category}
          </span>
        ) : null}
        <h3 className="font-[var(--font-heading)] text-xl font-semibold text-white">
          <Link href={`/clubs/${id}`} className="transition hover:text-accent">
            {name}
          </Link>
        </h3>
        <p className="text-sm leading-relaxed text-white/75">{description}</p>
      </div>
      {renderAction()}
    </article>
  );
}


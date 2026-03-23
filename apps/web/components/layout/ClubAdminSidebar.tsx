"use client";

import Link from 'next/link';
import { useEffect, useState, type ComponentType } from 'react';
import { BarChart3, Bell, CalendarDays, Receipt, ScanLine, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTreasurerNotifications } from '@/hooks/useTreasurerNotifications';

type ClubRole = 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON' | null;

type ClubAdminSidebarProps = {
  clubId: string;
  currentUserRole: string | null;
  currentClubRole: ClubRole;
  active?: 'hub' | 'events' | 'members' | 'attendance' | 'treasury' | 'trash';
  pendingVerificationCount?: number;
};

type NavItem = {
  key: 'hub' | 'events' | 'members' | 'attendance' | 'treasury' | 'trash';
  label: string;
  href: string;
  icon: ComponentType<{ size?: string | number; className?: string }>;
  requiredRoles: Array<'CHAIRPERSON' | 'SECRETARY' | 'TREASURER'>;
};

export function ClubAdminSidebar({
  clubId,
  currentUserRole,
  currentClubRole,
  active = 'hub',
  pendingVerificationCount = 0,
}: ClubAdminSidebarProps) {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const accessToken = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    setToken(accessToken);
  }, []);

  const canSeeEverything =
    currentUserRole === 'ADMIN' ||
    currentUserRole === 'PATRON' ||
    currentClubRole === 'CHAIRPERSON';

  const canPollTreasuryNotifications =
    currentUserRole === 'ADMIN' ||
    currentClubRole === 'CHAIRPERSON' ||
    currentClubRole === 'TREASURER';

  const { pendingCount: livePendingCount } = useTreasurerNotifications(
    clubId,
    token,
    canPollTreasuryNotifications,
  );

  const effectivePendingCount = Math.max(pendingVerificationCount, livePendingCount);

  const navItems: NavItem[] = [
    {
      key: 'hub',
      label: 'Hub',
      href: `/clubs/${clubId}/manage`,
      icon: BarChart3,
      requiredRoles: ['CHAIRPERSON'],
    },
    {
      key: 'events',
      label: 'Events',
      href: `/clubs/${clubId}`,
      icon: CalendarDays,
      requiredRoles: ['CHAIRPERSON', 'SECRETARY'],
    },
    {
      key: 'members',
      label: 'Members',
      href: `/clubs/${clubId}/manage/members`,
      icon: Users,
      requiredRoles: ['CHAIRPERSON', 'SECRETARY', 'TREASURER'],
    },
    {
      key: 'attendance',
      label: 'Attendance',
      href: `/clubs/${clubId}/manage/scanner`,
      icon: ScanLine,
      requiredRoles: ['CHAIRPERSON', 'SECRETARY'],
    },
    {
      key: 'treasury',
      label: 'Treasury',
      href: `/clubs/${clubId}/manage/treasury`,
      icon: Receipt,
      requiredRoles: ['CHAIRPERSON', 'TREASURER'],
    },
    {
      key: 'trash',
      label: 'Recycle Bin',
      href: `/clubs/${clubId}/manage/trash`,
      icon: Trash2,
      requiredRoles: ['CHAIRPERSON', 'SECRETARY'],
    },
  ];

  const visibleItems = navItems.filter((item) => {
    if (canSeeEverything) {
      return true;
    }

    if (!currentClubRole) {
      return false;
    }

    return item.requiredRoles.includes(currentClubRole as 'CHAIRPERSON' | 'SECRETARY' | 'TREASURER');
  });

  return (
    <nav className="rounded-2xl border border-white/10 bg-primary p-3">
      {(canSeeEverything || currentClubRole === 'TREASURER') ? (
        <div className="mb-3 flex items-center justify-end">
          <div className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#C5A028]/45 bg-[#C5A028]/10 text-[#C5A028]">
            <Bell size={16} />
            {effectivePendingCount > 0 ? (
              <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-red-500" />
            ) : null}
          </div>
        </div>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.key === active;
          const showPendingDot = item.key === 'treasury' && effectivePendingCount > 0;
          return (
            <Link key={item.key} href={item.href}>
              <Button
                type="button"
                variant="outline"
                className={`w-full justify-center gap-2 ${isActive ? 'border-accent bg-accent/15 text-accent' : 'border-white/20 text-white hover:bg-white/10'}`}
              >
                <Icon size={14} />
                {item.label}
                {showPendingDot ? <span className="h-2 w-2 rounded-full bg-red-500" /> : null}
              </Button>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

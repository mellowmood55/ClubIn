"use client";

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type ClubRoleValue =
  | 'MEMBER'
  | 'SECRETARY'
  | 'TREASURER'
  | 'VICE_CHAIR'
  | 'CHAIRPERSON';

const ROLE_LABELS: Record<ClubRoleValue, string> = {
  MEMBER: 'Member',
  SECRETARY: 'Secretary',
  TREASURER: 'Treasurer',
  VICE_CHAIR: 'Vice Chair',
  CHAIRPERSON: 'Chairperson',
};

const ROLE_OPTIONS: ClubRoleValue[] = [
  'MEMBER',
  'SECRETARY',
  'TREASURER',
  'VICE_CHAIR',
  'CHAIRPERSON',
];

type RoleSelectorProps = {
  value: ClubRoleValue;
  disabled?: boolean;
  onSelect: (role: ClubRoleValue) => void;
};

export function RoleSelector({ value, disabled, onSelect }: RoleSelectorProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block text-left">
      <Button
        type="button"
        variant="outline"
        className="h-8 gap-1.5 px-3 py-1 text-xs"
        disabled={disabled}
        onClick={() => setOpen((prev) => !prev)}
      >
        Promote
        <ChevronDown size={13} />
      </Button>

      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-40 overflow-hidden rounded-xl border border-white/10 bg-[#0f1722] shadow-xl">
          <ul className="py-1">
            {ROLE_OPTIONS.map((role) => (
              <li key={role}>
                <button
                  type="button"
                  className={`w-full px-3 py-2 text-left text-xs transition hover:bg-white/10 ${
                    role === value ? 'text-accent font-semibold' : 'text-white/80'
                  }`}
                  onClick={() => {
                    onSelect(role);
                    setOpen(false);
                  }}
                >
                  {ROLE_LABELS[role]}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

export function formatClubRole(role: ClubRoleValue) {
  return ROLE_LABELS[role];
}

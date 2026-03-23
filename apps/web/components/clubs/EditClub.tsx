"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type EditClubProps = {
  clubId: string;
  clubName: string;
  initialLeaderboardLabel: string;
  initialMemberTerm: string;
  initialPointsTerm: string;
  initialSecretaryRoleDescription?: string | null;
  initialTreasurerRoleDescription?: string | null;
  onSaved?: (payload: {
    leaderboardLabel: string;
    memberTerm: string;
    pointsTerm: string;
    secretaryRoleDescription: string | null;
    treasurerRoleDescription: string | null;
  }) => void;
};

export function EditClub({
  clubId,
  clubName,
  initialLeaderboardLabel,
  initialMemberTerm,
  initialPointsTerm,
  initialSecretaryRoleDescription,
  initialTreasurerRoleDescription,
  onSaved,
}: EditClubProps) {
  const [leaderboardLabel, setLeaderboardLabel] = useState(initialLeaderboardLabel);
  const [memberTerm, setMemberTerm] = useState(initialMemberTerm);
  const [pointsTerm, setPointsTerm] = useState(initialPointsTerm);
  const [secretaryRoleDescription, setSecretaryRoleDescription] = useState(initialSecretaryRoleDescription ?? '');
  const [treasurerRoleDescription, setTreasurerRoleDescription] = useState(initialTreasurerRoleDescription ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSave = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token || isSaving) {
      return;
    }

    setIsSaving(true);
    setMessage(null);

    const normalizedLeaderboard = leaderboardLabel.trim() || `Top ${clubName.trim()} Participants`;

    try {
      const response = await fetch(`${API_URL}/api/clubs/${clubId}/branding`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          leaderboardLabel: normalizedLeaderboard,
          memberTerm: memberTerm.trim() || 'Member',
          pointsTerm: pointsTerm.trim() || 'Points',
          secretaryRoleDescription: secretaryRoleDescription.trim() || null,
          treasurerRoleDescription: treasurerRoleDescription.trim() || null,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            message?: string;
            leaderboardLabel?: string;
            memberTerm?: string;
            pointsTerm?: string;
            secretaryRoleDescription?: string | null;
            treasurerRoleDescription?: string | null;
          }
        | null;

      if (!response.ok) {
        throw new Error(payload?.message || 'Failed to update club branding');
      }

      const nextState = {
        leaderboardLabel: payload?.leaderboardLabel || normalizedLeaderboard,
        memberTerm: payload?.memberTerm || memberTerm.trim() || 'Member',
        pointsTerm: payload?.pointsTerm || pointsTerm.trim() || 'Points',
        secretaryRoleDescription: payload?.secretaryRoleDescription ?? (secretaryRoleDescription.trim() || null),
        treasurerRoleDescription: payload?.treasurerRoleDescription ?? (treasurerRoleDescription.trim() || null),
      };

      setLeaderboardLabel(nextState.leaderboardLabel);
      setMemberTerm(nextState.memberTerm);
      setPointsTerm(nextState.pointsTerm);
      setSecretaryRoleDescription(nextState.secretaryRoleDescription ?? '');
      setTreasurerRoleDescription(nextState.treasurerRoleDescription ?? '');
      onSaved?.(nextState);
      setMessage('Club branding updated successfully');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to update club branding');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="rounded-3xl border border-[#C5A028]/35 bg-[#1B2238] p-6 shadow-glow sm:p-8">
      <h2 className="font-[var(--font-heading)] text-2xl font-semibold text-white">Edit Club Branding</h2>
      <p className="mt-2 text-sm text-white/70">
        Customize terminology for this club experience.
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 sm:col-span-2">
          <label htmlFor="editLeaderboardTitle" className="text-sm font-medium text-white/90">
            Leaderboard Title
          </label>
          <input
            id="editLeaderboardTitle"
            type="text"
            placeholder="e.g. Top Grandmasters"
            value={leaderboardLabel}
            onChange={(event) => setLeaderboardLabel(event.target.value)}
            className="h-11 w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="editMemberTerm" className="text-sm font-medium text-white/90">
            Member Designation
          </label>
          <input
            id="editMemberTerm"
            type="text"
            placeholder="e.g. Innovator"
            value={memberTerm}
            onChange={(event) => setMemberTerm(event.target.value)}
            className="h-11 w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="editPointsTerm" className="text-sm font-medium text-white/90">
            Points Name
          </label>
          <input
            id="editPointsTerm"
            type="text"
            placeholder="e.g. XP"
            value={pointsTerm}
            onChange={(event) => setPointsTerm(event.target.value)}
            className="h-11 w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="editSecretaryRoleDescription" className="text-sm font-medium text-white/90">
            Secretary Role Description
          </label>
          <textarea
            id="editSecretaryRoleDescription"
            rows={3}
            placeholder="Describe what your Secretary role handles in this club"
            value={secretaryRoleDescription}
            onChange={(event) => setSecretaryRoleDescription(event.target.value)}
            className="w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="editTreasurerRoleDescription" className="text-sm font-medium text-white/90">
            Treasurer Role Description
          </label>
          <textarea
            id="editTreasurerRoleDescription"
            rows={3}
            placeholder="Describe what your Treasurer role handles in this club"
            value={treasurerRoleDescription}
            onChange={(event) => setTreasurerRoleDescription(event.target.value)}
            className="w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>
      </div>

      {message ? <p className="mt-4 text-sm text-white/80">{message}</p> : null}

      <div className="mt-5 flex justify-end">
        <Button
          type="button"
          className="bg-[#C5A028] text-[#1B2238] hover:bg-[#C5A028]/90"
          onClick={() => {
            void handleSave();
          }}
          disabled={isSaving}
        >
          {isSaving ? 'Saving...' : 'Save Branding'}
        </Button>
      </div>
    </section>
  );
}

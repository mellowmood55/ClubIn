"use client";

type CreateClubBrandingValues = {
  leaderboardLabel: string;
  memberTerm: string;
  pointsTerm: string;
};

type CreateClubModalProps = {
  values: CreateClubBrandingValues;
  onChange: (field: keyof CreateClubBrandingValues, value: string) => void;
};

export function CreateClubModal({ values, onChange }: CreateClubModalProps) {
  return (
    <div className="rounded-2xl border border-[#C5A028]/40 bg-[#1B2238] p-4 sm:p-5">
      <p className="text-xs font-semibold uppercase tracking-widest text-[#C5A028]">Dynamic Branding</p>

      <div className="mt-4 space-y-4">
        <div className="space-y-2">
          <label htmlFor="leaderboardLabel" className="text-sm font-medium text-white/90">
            Leaderboard Title
          </label>
          <input
            id="leaderboardLabel"
            type="text"
            placeholder="e.g. Top Grandmasters"
            value={values.leaderboardLabel}
            onChange={(event) => onChange('leaderboardLabel', event.target.value)}
            className="h-11 w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="memberTerm" className="text-sm font-medium text-white/90">
            Member Designation
          </label>
          <input
            id="memberTerm"
            type="text"
            placeholder="e.g. Innovator"
            value={values.memberTerm}
            onChange={(event) => onChange('memberTerm', event.target.value)}
            className="h-11 w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="pointsTerm" className="text-sm font-medium text-white/90">
            Points Name
          </label>
          <input
            id="pointsTerm"
            type="text"
            placeholder="e.g. XP"
            value={values.pointsTerm}
            onChange={(event) => onChange('pointsTerm', event.target.value)}
            className="h-11 w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
          />
        </div>
      </div>
    </div>
  );
}

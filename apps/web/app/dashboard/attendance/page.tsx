"use client";

import { Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AttendanceHistory } from '@/components/attendance-history';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type InnovationPointsData = {
  totalPoints: number;
  pointsTerm: string;
  clubBreakdown: Array<{
    clubId: string;
    clubName: string;
    points: number;
    pointsTerm: string;
  }>;
};

export default function AttendanceDashboardPage() {
  const [innovationPoints, setInnovationPoints] = useState<InnovationPointsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadInnovationPoints = async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_URL}/api/users/me/innovation-points`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = (await res.json()) as InnovationPointsData;
          setInnovationPoints(data);
        }
      } catch (error) {
        console.error('Failed to load innovation points:', error);
      } finally {
        setIsLoading(false);
      }
    };

    void loadInnovationPoints();
  }, []);

  return (
    <section className="space-y-6">
      {!isLoading && innovationPoints ? (
        <div className="rounded-3xl border border-[#C5A028]/40 bg-[#1B2238] p-6 shadow-glow backdrop-blur-sm sm:p-8">
          <div className="flex items-center gap-3">
            <Trophy size={32} className="text-[#C5A028]" />
            <div>
              <p className="text-sm uppercase tracking-widest text-white/70">Total {innovationPoints.pointsTerm || 'Points'}</p>
              <p className="text-4xl font-bold text-[#C5A028]">{innovationPoints.totalPoints.toLocaleString()}</p>
            </div>
          </div>

          {innovationPoints.clubBreakdown.length > 0 ? (
            <div className="mt-6 space-y-2">
              <p className="text-xs uppercase tracking-widest text-white/60">Points by Club</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {innovationPoints.clubBreakdown.map((club) => (
                  <div key={club.clubId} className="flex items-center justify-between rounded-lg border border-white/10 bg-white/5 p-3">
                    <span className="text-sm text-white">{club.clubName}</span>
                    <span className="font-semibold text-[#C5A028]">{club.points} {club.pointsTerm || 'Points'}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <AttendanceHistory
        sectionTitle="My Attendance History"
        sectionSubtitle="Your complete record of PRESENT attendance across all clubs."
      />
    </section>
  );
}

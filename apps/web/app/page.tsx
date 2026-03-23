"use client";

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { ClubCard } from '@/components/club-card';
import { AttendanceHistory } from '@/components/attendance-history';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

const fallbackClubs = [
  {
    name: 'Robotics League',
    description: 'Build autonomous bots, compete in innovation challenges, and ship real hardware every semester.',
    category: 'TECH',
  },
  {
    name: 'Debate Society',
    description: 'Train in argumentation, host public policy rounds, and represent campus in national circuits.',
    category: 'ACADEMIC',
  },
  {
    name: 'Design Collective',
    description: 'Create brands, posters, and digital experiences for student-led initiatives and startup events.',
    category: 'ARTS',
  },
  {
    name: 'FinTech Circle',
    description: 'Explore product strategy, markets, and startup ideation with weekly speaker sessions.',
    category: 'TECH',
  },
  {
    name: 'Music Guild',
    description: 'Jam sessions, studio nights, and live showcases that bring cross-genre creators together.',
    category: 'ARTS',
  },
  {
    name: 'Volunteer Network',
    description: 'Coordinate social impact drives, tutoring programs, and city-wide community collaborations.',
    category: 'RELIGION',
  },
];

type ClubItem = {
  id: string;
  name: string;
  description: string | null;
  category: 'ACADEMIC' | 'SPORTS' | 'ARTS' | 'RELIGION' | 'TECH';
  creatorId: string | null;
};

type ClubApiItem = {
  id: string;
  name: string;
  description: string | null;
  category: 'ACADEMIC' | 'SPORTS' | 'ARTS' | 'RELIGION' | 'TECH';
  createdById: string | null;
  currentUserMembership?: {
    id: string;
    status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
    clubRole?: 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON';
  } | null;
};

type MembershipItem = {
  id: string;
  clubId: string;
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED';
  clubRole?: 'MEMBER' | 'SECRETARY' | 'TREASURER' | 'VICE_CHAIR' | 'CHAIRPERSON';
};

export default function ClubDiscoveryPage() {
  const [clubs, setClubs] = useState<ClubItem[] | null>(null);
  const [memberships, setMemberships] = useState<MembershipItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null | undefined>(undefined);
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  useEffect(() => {
    const loadAuthAwareData = async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
      const userStr = typeof window !== 'undefined' ? localStorage.getItem('clubin.currentUser') : null;

      if (userStr) {
        try {
          const user = JSON.parse(userStr) as { id: string; role: string };
          setCurrentUserId(user.id);
          setCurrentUserRole(user.role);
        } catch {
          setCurrentUserId(null);
          setCurrentUserRole(null);
        }
      } else {
        setCurrentUserId(null);
        setCurrentUserRole(null);
      }

      try {
        const clubsRes = await fetch(`${API_URL}/api/clubs`, {
          headers: token
            ? {
                Authorization: `Bearer ${token}`,
              }
            : undefined,
        });

        if (!clubsRes.ok) throw new Error('Failed to load clubs');

        const clubsPayload = (await clubsRes.json()) as ClubApiItem[];
        setClubs(
          clubsPayload.map((club) => ({
            id: club.id,
            name: club.name,
            description: club.description,
            category: club.category,
            creatorId: club.createdById,
          })),
        );

        setMemberships(
          clubsPayload
            .filter((club) => Boolean(club.currentUserMembership))
            .map((club) => ({
              id: club.currentUserMembership!.id,
              clubId: club.id,
              status: club.currentUserMembership!.status,
              clubRole: club.currentUserMembership!.clubRole,
            })),
        );
      } catch {
        setClubs([]);
        setMemberships([]);
      }
    };

    void loadAuthAwareData();
  }, []);

  const renderedClubs = clubs && clubs.length > 0 ? clubs : fallbackClubs;

  return (
    <section className="space-y-8">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-glow backdrop-blur-sm sm:p-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
          <Sparkles size={14} />
          Social Hub
        </div>
        <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white sm:text-4xl">
          Club Discovery
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-white/75 sm:text-base">
          Find your people, discover active communities, and jump into clubs shaping campus life.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {renderedClubs.map((club) => {
          const hasId = 'id' in club;
          const clubId = hasId ? (club as ClubItem).id : club.name;
          const creatorId = hasId ? (club as ClubItem).creatorId : null;

          return (
            <ClubCard
              key={clubId}
              id={clubId}
              name={club.name}
              description={club.description ?? 'No description yet. Join this club to shape its story.'}
              category={club.category}
              currentUserRole={currentUserRole}
              currentUserId={currentUserId}
              creatorId={creatorId}
              memberships={memberships}
            />
          );
        })}
      </div>

      {currentUserRole === 'STUDENT' ? <AttendanceHistory /> : null}
    </section>
  );
}

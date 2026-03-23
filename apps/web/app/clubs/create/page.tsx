"use client";

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { CreateClubModal } from '@/components/clubs/CreateClubModal';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

const createClubSchema = z.object({
  name: z.string().min(3, 'Club name must be at least 3 characters'),
  description: z.string().min(8, 'Description must be at least 8 characters'),
  category: z.enum(['ACADEMIC', 'SPORTS', 'ARTS', 'RELIGION', 'TECH']),
  requirements: z.string().min(5, 'Requirements must be at least 5 characters'),
});

type CreateClubFormValues = z.infer<typeof createClubSchema>;

type CurrentUser = {
  role: 'STUDENT' | 'PATRON' | 'ADMIN';
};

export default function CreateClubPage() {
  const router = useRouter();
  const [isCheckingAccess, setIsCheckingAccess] = useState(true);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [branding, setBranding] = useState({
    leaderboardLabel: '',
    memberTerm: '',
    pointsTerm: '',
  });
  const [roleDescriptions, setRoleDescriptions] = useState({
    secretaryRoleDescription: '',
    treasurerRoleDescription: '',
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateClubFormValues>({
    resolver: zodResolver(createClubSchema),
    defaultValues: {
      name: '',
      description: '',
      category: 'ACADEMIC',
      requirements: '',
    },
  });

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const token = window.localStorage.getItem('clubin.accessToken');
    const serializedUser = window.localStorage.getItem('clubin.currentUser');
    const currentUser = serializedUser ? (JSON.parse(serializedUser) as CurrentUser) : null;

    if (!token) {
      router.replace('/login');
      return;
    }

    if (currentUser?.role !== 'PATRON' && currentUser?.role !== 'ADMIN') {
      router.replace('/');
      return;
    }

    setIsCheckingAccess(false);
  }, [router]);

  const onSubmit = async (values: CreateClubFormValues) => {
    if (typeof window === 'undefined') {
      return;
    }

    const token = window.localStorage.getItem('clubin.accessToken');
    if (!token) {
      router.replace('/login');
      return;
    }

    setSubmitError(null);
    const normalizedClubName = values.name.trim();
    const computedLeaderboardLabel = branding.leaderboardLabel.trim() || `Top ${normalizedClubName} Participants`;

    try {
      const response = await fetch(`${API_URL}/clubs`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...values,
          leaderboardLabel: computedLeaderboardLabel,
          memberTerm: branding.memberTerm.trim() || 'Member',
          pointsTerm: branding.pointsTerm.trim() || 'Points',
          secretaryRoleDescription: roleDescriptions.secretaryRoleDescription.trim() || undefined,
          treasurerRoleDescription: roleDescriptions.treasurerRoleDescription.trim() || undefined,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { message?: string | string[] } | null;
        const message = Array.isArray(payload?.message)
          ? payload.message.join(', ')
          : payload?.message || 'Failed to create club';
        throw new Error(message);
      }

      router.push('/');
      router.refresh();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Failed to create club');
    }
  };

  if (isCheckingAccess) {
    return (
      <section className="flex min-h-[calc(100vh-9rem)] items-center justify-center">
        <div className="text-sm text-white/75">Loading creation portal...</div>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-6">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-glow backdrop-blur-sm sm:p-8">
        <h1 className="font-[var(--font-heading)] text-3xl font-semibold text-white">Club Creation Engine</h1>
        <p className="mt-2 text-sm text-white/70">
          Register a new community, define its vibe, and launch it into the Social Hub.
        </p>
      </div>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-5 rounded-3xl border border-white/10 bg-white/[0.03] p-6 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] backdrop-blur-sm sm:p-8"
      >
        <div className="space-y-2">
          <label htmlFor="name" className="text-sm font-medium text-white/90">
            Name
          </label>
          <input
            id="name"
            type="text"
            placeholder="e.g. AI Builders Guild"
            className="h-11 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-accent"
            {...register('name')}
          />
          {errors.name ? <p className="text-sm text-red-300">{errors.name.message}</p> : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="description" className="text-sm font-medium text-white/90">
            Description
          </label>
          <textarea
            id="description"
            rows={4}
            placeholder="What does this club do and who should join?"
            className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-accent"
            {...register('description')}
          />
          {errors.description ? <p className="text-sm text-red-300">{errors.description.message}</p> : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="category" className="text-sm font-medium text-white/90">
            Category
          </label>
          <select
            id="category"
            className="h-11 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-accent"
            {...register('category')}
          >
            <option value="ACADEMIC">Academic</option>
            <option value="SPORTS">Sports</option>
            <option value="ARTS">Arts</option>
            <option value="RELIGION">Religion</option>
            <option value="TECH">Tech</option>
          </select>
          {errors.category ? <p className="text-sm text-red-300">{errors.category.message}</p> : null}
        </div>

        <div className="space-y-2">
          <label htmlFor="requirements" className="text-sm font-medium text-white/90">
            Requirements
          </label>
          <textarea
            id="requirements"
            rows={3}
            placeholder="Must be a 3rd year ICT student"
            className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-accent"
            {...register('requirements')}
          />
          {errors.requirements ? <p className="text-sm text-red-300">{errors.requirements.message}</p> : null}
        </div>

        <CreateClubModal
          values={branding}
          onChange={(field, value) => {
            setBranding((prev) => ({
              ...prev,
              [field]: value,
            }));
          }}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="secretaryRoleDescription" className="text-sm font-medium text-white/90">
              Secretary Role Description
            </label>
            <textarea
              id="secretaryRoleDescription"
              rows={3}
              placeholder="Describe Secretary duties for this club"
              className="w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
              value={roleDescriptions.secretaryRoleDescription}
              onChange={(event) =>
                setRoleDescriptions((prev) => ({
                  ...prev,
                  secretaryRoleDescription: event.target.value,
                }))
              }
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="treasurerRoleDescription" className="text-sm font-medium text-white/90">
              Treasurer Role Description
            </label>
            <textarea
              id="treasurerRoleDescription"
              rows={3}
              placeholder="Describe Treasurer duties for this club"
              className="w-full rounded-xl border border-[#C5A028]/35 bg-[#1B2238] px-3 py-2 text-sm text-white placeholder:text-white/50 focus:outline-none focus:ring-2 focus:ring-[#C5A028]"
              value={roleDescriptions.treasurerRoleDescription}
              onChange={(event) =>
                setRoleDescriptions((prev) => ({
                  ...prev,
                  treasurerRoleDescription: event.target.value,
                }))
              }
            />
          </div>
        </div>

        {submitError ? <p className="text-sm text-red-300">{submitError}</p> : null}

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-accent text-sm font-semibold text-black shadow-mint transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isSubmitting ? 'Creating Club...' : 'Create Club'}
        </button>
      </form>
    </section>
  );
}

"use client";

import useSWR from 'swr';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type NotificationRequest = {
  id: string;
  studentName: string;
  requestedAt: string;
};

type TreasurerNotificationsPayload = {
  clubId: string;
  pendingCount: number;
  requests: NotificationRequest[];
};

const fetcher = async ([url, token]: [string, string]) => {
  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    const payload = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(payload?.message || 'Failed to load notifications');
  }

  return (await res.json()) as TreasurerNotificationsPayload;
};

export function useTreasurerNotifications(clubId: string, token: string | null, canPoll: boolean) {
  const shouldFetch = Boolean(token && canPoll && clubId);

  const { data, error, isLoading, mutate } = useSWR(
    shouldFetch ? [`${API_URL}/api/clubs/${clubId}/notifications`, token as string] : null,
    fetcher,
    {
      refreshInterval: 30_000,
      revalidateOnFocus: true,
      dedupingInterval: 5_000,
    },
  );

  return {
    notifications: data,
    pendingCount: data?.pendingCount ?? 0,
    requests: data?.requests ?? [],
    isLoading,
    error,
    refresh: mutate,
  };
}

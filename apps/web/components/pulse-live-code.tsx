"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type LiveCodeResponse = {
  eventId: string;
  eventTitle: string;
  code: string;
  refreshInSeconds: number;
  expiresAt: string | number;
  generatedAt: string;
};

type PulseLiveCodeProps = {
  eventId: string;
  accessToken: string;
};

export function PulseLiveCode({ eventId, accessToken }: PulseLiveCodeProps) {
  const [code, setCode] = useState('------');
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [expiresAt, setExpiresAt] = useState<string | number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hasRefreshedAtBoundaryRef = useRef(false);

  const loadCode = useCallback(async () => {
    if (!eventId) {
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/api/events/${eventId}/live-code`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      const payload = (await res.json().catch(() => null)) as
        | LiveCodeResponse
        | { message?: string }
        | null;

      if (!res.ok) {
        const message = payload && 'message' in payload && payload.message
          ? payload.message
          : 'Unable to load live code';
        throw new Error(message);
      }

      const data = payload as LiveCodeResponse;
      setCode(data.code);
      setExpiresAt(data.expiresAt);
      hasRefreshedAtBoundaryRef.current = false;

      const initialSeconds = Math.max(
        0,
        Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(Math.min(60, initialSeconds));
    } catch (loadError) {
      setCode('------');
      setError(loadError instanceof Error ? loadError.message : 'Unable to load live code');
    } finally {
      setIsLoading(false);
    }
  }, [accessToken, eventId]);

  useEffect(() => {
    void loadCode();
    const refreshInterval = window.setInterval(() => {
      void loadCode();
    }, 60_000);

    return () => {
      window.clearInterval(refreshInterval);
    };
  }, [loadCode]);

  useEffect(() => {
    if (!expiresAt) {
      return;
    }

    const tick = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000),
      );

      if (remaining === 0 && !hasRefreshedAtBoundaryRef.current) {
        hasRefreshedAtBoundaryRef.current = true;
        void loadCode();
      }

      setSecondsLeft(remaining);
    }, 1000);

    return () => {
      window.clearInterval(tick);
    };
  }, [expiresAt, loadCode]);

  const progressPercent = useMemo(() => {
    return (secondsLeft / 60) * 100;
  }, [secondsLeft]);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md">
      <p className="text-xs uppercase tracking-[0.2em] text-white/55">Live Attendance Code</p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="font-mono text-5xl font-bold tracking-[0.3em] text-white sm:text-6xl">{code}</p>
        <Button
          type="button"
          variant="outline"
          className="h-10 w-10 p-0"
          onClick={() => void loadCode()}
          disabled={isLoading}
          aria-label="Refresh code"
        >
          <RefreshCcw size={16} className={isLoading ? 'animate-spin' : ''} />
        </Button>
      </div>

      <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-emerald-400 transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-white/60">Refresh in {secondsLeft}s</p>

      {error ? (
        <p className="mt-3 rounded-lg border border-red-400/30 bg-red-500/10 p-2 text-xs text-red-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}

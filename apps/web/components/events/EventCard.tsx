"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

type RequestVerificationButtonProps = {
  eventId: string;
  disabled?: boolean;
  onRequested?: () => void;
  onToast?: (message: string) => void;
};

export function RequestVerificationButton({
  eventId,
  disabled = false,
  onRequested,
  onToast,
}: RequestVerificationButtonProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRequestVerification = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('clubin.accessToken') : null;
    if (!token || isSubmitting) {
      return;
    }

    const rawReference = window.prompt('Paste your M-Pesa Transaction ID (optional):', '');
    if (rawReference === null) {
      return;
    }

    const referenceCode = rawReference.trim();

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/api/events/${eventId}/request-verification`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          referenceCode: referenceCode || undefined,
        }),
      });

      const payload = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        throw new Error(payload?.message || 'Failed to submit verification request');
      }

      onRequested?.();
      onToast?.('Request sent! Please show your payment proof to the Treasurer.');
    } catch (requestError) {
      onToast?.(requestError instanceof Error ? requestError.message : 'Failed to submit verification request');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Button
      variant="outline"
      className="mt-4 w-full justify-center"
      disabled={disabled || isSubmitting}
      onClick={() => {
        void handleRequestVerification();
      }}
    >
      {isSubmitting ? 'Submitting Request...' : 'Confirm with Treasury'}
    </Button>
  );
}

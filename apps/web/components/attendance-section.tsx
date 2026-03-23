"use client";

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { PulseLiveCode } from '@/components/pulse-live-code';

type AttendanceStatus = 'NOT_ATTEMPTED' | 'FAILED' | 'PRESENT';

type AttendanceSectionProps = {
  attendanceStatus: AttendanceStatus;
  eventId: string;
  accessToken: string;
  codeValue: string;
  isVerifying: boolean;
  onCodeChange: (value: string) => void;
  onVerify: () => void;
};

export function AttendanceSection({
  attendanceStatus,
  eventId,
  accessToken,
  codeValue,
  isVerifying,
  onCodeChange,
  onVerify,
}: AttendanceSectionProps) {
  const [isOpen, setIsOpen] = useState(false);

  if (attendanceStatus === 'FAILED') {
    return (
      <div className="rounded-xl border border-red-400/35 bg-red-500/10 p-3">
        <p className="text-sm text-red-200">
          Attempt Failed. Your check-in is locked. Please contact the Club Patron to reset your attempt.
        </p>
      </div>
    );
  }

  if (attendanceStatus === 'PRESENT') {
    return (
      <div className="rounded-xl border border-accent/45 bg-primary p-3">
        <p className="text-sm text-accent">Attendance Marked! You are officially present for this event. ✅</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {!isOpen ? (
        <Button
          variant="mint"
          className="w-full justify-center"
          onClick={() => setIsOpen(true)}
        >
          Begin Check-in
        </Button>
      ) : (
        <div className="space-y-2">
          <PulseLiveCode eventId={eventId} accessToken={accessToken} />
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-white/55">Check-in</p>
            <div className="mt-2 flex gap-2">
              <input
                value={codeValue}
                onChange={(event) => onCodeChange(event.target.value)}
                placeholder="Enter 6-digit code"
                inputMode="numeric"
                disabled={isVerifying}
                className="h-10 w-full rounded-lg border border-white/15 bg-white/5 px-3 text-sm text-white placeholder:text-white/50 disabled:cursor-not-allowed disabled:opacity-60"
              />
              <Button
                variant="mint"
                className="h-10 px-4"
                disabled={isVerifying}
                onClick={onVerify}
              >
                {isVerifying ? 'Verifying...' : 'Verify'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';

type AccessDeniedPanelProps = {
  dashboardHref: string;
};

export function AccessDeniedPanel({ dashboardHref }: AccessDeniedPanelProps) {
  return (
    <section className="mx-auto w-full max-w-2xl rounded-3xl border border-accent/35 bg-primary p-8 text-center shadow-glow">
      <div className="mx-auto mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full border border-accent/55 bg-accent/15 text-accent">
        <ShieldAlert size={20} />
      </div>
      <h1 className="font-[var(--font-heading)] text-3xl font-bold text-white">Access Denied</h1>
      <p className="mt-2 text-sm text-white/75">
        Your governance role does not permit this section.
      </p>
      <Link href={dashboardHref} className="mt-5 inline-block">
        <Button type="button" className="bg-accent text-primary hover:bg-accent/90">
          Return to Dashboard
        </Button>
      </Link>
    </section>
  );
}

"use client";

type LiveStatsProps = {
  totalRegistered: number;
  presentCount: number;
};

export function LiveStats({ totalRegistered, presentCount }: LiveStatsProps) {
  const safeTotal = totalRegistered > 0 ? totalRegistered : 0;
  const percent = safeTotal === 0 ? 0 : Math.min(100, Math.round((presentCount / safeTotal) * 100));

  return (
    <section className="rounded-2xl border border-accent/35 bg-white/[0.03] p-4 shadow-glow backdrop-blur-md">
      <h2 className="text-xs font-semibold uppercase tracking-wider text-white/65">Live Attendance Counter</h2>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <article className="rounded-xl border border-white/10 bg-black/20 p-3">
          <p className="text-[11px] uppercase tracking-wide text-white/55">Total Registered</p>
          <p className="mt-1 text-2xl font-bold text-white">{safeTotal}</p>
        </article>
        <article className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3">
          <p className="text-[11px] uppercase tracking-wide text-emerald-200/80">Present</p>
          <p className="mt-1 text-2xl font-bold text-emerald-200">{presentCount}</p>
        </article>
      </div>

      <div className="mt-4">
        <div className="mb-1 flex items-center justify-between text-xs text-white/65">
          <span>Check-in Progress</span>
          <span>{percent}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full border border-white/15 bg-black/25">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </section>
  );
}

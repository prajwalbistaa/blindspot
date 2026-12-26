"use client";

interface ScoreGaugeProps {
  score: number;
  grade: string;
  label: string;
  variant: "before" | "after";
}

export function ScoreGauge({ score, grade, label, variant }: ScoreGaugeProps) {
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    variant === "before"
      ? score < 50
        ? "#f43f5e"
        : score < 80
          ? "#f59e0b"
          : "#10b981"
      : score >= 88
        ? "#10b981"
        : "#38bdf8";

  return (
    <div className="flex items-center gap-3.5">
      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="7"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold tracking-tight text-white tabular-nums">
            {score}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Grade {grade}
          </span>
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </div>
        <div className="mt-0.5 text-sm font-medium text-slate-200">
          {score >= 90
            ? "WCAG 2.1 AA Ready"
            : score >= 75
              ? "Minor Friction"
              : score >= 50
                ? "High Barrier Risk"
                : "Severely Inaccessible"}
        </div>
      </div>
    </div>
  );
}

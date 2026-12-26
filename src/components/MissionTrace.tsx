"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Wrench,
} from "lucide-react";
import { AgentTraceEvent } from "@/lib/types";

interface MissionTraceProps {
  events: AgentTraceEvent[];
  isRunning: boolean;
}

export function MissionTrace({ events, isRunning }: MissionTraceProps) {
  const [expanded, setExpanded] = useState(true);

  if (events.length === 0 && !isRunning) return null;

  const latest = events[events.length - 1];

  return (
    <section
      aria-label="Autonomous agent execution trace"
      className="rounded-2xl border border-slate-800/90 bg-[#0C121D]/90 backdrop-blur-sm shadow-lg"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/30">
            {isRunning ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Activity className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-100">
                Agent Mission Telemetry
              </h2>
              <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-300">
                {events.length} steps
              </span>
              {isRunning && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-medium text-sky-300 border border-sky-500/30">
                  LIVE STREAM
                </span>
              )}
            </div>
            {latest && (
              <p className="text-xs text-slate-400 truncate max-w-2xl">
                {latest.phase}: {latest.title}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/70 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          aria-expanded={expanded}
        >
          {expanded ? (
            <>
              Collapse <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              Expand Log <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      {expanded && (
        <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/60 px-4 py-1">
          {events.map((evt, idx) => {
            const isActivelySpinning =
              isRunning && idx === events.length - 1 && evt.status === "running";
            const effectiveStatus =
              evt.status === "running" && !isActivelySpinning ? "success" : evt.status;

            const Icon =
              effectiveStatus === "error"
                ? AlertTriangle
                : effectiveStatus === "warn"
                  ? AlertTriangle
                  : isActivelySpinning
                    ? Loader2
                    : evt.toolName
                      ? Wrench
                      : evt.kind === "persona_event"
                        ? Bot
                        : CheckCircle2;

            const iconColor =
              effectiveStatus === "error"
                ? "text-rose-400"
                : effectiveStatus === "warn"
                  ? "text-amber-400"
                  : isActivelySpinning
                    ? "text-sky-400 animate-spin"
                    : "text-emerald-400";

            return (
              <div key={evt.id} className="flex items-start gap-3 py-2.5 text-xs">
                <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconColor}`} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                      {evt.phase}
                    </span>
                    {evt.toolName && (
                      <span className="rounded bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.5 font-mono text-[10px] text-indigo-300">
                        {evt.toolName}()
                      </span>
                    )}
                    <span className="font-semibold text-slate-200">{evt.title}</span>
                  </div>
                  <p className="mt-0.5 text-slate-400 leading-relaxed">{evt.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

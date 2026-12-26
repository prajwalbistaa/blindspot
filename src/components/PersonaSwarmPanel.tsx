"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  Eye,
  Keyboard,
  Volume2,
  XCircle,
} from "lucide-react";
import { BlindSpotResult, PersonaId } from "@/lib/types";

interface PersonaSwarmPanelProps {
  result: BlindSpotResult;
  onSpotlightSelector: (selector: string, caption: string, side: "before" | "after") => void;
}

const PERSONA_ICON: Record<PersonaId, typeof Volume2> = {
  maya: Volume2,
  arjun: Eye,
  elena: Keyboard,
};

export function PersonaSwarmPanel({
  result,
  onSpotlightSelector,
}: PersonaSwarmPanelProps) {
  const [phaseView, setPhaseView] = useState<"before" | "after">("before");

  const activeReports =
    phaseView === "before" ? result.before.personaReports : result.after.personaReports;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0C121D] p-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Simulated User Swarm Execution
          </h2>
          <p className="text-xs text-slate-400">
            Toggle between the baseline run and post-patch verification run to trace how each barrier was removed.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-700/80 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setPhaseView("before")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              phaseView === "before"
                ? "bg-rose-500 text-white"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Baseline Run (Before)
          </button>
          <button
            type="button"
            onClick={() => setPhaseView("after")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              phaseView === "after"
                ? "bg-emerald-500 text-slate-950"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Verification Run (After)
          </button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {activeReports.map((persona) => {
          const Icon = PERSONA_ICON[persona.id];
          const counterpart = (phaseView === "before"
            ? result.after.personaReports
            : result.before.personaReports
          ).find((p) => p.id === persona.id);

          const statusStyles =
            persona.status === "completed"
              ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
              : persona.status === "degraded"
                ? "border-amber-500/35 bg-amber-500/15 text-amber-300"
                : "border-rose-500/35 bg-rose-500/15 text-rose-300";

          return (
            <article
              key={persona.id}
              className="flex flex-col rounded-2xl border border-slate-800 bg-[#0C121D] p-4 shadow-lg"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/15 text-sky-300">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">{persona.name}</h3>
                    <p className="text-xs text-slate-400">{persona.disabilityProfile}</p>
                  </div>
                </div>

                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${statusStyles}`}
                >
                  {persona.status}
                </span>
              </div>

              <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs">
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span>Task Completion</span>
                  <span className="font-mono font-semibold text-slate-200">
                    {persona.completionRate}%
                    {counterpart && (
                      <span className="text-slate-500">
                        {" "}
                        ({phaseView === "before" ? `→ ${counterpart.completionRate}%` : `was ${counterpart.completionRate}%`})
                      </span>
                    )}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      persona.status === "completed"
                        ? "bg-emerald-400"
                        : persona.status === "degraded"
                          ? "bg-amber-400"
                          : "bg-rose-500"
                    }`}
                    style={{ width: `${persona.completionRate}%` }}
                  />
                </div>
                <p className="mt-2 text-slate-300 leading-relaxed">{persona.summary}</p>
              </div>

              <ol className="mt-3 space-y-2.5 flex-1">
                {persona.steps.map((step) => {
                  const OutcomeIcon =
                    step.outcome === "ok"
                      ? CheckCircle2
                      : step.outcome === "friction"
                        ? AlertCircle
                        : XCircle;
                  const outcomeColor =
                    step.outcome === "ok"
                      ? "text-emerald-400"
                      : step.outcome === "friction"
                        ? "text-amber-400"
                        : "text-rose-400";

                  return (
                    <li
                      key={step.stepNumber}
                      className="rounded-xl border border-slate-800/80 bg-slate-900/50 p-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                          <OutcomeIcon className={`h-3.5 w-3.5 shrink-0 ${outcomeColor}`} aria-hidden="true" />
                          <span>
                            {step.stepNumber}. {step.action}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onSpotlightSelector(
                              step.targetSelector,
                              step.speechOrObservation,
                              phaseView
                            )
                          }
                          title={`Spotlight ${step.targetSelector} in live preview`}
                          className="shrink-0 inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-sky-300 hover:bg-sky-500/20"
                        >
                          <Crosshair className="h-3 w-3" aria-hidden="true" />
                          Locate
                        </button>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-slate-300 bg-slate-950/70 rounded px-2 py-1 border border-slate-800/80">
                        {step.speechOrObservation}
                      </p>
                      <p className="mt-1 text-slate-400">{step.detail}</p>
                    </li>
                  );
                })}
              </ol>
            </article>
          );
        })}
      </div>
    </div>
  );
}

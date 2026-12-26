"use client";

import { useState } from "react";
import { CheckCircle2, Crosshair, Filter } from "lucide-react";
import { A11yIssue, BlindSpotResult } from "@/lib/types";

interface IssuesPanelProps {
  result: BlindSpotResult;
  onSpotlightSelector: (selector: string, caption: string) => void;
}

export function IssuesPanel({ result, onSpotlightSelector }: IssuesPanelProps) {
  const [filter, setFilter] = useState<string>("all");

  const filteredIssues = result.before.issues.filter((iss) => {
    if (filter === "all") return true;
    if (filter === "critical" || filter === "serious" || filter === "moderate") {
      return iss.severity === filter;
    }
    return iss.category === filter;
  });

  const severityStyle = (sev: A11yIssue["severity"]) => {
    if (sev === "critical") return "border-rose-500/40 bg-rose-500/15 text-rose-300";
    if (sev === "serious") return "border-amber-500/40 bg-amber-500/15 text-amber-300";
    return "border-sky-500/40 bg-sky-500/15 text-sky-300";
  };

  const tabs = [
    { id: "all", label: `All (${result.before.issues.length})` },
    { id: "critical", label: `Critical (${result.before.issueCounts.critical})` },
    { id: "serious", label: `Serious (${result.before.issueCounts.serious})` },
    { id: "contrast", label: "Contrast & Color" },
    { id: "keyboard", label: "Keyboard & Focus" },
    { id: "screen-reader", label: "Screen Reader" },
    { id: "structure", label: "Structure & Landmarks" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0C121D] p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="mr-1 h-4 w-4 text-slate-400" aria-hidden="true" />
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                filter === t.id
                  ? "bg-sky-500 text-slate-950 font-semibold"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <span className="text-xs text-emerald-300 font-medium">
          {result.before.issues.filter((i) => i.autoFixed).length} / {result.before.issues.length} verified fixed
        </span>
      </div>

      {filteredIssues.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-[#0C121D] p-8 text-center text-sm text-slate-400">
          No defects found matching this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredIssues.map((iss) => (
            <article
              key={iss.id}
              className="rounded-2xl border border-slate-800 bg-[#0C121D] p-4 transition hover:border-slate-700"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${severityStyle(
                        iss.severity
                      )}`}
                    >
                      {iss.severity}
                    </span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      {iss.wcagRef}
                    </span>
                    {iss.autoFixed && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        AUTO-FIXED
                      </span>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white">{iss.title}</h3>
                  <p className="text-xs text-slate-300">{iss.description}</p>
                </div>

                <button
                  type="button"
                  onClick={() => onSpotlightSelector(iss.selector, iss.title)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 hover:bg-sky-500/20"
                >
                  <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                  Locate in Preview
                </button>
              </div>

              <div className="mt-3 grid gap-2.5 md:grid-cols-2 text-xs">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Selector & Source Snippet
                  </div>
                  <code className="block font-mono text-[11px] text-sky-300 break-all">
                    {iss.selector}
                  </code>
                  <code className="mt-1 block font-mono text-[11px] text-slate-400 break-all">
                    {iss.elementSnippet}
                  </code>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400 mb-1">
                    BlindSpot Surgical Fix
                  </div>
                  <p className="text-slate-200">{iss.fixSummary}</p>
                  {iss.fgColor && iss.bgColor && (
                    <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-3.5 w-3.5 rounded border border-slate-600"
                          style={{ backgroundColor: iss.fgColor }}
                        />
                        {iss.fgColor} on {iss.bgColor}
                      </span>
                      <span className="text-rose-300">{iss.contrastBefore}:1</span>
                      <span className="text-slate-500">→</span>
                      <span className="text-emerald-300 font-semibold">{iss.contrastAfter}:1</span>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

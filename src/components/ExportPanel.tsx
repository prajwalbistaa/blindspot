"use client";

import { useState } from "react";
import { Check, Copy, Download, FileCode2, FileText, GitPullRequest } from "lucide-react";
import { BlindSpotResult } from "@/lib/types";

interface ExportPanelProps {
  result: BlindSpotResult;
}

type ExportArtifactTab = "diff" | "css" | "script" | "report" | "pr";

export function ExportPanel({ result }: ExportPanelProps) {
  const [tab, setTab] = useState<ExportArtifactTab>("diff");
  const [copied, setCopied] = useState(false);

  const artifacts: Record<
    ExportArtifactTab,
    { label: string; filename: string; content: string; description: string }
  > = {
    diff: {
      label: "Unified Git Diff (.patch)",
      filename: "blindspot-remediation.patch",
      content: result.unifiedDiff,
      description: "Ready-to-apply unified patch showing exact HTML/ARIA/CSS changes across Before & After.",
    },
    css: {
      label: "Drop-in CSS",
      filename: "blindspot-fix.css",
      content: result.dropInCss,
      description: "Verified WCAG AA contrast tokens, skip-link styles, and :focus-visible outline rules.",
    },
    script: {
      label: "Runtime Patch JS",
      filename: "blindspot-aria.js",
      content: result.dropInScript,
      description: "Drop-in JavaScript patch you can paste directly into DevTools Console on the live site.",
    },
    report: {
      label: "Audit Report (.md)",
      filename: "blindspot-audit-report.md",
      content: result.markdownReport,
      description: "Full executive summary, persona verification deltas, and WCAG 2.1 AA violation log.",
    },
    pr: {
      label: "GitHub PR Description",
      filename: "PR_DESCRIPTION.md",
      content: result.prDescription,
      description: "Pre-written pull request summary ready to attach with your accessibility patch.",
    },
  };

  const active = artifacts[tab];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(active.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([active.content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = active.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0C121D] p-3">
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(artifacts) as ExportArtifactTab[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === key
                  ? "bg-sky-500 text-slate-950 font-semibold"
                  : "bg-slate-900 text-slate-300 hover:bg-slate-800"
              }`}
            >
              {artifacts[key].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download {active.filename}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0C121D] overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            {tab === "pr" ? (
              <GitPullRequest className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : tab === "report" ? (
              <FileText className="h-4 w-4 text-sky-400" aria-hidden="true" />
            ) : (
              <FileCode2 className="h-4 w-4 text-indigo-400" aria-hidden="true" />
            )}
            <span>{active.description}</span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {active.content.split("\n").length} lines
          </span>
        </div>

        <pre className="max-h-[480px] overflow-auto p-4 font-mono text-xs leading-relaxed text-slate-200 bg-[#070B12]">
          {active.content}
        </pre>
      </div>
    </div>
  );
}

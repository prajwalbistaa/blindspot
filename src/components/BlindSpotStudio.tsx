"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Code2,
  Globe,
  Layers,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  Wrench,
} from "lucide-react";
import { SITE_PRESETS } from "@/lib/presets";
import {
  AgentRunInput,
  AgentTraceEvent,
  AuditGoal,
  BlindSpotResult,
  LlmConfig,
} from "@/lib/types";
import { BeforeAfterSandbox } from "./BeforeAfterSandbox";
import { ExportPanel } from "./ExportPanel";
import { IssuesPanel } from "./IssuesPanel";
import { MissionTrace } from "./MissionTrace";
import { PersonaSwarmPanel } from "./PersonaSwarmPanel";
import { ScoreGauge } from "./ScoreGauge";
import { VisionFilters } from "./VisionFilters";

type StudioTab = "sandbox" | "personas" | "issues" | "export";

export function BlindSpotStudio() {
  const [mode, setMode] = useState<AgentRunInput["mode"]>("preset");
  const [presetId, setPresetId] = useState<string>(SITE_PRESETS[0].id);
  const [targetUrl, setTargetUrl] = useState<string>("https://news.ycombinator.com");
  const [customHtml, setCustomHtml] = useState<string>("");
  const [goal, setGoal] = useState<AuditGoal>("signup");

  const [showLlmPanel, setShowLlmPanel] = useState(false);
  const [llmProvider, setLlmProvider] = useState<LlmConfig["provider"]>("auto");
  const [llmKey, setLlmKey] = useState("");
  const [llmModel, setLlmModel] = useState("");

  const [isRunning, setIsRunning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [traceEvents, setTraceEvents] = useState<AgentTraceEvent[]>([]);
  const [result, setResult] = useState<BlindSpotResult | null>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>("sandbox");
  const [spotlight, setSpotlight] = useState<{
    selector: string;
    caption: string;
    side: "before" | "after";
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const hasAutoLaunched = useRef(false);

  const runMission = useCallback(
    async (overrideInput?: Partial<AgentRunInput>) => {
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setIsRunning(true);
      setErrorMsg(null);
      setTraceEvents([]);

      const payload: AgentRunInput = {
        mode: overrideInput?.mode ?? mode,
        presetId: overrideInput?.presetId ?? presetId,
        url: overrideInput?.url ?? targetUrl,
        html: overrideInput?.html ?? customHtml,
        goal: overrideInput?.goal ?? goal,
        llmConfig: {
          provider: llmProvider,
          apiKey: llmKey || undefined,
          model: llmModel || undefined,
        },
      };

      try {
        const res = await fetch("/api/agent/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });

        if (!res.ok || !res.body) {
          const text = await res.text();
          throw new Error(text || `Agent request failed (${res.status})`);
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() || "";

          for (const frame of frames) {
            const line = frame
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;
            const rawJson = line.slice(6);
            try {
              const evt = JSON.parse(rawJson) as AgentTraceEvent;
              setTraceEvents((prev) => [...prev, evt]);
              if (evt.kind === "final_result" && evt.result) {
                setResult(evt.result);
              } else if (evt.kind === "error") {
                setErrorMsg(evt.detail);
              }
            } catch {
              // ignore malformed partial frame
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setErrorMsg(err instanceof Error ? err.message : "Failed to run BlindSpot agent.");
        }
      } finally {
        setIsRunning(false);
      }
    },
    [mode, presetId, targetUrl, customHtml, goal, llmProvider, llmKey, llmModel]
  );

  useEffect(() => {
    if (hasAutoLaunched.current) return;
    hasAutoLaunched.current = true;
    void runMission({ mode: "preset", presetId: SITE_PRESETS[0].id, goal: "signup" });
  }, [runMission]);

  const handleSelectPreset = (id: string, defaultGoal: AuditGoal) => {
    setMode("preset");
    setPresetId(id);
    setGoal(defaultGoal);
    void runMission({ mode: "preset", presetId: id, goal: defaultGoal });
  };

  const handleSpotlight = (
    selector: string,
    caption: string,
    side: "before" | "after" = "before"
  ) => {
    setActiveTab("sandbox");
    setSpotlight({ selector, caption, side });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <VisionFilters />

      {/* Top Navigation / Brand Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070B12]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/40 bg-gradient-to-br from-sky-500/25 to-emerald-500/20 shadow-inner">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-sky-300"
              >
                <path
                  d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7S2 12 2 12Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <circle cx="12" cy="12" r="3.2" fill="#10b981" />
                <path d="M12 2v2M12 20v2" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white">
                  BlindSpot
                </h1>
                <span className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  WCAG 2.1 AA Agent
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Autonomous Persona-Swarm Accessibility Auditor &amp; Live Remediation Studio
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowLlmPanel((v) => !v)}
              aria-expanded={showLlmPanel}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {llmKey ? "Custom LLM Connected" : "Autonomous Engine"}
            </button>

            <a
              href="#studio-workspace"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/20 transition"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Self-Audited AA UI
            </a>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
        {/* Optional BYOK AI Configuration Drawer */}
        {showLlmPanel && (
          <section
            aria-label="Optional LLM provider configuration"
            className="rounded-2xl border border-amber-500/30 bg-[#0D1422] p-4 shadow-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  AI Synthesis Brain (Optional BYOK)
                </h2>
                <p className="text-xs text-slate-400">
                  BlindSpot runs end-to-end out of the box with its built-in autonomous heuristic engine, or you can connect Gemini / OpenAI for richer semantic alt &amp; label synthesis. Keys stay in memory only for your session.
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-slate-300">
                <span className="mb-1 block font-medium">Provider</span>
                <select
                  value={llmProvider}
                  onChange={(e) => setLlmProvider(e.target.value as LlmConfig["provider"])}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="auto">Auto (Env / Built-in Fallback)</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI</option>
                  <option value="none">Built-in Autonomous Engine Only</option>
                </select>
              </label>

              <label className="text-xs text-slate-300">
                <span className="mb-1 block font-medium">API Key (optional)</span>
                <input
                  type="password"
                  value={llmKey}
                  onChange={(e) => setLlmKey(e.target.value)}
                  placeholder="sk-... or AIza..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
              </label>

              <label className="text-xs text-slate-300">
                <span className="mb-1 block font-medium">Model Override (optional)</span>
                <input
                  type="text"
                  value={llmModel}
                  onChange={(e) => setLlmModel(e.target.value)}
                  placeholder="gemini-2.5-flash or gpt-4o-mini"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500"
                />
              </label>
            </div>
          </section>
        )}

        {/* Mission Launcher Panel */}
        <section
          aria-label="Mission Target & Agent Configuration"
          className="rounded-2xl border border-slate-800/90 bg-[#0C121D] p-5 shadow-xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Target input mode">
              <button
                type="button"
                onClick={() => setMode("preset")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "preset"
                    ? "bg-sky-500 text-slate-950"
                    : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Live Broken Benchmarks
              </button>
              <button
                type="button"
                onClick={() => setMode("url")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "url"
                    ? "bg-sky-500 text-slate-950"
                    : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                Audit Any Live URL
              </button>
              <button
                type="button"
                onClick={() => setMode("html")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "html"
                    ? "bg-sky-500 text-slate-950"
                    : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                Paste Raw HTML
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="goal-select" className="text-xs font-medium text-slate-300">
                User Goal:
              </label>
              <select
                id="goal-select"
                value={goal}
                onChange={(e) => setGoal(e.target.value as AuditGoal)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-100"
              >
                <option value="signup">Complete Signup / Primary CTA</option>
                <option value="navigate">Navigate Landmarks &amp; Links</option>
                <option value="audit">Full WCAG 2.1 AA Compliance</option>
              </select>
            </div>
          </div>

          {/* Mode: Presets */}
          {mode === "preset" && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-4">
              {SITE_PRESETS.map((preset) => {
                const selected = presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id, preset.defaultGoal)}
                    className={`group text-left rounded-xl border p-3.5 transition ${
                      selected
                        ? "border-sky-400/70 bg-sky-500/10 shadow-[0_0_0_1px_rgba(56,189,248,0.3)]"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700 hover:bg-slate-900/70"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                        {preset.category}
                      </span>
                      {selected && (
                        <span className="h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
                      )}
                    </div>
                    <div className="mt-1 text-sm font-bold text-white group-hover:text-sky-200">
                      {preset.name}
                    </div>
                    <p className="mt-1 text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {preset.tagline}
                    </p>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mode: Live URL */}
          {mode === "url" && (
            <div className="space-y-2.5 mb-4">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="target-url-input" className="sr-only">
                  Target website URL
                </label>
                <input
                  id="target-url-input"
                  type="url"
                  value={targetUrl}
                  onChange={(e) => setTargetUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void runMission();
                  }}
                  placeholder="https://example.com"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-500"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Try live sites:</span>
                {[
                  "https://news.ycombinator.com",
                  "https://example.com",
                  "https://info.cern.ch",
                ].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setTargetUrl(sample);
                      void runMission({ mode: "url", url: sample });
                    }}
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-sky-300 hover:border-sky-500/40"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Mode: Paste HTML */}
          {mode === "html" && (
            <div className="mb-4">
              <label htmlFor="custom-html-input" className="sr-only">
                HTML source code to audit and remediate
              </label>
              <textarea
                id="custom-html-input"
                rows={5}
                value={customHtml}
                onChange={(e) => setCustomHtml(e.target.value)}
                placeholder="<html><body><h1>My App</h1><div onclick='save()'>Save</div></body></html>"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <Bot className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>
                Dispatches <strong>3 simulated users</strong> (Screen Reader, Color-Blind, Keyboard) → patches DOM/CSS → <strong>re-verifies task recovery</strong>.
              </span>
            </div>

            <button
              type="button"
              disabled={isRunning}
              onClick={() => void runMission()}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/20 hover:brightness-110 disabled:opacity-60 transition cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Running Persona Swarm...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  Run Persona Swarm &amp; Auto-Patch
                </>
              )}
            </button>
          </div>
        </section>

        {/* Error Alert */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-sm text-rose-200"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
            <div>
              <div className="font-semibold">Audit could not complete</div>
              <p className="mt-0.5 text-xs text-rose-200/90">{errorMsg}</p>
            </div>
          </div>
        )}

        {/* Live Agent Telemetry Stream */}
        <MissionTrace events={traceEvents} isRunning={isRunning} />

        {/* Results Dashboard */}
        {result && (
          <div id="studio-workspace" className="space-y-6">
            {/* Hero Scorecard Banner */}
            <section
              aria-label="Before and After Accessibility Score Summary"
              className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0E1626] via-[#0C121D] to-[#0A1419] p-5 shadow-xl"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4 mb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-sky-300">{result.targetLabel}</span>
                    <span>•</span>
                    <span>{result.llmProvider}</span>
                    <span>•</span>
                    <span className="font-mono">
                      {(result.durationMs / 1000).toFixed(2)}s • {result.iterations} verification pass{result.iterations > 1 ? "es" : ""}
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-bold text-white">{result.pageTitle}</h2>
                  <p className="mt-1 text-xs text-slate-300 max-w-3xl leading-relaxed">
                    {result.executiveSummary}
                  </p>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-slate-800 bg-slate-950/70 px-4 py-3">
                  <ScoreGauge
                    score={result.before.score}
                    grade={result.before.grade}
                    label="Before"
                    variant="before"
                  />
                  <ArrowRight className="h-5 w-5 text-sky-400 shrink-0" aria-hidden="true" />
                  <ScoreGauge
                    score={result.after.score}
                    grade={result.after.grade}
                    label="After Patch"
                    variant="after"
                  />
                </div>
              </div>

              {/* Persona Recovery Strip + Key Counts */}
              <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
                {result.after.personaReports.map((afterP) => {
                  const beforeP = result.before.personaReports.find((b) => b.id === afterP.id);
                  const recovered =
                    beforeP && beforeP.status !== "completed" && afterP.status === "completed";
                  return (
                    <div
                      key={afterP.id}
                      className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 text-xs"
                    >
                      <div className="font-semibold text-slate-200">{afterP.name}</div>
                      <div className="text-[11px] text-slate-400">{afterP.role}</div>
                      <div className="mt-2 flex items-center gap-1.5 font-mono text-[11px]">
                        <span
                          className={
                            beforeP?.status === "completed"
                              ? "text-emerald-400"
                              : beforeP?.status === "degraded"
                                ? "text-amber-400"
                                : "text-rose-400"
                          }
                        >
                          {beforeP?.status.toUpperCase()}
                        </span>
                        <span className="text-slate-500">→</span>
                        <span
                          className={
                            afterP.status === "completed"
                              ? "font-bold text-emerald-400"
                              : "font-bold text-amber-300"
                          }
                        >
                          {afterP.status.toUpperCase()}
                        </span>
                        {recovered && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 ml-auto" aria-hidden="true" />
                        )}
                      </div>
                    </div>
                  );
                })}

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 text-xs">
                  <div className="text-slate-400">Defects Resolved</div>
                  <div className="mt-1 text-lg font-extrabold text-emerald-400 tabular-nums">
                    {Math.max(0, result.before.issueCounts.total - result.after.issueCounts.total)}
                    <span className="text-xs font-normal text-slate-400">
                      {" "}
                      / {result.before.issueCounts.total}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">WCAG 2.1 AA checks</div>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 text-xs">
                  <div className="text-slate-400">Contrast Repaired</div>
                  <div className="mt-1 text-lg font-extrabold text-sky-300 tabular-nums">
                    {Math.max(
                      0,
                      result.before.stats.lowContrastCount - result.after.stats.lowContrastCount
                    )}
                    <span className="text-xs font-normal text-slate-400">
                      {" "}
                      / {result.before.stats.lowContrastCount}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400">Hue-preserving AA shift</div>
                </div>

                <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-3 text-xs">
                  <div className="text-slate-400">Surgical Patches</div>
                  <div className="mt-1 text-lg font-extrabold text-indigo-300 tabular-nums">
                    {result.patches.length}
                  </div>
                  <div className="text-[11px] text-slate-400">HTML, ARIA &amp; CSS diffs</div>
                </div>
              </div>
            </section>

            {/* Studio Tab Navigation */}
            <div
              role="tablist"
              aria-label="BlindSpot analysis views"
              className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
            >
              {[
                {
                  id: "sandbox" as StudioTab,
                  label: "Live Before / After Sandbox",
                  icon: Wand2,
                },
                {
                  id: "personas" as StudioTab,
                  label: "Persona Swarm Journeys (3)",
                  icon: Users,
                },
                {
                  id: "issues" as StudioTab,
                  label: `Issues & Verified Fixes (${result.before.issueCounts.total})`,
                  icon: Wrench,
                },
                {
                  id: "export" as StudioTab,
                  label: "Export & GitHub PR Patch",
                  icon: Code2,
                },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? "bg-sky-500 text-slate-950 shadow-md shadow-sky-500/20"
                        : "border border-slate-800 bg-[#0C121D] text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Active Workspace Tab Panel */}
            <div role="tabpanel">
              {activeTab === "sandbox" && (
                <BeforeAfterSandbox result={result} externalSpotlight={spotlight} />
              )}
              {activeTab === "personas" && (
                <PersonaSwarmPanel
                  result={result}
                  onSpotlightSelector={(sel, cap, side) =>
                    handleSpotlight(sel, cap, side)
                  }
                />
              )}
              {activeTab === "issues" && (
                <IssuesPanel
                  result={result}
                  onSpotlightSelector={(sel, cap) => handleSpotlight(sel, cap, "before")}
                />
              )}
              {activeTab === "export" && <ExportPanel result={result} />}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#070B12] py-4 px-6 text-center text-xs text-slate-400">
        BlindSpot — Built for AI Agent Hackathon 2026 (Cosmicraft Labs) • Simulates real assistive barriers, auto-remediates DOM/CSS/ARIA, and re-verifies task completion.
      </footer>
    </div>
  );
}

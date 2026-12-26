"use client";

import { useEffect, useRef, useState } from "react";
import {
  Columns2,
  Eye,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { BlindSpotResult, PersonaStep, VisionFilterMode } from "@/lib/types";
import { getCssFilterForVision, VISION_OPTIONS } from "./VisionFilters";

type PreviewLayout = "split" | "slider" | "before" | "after";

interface BeforeAfterSandboxProps {
  result: BlindSpotResult;
  externalSpotlight?: { selector: string; caption: string; side: "before" | "after" } | null;
}

export function BeforeAfterSandbox({
  result,
  externalSpotlight,
}: BeforeAfterSandboxProps) {
  const [layout, setLayout] = useState<PreviewLayout>("split");
  const [sliderPos, setSliderPos] = useState(50);
  const [vision, setVision] = useState<VisionFilterMode>("normal");
  const [showTabOverlay, setShowTabOverlay] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [tourPlaying, setTourPlaying] = useState(false);
  const [tourIndex, setTourIndex] = useState<number>(-1);

  const beforeRef = useRef<HTMLIFrameElement>(null);
  const afterRef = useRef<HTMLIFrameElement>(null);

  const mayaBefore = result.before.personaReports.find((p) => p.id === "maya");
  const mayaAfter = result.after.personaReports.find((p) => p.id === "maya");
  const tourStepsCount = Math.max(
    mayaBefore?.steps.length || 0,
    mayaAfter?.steps.length || 0
  );

  const postToIframe = (
    frame: HTMLIFrameElement | null,
    payload: Record<string, unknown>
  ) => {
    try {
      frame?.contentWindow?.postMessage(payload, "*");
    } catch {
      // ignore cross-frame init race
    }
  };

  // Sync Tab-order pin overlay whenever toggled or result changes
  useEffect(() => {
    const sync = () => {
      postToIframe(beforeRef.current, {
        type: "TOGGLE_TAB_OVERLAY",
        enabled: showTabOverlay,
        nodes: result.before.focusOrder,
      });
      postToIframe(afterRef.current, {
        type: "TOGGLE_TAB_OVERLAY",
        enabled: showTabOverlay,
        nodes: result.after.focusOrder,
      });
    };
    sync();
    const t = setTimeout(sync, 350);
    return () => clearTimeout(t);
  }, [showTabOverlay, result, layout]);

  // Apply external spotlight when user clicks "Locate in Preview" from Personas or Issues
  useEffect(() => {
    if (!externalSpotlight) return;
    postToIframe(beforeRef.current, {
      type: "HIGHLIGHT_SELECTOR",
      selector: externalSpotlight.selector,
      caption: `BEFORE: ${externalSpotlight.caption}`,
      tone: "bad",
    });
    postToIframe(afterRef.current, {
      type: "HIGHLIGHT_SELECTOR",
      selector: externalSpotlight.selector,
      caption: `AFTER: ${externalSpotlight.caption}`,
      tone: "ok",
    });
  }, [externalSpotlight]);

  // Screen-reader walkthrough tour timer
  useEffect(() => {
    if (!tourPlaying || tourIndex < 0) return;

    const bStep: PersonaStep | undefined = mayaBefore?.steps[tourIndex];
    const aStep: PersonaStep | undefined = mayaAfter?.steps[tourIndex];

    if (bStep) {
      postToIframe(beforeRef.current, {
        type: "HIGHLIGHT_SELECTOR",
        selector: bStep.targetSelector,
        caption: `BEFORE (${bStep.outcome.toUpperCase()}): ${bStep.speechOrObservation}`,
        tone: bStep.outcome === "ok" ? "ok" : "bad",
      });
    }
    if (aStep) {
      postToIframe(afterRef.current, {
        type: "HIGHLIGHT_SELECTOR",
        selector: aStep.targetSelector,
        caption: `AFTER (${aStep.outcome.toUpperCase()}): ${aStep.speechOrObservation}`,
        tone: "ok",
      });
    }

    if (voiceEnabled && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const textToSpeak = aStep
        ? `Step ${tourIndex + 1}. Before patch: ${bStep?.speechOrObservation || ""}. After patch: ${aStep.speechOrObservation}`
        : bStep?.speechOrObservation || "";
      if (textToSpeak) {
        const utter = new SpeechSynthesisUtterance(textToSpeak);
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
      }
    }

    const timer = setTimeout(() => {
      if (tourIndex + 1 < tourStepsCount) {
        setTourIndex((i) => i + 1);
      } else {
        setTourPlaying(false);
      }
    }, 3400);

    return () => clearTimeout(timer);
  }, [tourPlaying, tourIndex, tourStepsCount, mayaBefore, mayaAfter, voiceEnabled]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopTour = () => {
    setTourPlaying(false);
    setTourIndex(-1);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    postToIframe(beforeRef.current, { type: "CLEAR_OVERLAYS" });
    postToIframe(afterRef.current, { type: "CLEAR_OVERLAYS" });
  };

  const filterCss = getCssFilterForVision(vision);
  const currentBeforeStep = tourIndex >= 0 ? mayaBefore?.steps[tourIndex] : undefined;
  const currentAfterStep = tourIndex >= 0 ? mayaAfter?.steps[tourIndex] : undefined;

  return (
    <div className="space-y-4">
      {/* Studio Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0C121D] p-3">
        {/* View mode switcher */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Preview layout">
          <button
            type="button"
            onClick={() => setLayout("split")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              layout === "split"
                ? "bg-sky-500 text-slate-950 font-semibold"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            Side-by-Side
          </button>
          <button
            type="button"
            onClick={() => setLayout("slider")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              layout === "slider"
                ? "bg-sky-500 text-slate-950 font-semibold"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Drag Compare
          </button>
          <button
            type="button"
            onClick={() => setLayout("before")}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              layout === "before"
                ? "bg-rose-500 text-white font-semibold"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            Before ({result.before.score})
          </button>
          <button
            type="button"
            onClick={() => setLayout("after")}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              layout === "after"
                ? "bg-emerald-500 text-slate-950 font-semibold"
                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
            }`}
          >
            After ({result.after.score})
          </button>
        </div>

        {/* Simulation Overlays */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1.5 text-xs text-slate-300">
            <Eye className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span className="sr-only">Vision deficiency simulation filter</span>
            <select
              value={vision}
              onChange={(e) => setVision(e.target.value as VisionFilterMode)}
              className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none"
              aria-label="Vision deficiency simulation lens"
            >
              {VISION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} className="bg-slate-900 text-slate-100">
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setShowTabOverlay((v) => !v)}
            aria-pressed={showTabOverlay}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showTabOverlay
                ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                : "border-slate-700/80 bg-slate-900/90 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            Tab Order Pins
          </button>

          <button
            type="button"
            onClick={() => {
              if (tourPlaying) {
                setTourPlaying(false);
              } else {
                if (tourIndex < 0 || tourIndex >= tourStepsCount - 1) setTourIndex(0);
                setTourPlaying(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tourPlaying
                ? "bg-amber-400 text-slate-950"
                : "bg-indigo-500 hover:bg-indigo-400 text-white"
            }`}
          >
            {tourPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" /> Pause SR Tour
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" /> Screen Reader Tour
              </>
            )}
          </button>

          {tourIndex >= 0 && (
            <button
              type="button"
              onClick={stopTour}
              aria-label="Reset screen reader tour"
              className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            aria-pressed={voiceEnabled}
            aria-label={voiceEnabled ? "Mute voice narration" : "Enable voice narration"}
            title="Toggle Web Speech voice readout during Screen Reader Tour"
            className={`rounded-lg border p-1.5 transition ${
              voiceEnabled
                ? "border-sky-500/60 bg-sky-500/20 text-sky-300"
                : "border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            {voiceEnabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Live Screen Reader Transcript Banner */}
      {(currentBeforeStep || currentAfterStep) && (
        <div
          aria-live="polite"
          className="grid gap-3 md:grid-cols-2 rounded-xl border border-indigo-500/30 bg-indigo-950/30 p-3 text-xs"
        >
          <div className="rounded-lg bg-rose-950/40 border border-rose-500/30 p-2.5">
            <div className="font-semibold text-rose-300 mb-1">
              BEFORE — Maya Step {tourIndex + 1} ({currentBeforeStep?.outcome.toUpperCase() || "DONE"})
            </div>
            <p className="text-slate-200">
              {currentBeforeStep?.speechOrObservation || "Completed earlier"}
            </p>
          </div>
          <div className="rounded-lg bg-emerald-950/40 border border-emerald-500/30 p-2.5">
            <div className="font-semibold text-emerald-300 mb-1">
              AFTER — Maya Step {tourIndex + 1} ({currentAfterStep?.outcome.toUpperCase() || "DONE"})
            </div>
            <p className="text-slate-200">
              {currentAfterStep?.speechOrObservation || "Navigation goal verified cleanly."}
            </p>
          </div>
        </div>
      )}

      {/* Render Modes */}
      {layout === "split" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-rose-500/35 bg-[#0C121D]">
            <div className="flex items-center justify-between border-b border-rose-500/20 bg-rose-950/25 px-4 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" aria-hidden="true" />
                <span className="font-semibold text-rose-200">BEFORE (Original Target)</span>
              </div>
              <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-200">
                Score {result.before.score}/100 • {result.before.issueCounts.total} issues
              </span>
            </div>
            <iframe
              ref={beforeRef}
              title="Original target webpage before accessibility remediation"
              sandbox="allow-scripts"
              srcDoc={result.previewOriginalHtml}
              style={{ filter: filterCss }}
              className="h-[520px] w-full bg-white transition-[filter] duration-200"
            />
          </div>

          <div className="overflow-hidden rounded-2xl border border-emerald-500/40 bg-[#0C121D]">
            <div className="flex items-center justify-between border-b border-emerald-500/25 bg-emerald-950/25 px-4 py-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                <span className="font-semibold text-emerald-200">AFTER (BlindSpot Auto-Patched)</span>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                Score {result.after.score}/100 • {result.patches.length} patches verified
              </span>
            </div>
            <iframe
              ref={afterRef}
              title="Patched target webpage after BlindSpot accessibility remediation"
              sandbox="allow-scripts"
              srcDoc={result.previewPatchedHtml}
              style={{ filter: filterCss }}
              className="h-[520px] w-full bg-white transition-[filter] duration-200"
            />
          </div>
        </div>
      )}

      {layout === "slider" && (
        <div className="space-y-3">
          <div className="relative h-[540px] w-full overflow-hidden rounded-2xl border border-slate-700 bg-white">
            {/* Base: AFTER */}
            <iframe
              ref={afterRef}
              title="Patched webpage comparison layer"
              sandbox="allow-scripts"
              srcDoc={result.previewPatchedHtml}
              style={{ filter: filterCss }}
              className="absolute inset-0 h-full w-full bg-white"
            />
            {/* Clipped top: BEFORE */}
            <div
              className="absolute inset-y-0 left-0 overflow-hidden border-r-2 border-sky-400 shadow-[4px_0_24px_rgba(56,189,248,0.45)]"
              style={{ width: `${sliderPos}%` }}
            >
              <iframe
                ref={beforeRef}
                title="Original webpage comparison layer"
                sandbox="allow-scripts"
                srcDoc={result.previewOriginalHtml}
                style={{
                  filter: filterCss,
                  width: sliderPos > 0 ? `${(100 / sliderPos) * 100}%` : "100%",
                }}
                className="h-full max-w-none bg-white"
              />
            </div>

            <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-rose-600/90 px-2.5 py-1 text-[11px] font-bold text-white shadow">
              BEFORE ({result.before.score}/100)
            </div>
            <div className="pointer-events-none absolute top-3 right-3 rounded-lg bg-emerald-600/90 px-2.5 py-1 text-[11px] font-bold text-white shadow">
              AFTER ({result.after.score}/100)
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-[#0C121D] px-4 py-2.5">
            <span className="text-xs font-medium text-rose-300">Before</span>
            <input
              type="range"
              min={5}
              max={95}
              value={sliderPos}
              onChange={(e) => setSliderPos(Number(e.target.value))}
              aria-label="Comparison divider slider between Before and After views"
              className="w-full accent-sky-400 cursor-ew-resize"
            />
            <span className="text-xs font-medium text-emerald-300">After</span>
          </div>
        </div>
      )}

      {(layout === "before" || layout === "after") && (
        <div className="overflow-hidden rounded-2xl border border-slate-700 bg-[#0C121D]">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 text-xs">
            <span className="font-semibold text-slate-200">
              {layout === "before" ? "BEFORE (Original Target)" : "AFTER (BlindSpot Auto-Patched)"}
            </span>
            <span className="font-mono text-slate-300">
              Score {layout === "before" ? result.before.score : result.after.score}/100
            </span>
          </div>
          <iframe
            ref={layout === "before" ? beforeRef : afterRef}
            title={layout === "before" ? "Original target view" : "Patched target view"}
            sandbox="allow-scripts"
            srcDoc={layout === "before" ? result.previewOriginalHtml : result.previewPatchedHtml}
            style={{ filter: filterCss }}
            className="h-[540px] w-full bg-white"
          />
        </div>
      )}
    </div>
  );
}

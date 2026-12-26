import * as cheerio from "cheerio";
import { analyzeAccessibilityTree } from "./a11y-analyzer";
import { fetchLiveTarget } from "./fetch-target";
import { synthesizeContextualLabels } from "./llm-enhancer";
import {
  applyAndVerifyPatches,
  buildPreviewHtml,
  collectSemanticLabelItems,
} from "./patcher";
import { simulatePersonaSwarm } from "./persona-swarm";
import { getPresetById } from "./presets";
import {
  AgentRunInput,
  AgentTraceEvent,
  AuditSnapshot,
  BlindSpotResult,
} from "./types";

function buildMarkdownReport(result: Omit<BlindSpotResult, "markdownReport" | "prDescription">): string {
  const { pageTitle, targetUrl, goal, before, after, patches, executiveSummary } = result;
  return [
    `# BlindSpot Accessibility Remediation Report`,
    ``,
    `- **Target:** ${pageTitle}${targetUrl ? ` (${targetUrl})` : ""}`,
    `- **Simulated Goal:** \`${goal}\``,
    `- **Score Improvement:** **${before.score}/100 (Grade ${before.grade}) → ${after.score}/100 (Grade ${after.grade})**`,
    `- **Violations Resolved:** ${before.issueCounts.total} → ${after.issueCounts.total} (${patches.length} surgical patches applied across ${result.iterations} verification pass(es))`,
    ``,
    `## Executive Summary`,
    executiveSummary,
    ``,
    `## Persona Swarm Verification (Before → After)`,
    ...after.personaReports.map((afterP) => {
      const beforeP = before.personaReports.find((b) => b.id === afterP.id);
      return `- **${afterP.name} (${afterP.role})**: \`${beforeP?.status.toUpperCase()}\` (${beforeP?.completionRate}%) → \`${afterP.status.toUpperCase()}\` (${afterP.completionRate}%) — ${afterP.summary}`;
    }),
    ``,
    `## Key Issues Found (Baseline)`,
    ...before.issues.slice(0, 15).map(
      (iss, idx) =>
        `${idx + 1}. **[${iss.severity.toUpperCase()}] ${iss.title}** (${iss.wcagRef}) — \`${iss.selector}\`\n   - Fix: ${iss.fixSummary}`
    ),
    ``,
    `## Applied Surgical Patches (${patches.length})`,
    ...patches.slice(0, 15).map((p, idx) => `${idx + 1}. \`[${p.kind}]\` **${p.selector}**: ${p.description}`),
  ].join("\n");
}

function buildPrDescription(result: Omit<BlindSpotResult, "markdownReport" | "prDescription">): string {
  return [
    `## fix(a11y): Autonomous WCAG 2.1 AA remediation via BlindSpot`,
    ``,
    `### Impact`,
    `- **Accessibility Score:** \`${result.before.score}/100\` → \`${result.after.score}/100\``,
    `- **Persona Task Success:**`,
    ...result.after.personaReports.map((afterP) => {
      const beforeP = result.before.personaReports.find((b) => b.id === afterP.id);
      return `  - ${afterP.name} (${afterP.role}): **${beforeP?.status}** → **${afterP.status}**`;
    }),
    ``,
    `### Summary of Changes (${result.patches.length} patches)`,
    ...result.patches.slice(0, 12).map((p) => `- \`${p.selector}\` — ${p.description}`),
    ``,
    `### Verification`,
    `Re-audited across ${result.iterations} autonomous verification pass(es) confirming WCAG 2.1 AA contrast ratios, semantic landmarks, accessible names, and keyboard Tab traversal.`,
  ].join("\n");
}

export async function runBlindSpotAgent(
  input: AgentRunInput,
  emit: (event: AgentTraceEvent) => void
): Promise<BlindSpotResult> {
  const startedAt = Date.now();
  const traceLog: AgentTraceEvent[] = [];
  let seq = 1;

  const pushTrace = (
    partial: Omit<AgentTraceEvent, "id" | "timestamp">
  ): AgentTraceEvent => {
    const evt: AgentTraceEvent = {
      id: `evt-${seq++}`,
      timestamp: new Date().toISOString(),
      ...partial,
    };
    traceLog.push(evt);
    emit(evt);
    return evt;
  };

  // Phase 1: Plan
  pushTrace({
    kind: "step_start",
    phase: "Plan",
    title: "Planning multi-agent accessibility mission",
    detail: `Goal="${input.goal}", Mode="${input.mode}". Preparing DOM fetcher, CSS contrast solver, 3-persona swarm, and verification loop.`,
    status: "running",
  });

  let html = "";
  let externalCss: string[] = [];
  let targetLabel = "";
  let targetUrl: string | undefined;
  let pageTitle = "";

  // Phase 2: Acquire Page
  if (input.mode === "url") {
    if (!input.url?.trim()) {
      throw new Error("Please enter a target URL to audit.");
    }
    pushTrace({
      kind: "tool_call",
      phase: "Reconnaissance",
      toolName: "fetch_live_page",
      title: `Fetching live webpage: ${input.url.trim()}`,
      detail: "Resolving redirects, validating public origin, and fetching linked CSS stylesheets.",
      status: "running",
    });
    const fetched = await fetchLiveTarget(input.url);
    html = fetched.html;
    externalCss = fetched.externalCss;
    targetUrl = fetched.finalUrl;
    targetLabel = new URL(fetched.finalUrl).hostname;
    pageTitle = fetched.pageTitle;
    pushTrace({
      kind: "tool_result",
      phase: "Reconnaissance",
      toolName: "fetch_live_page",
      title: `Loaded "${pageTitle}"`,
      detail: `Captured ${(html.length / 1024).toFixed(1)} KB HTML + ${fetched.fetchedStylesheetCount} external stylesheet(s).`,
      status: "success",
      meta: { htmlBytes: html.length, stylesheets: fetched.fetchedStylesheetCount },
    });
  } else if (input.mode === "html") {
    if (!input.html?.trim()) {
      throw new Error("Please paste HTML source code to inspect.");
    }
    html = input.html.slice(0, 1_500_000);
    const $raw = cheerio.load(html);
    pageTitle = $raw("title").first().text().trim() || "Custom Pasted HTML";
    targetLabel = "Custom HTML Snippet";
    pushTrace({
      kind: "tool_result",
      phase: "Reconnaissance",
      toolName: "parse_custom_html",
      title: `Ingested "${pageTitle}"`,
      detail: `Loaded ${(html.length / 1024).toFixed(1)} KB custom HTML snippet.`,
      status: "success",
    });
  } else {
    const preset = getPresetById(input.presetId);
    html = preset.html;
    targetLabel = preset.name;
    targetUrl = preset.fakeUrl;
    pageTitle = preset.name;
    pushTrace({
      kind: "tool_result",
      phase: "Reconnaissance",
      toolName: "load_target_sandbox",
      title: `Loaded benchmark target: ${preset.name}`,
      detail: `${preset.category} — ${preset.tagline}`,
      status: "success",
    });
  }

  // Phase 3: Accessibility Tree + CSS Contrast Tool
  pushTrace({
    kind: "tool_call",
    phase: "Analysis",
    toolName: "analyze_accessibility_tree",
    title: "Computing Accessibility Tree, Tab order & WCAG 2.1 contrast",
    detail: "Resolving CSS cascade, alpha-composited backgrounds, focus indicators, landmarks, and semantic names.",
    status: "running",
  });

  const beforeAnalysis = analyzeAccessibilityTree(html, externalCss);
  const beforeCritical = beforeAnalysis.issues.filter((i) => i.severity === "critical").length;
  const beforeSerious = beforeAnalysis.issues.filter((i) => i.severity === "serious").length;
  const beforeModerate = beforeAnalysis.issues.filter((i) => i.severity === "moderate").length;

  pushTrace({
    kind: "tool_result",
    phase: "Analysis",
    toolName: "analyze_accessibility_tree",
    title: `Baseline Score: ${beforeAnalysis.score}/100 (Grade ${beforeAnalysis.grade})`,
    detail: `Detected ${beforeAnalysis.issues.length} violations (${beforeCritical} critical, ${beforeSerious} serious, ${beforeModerate} moderate) across ${beforeAnalysis.focusOrder.length} interactive controls.`,
    status: beforeAnalysis.score < 70 ? "warn" : "success",
    meta: {
      score: beforeAnalysis.score,
      issues: beforeAnalysis.issues.length,
      lowContrast: beforeAnalysis.stats.lowContrastCount,
    },
  });

  // Phase 4: Persona Swarm Simulation (Before)
  pushTrace({
    kind: "tool_call",
    phase: "Persona Swarm",
    toolName: "simulate_persona_swarm",
    title: "Dispatching Maya, Arjun, and Elena to test baseline page",
    detail: "Each simulated user walks the accessibility tree and focus order to attempt the target goal.",
    status: "running",
  });

  const beforePersonas = simulatePersonaSwarm(html, beforeAnalysis, input.goal);
  for (const p of beforePersonas) {
    pushTrace({
      kind: "persona_event",
      phase: "Persona Swarm",
      title: `${p.name} (${p.role}): ${p.status.toUpperCase()}`,
      detail: p.summary,
      status: p.status === "completed" ? "success" : p.status === "degraded" ? "warn" : "error",
      meta: { completionRate: p.completionRate },
    });
  }

  const beforeSnapshot: AuditSnapshot = {
    score: beforeAnalysis.score,
    grade: beforeAnalysis.grade,
    issueCounts: {
      critical: beforeCritical,
      serious: beforeSerious,
      moderate: beforeModerate,
      total: beforeAnalysis.issues.length,
    },
    stats: beforeAnalysis.stats,
    issues: beforeAnalysis.issues,
    focusOrder: beforeAnalysis.focusOrder,
    personaReports: beforePersonas,
  };

  // Phase 5: Contextual Semantic Label Synthesis (LLM or Built-in Heuristic)
  const $before = cheerio.load(html);
  const labelItems = collectSemanticLabelItems(html, beforeAnalysis);
  pushTrace({
    kind: "tool_call",
    phase: "Synthesis",
    toolName: "synthesize_accessible_names",
    title: `Synthesizing context-aware fixes for ${labelItems.length} unlabeled element(s)`,
    detail: "Generating descriptive alt text, button/swatch ARIA labels, form bindings, and contrast-safe palette shifts.",
    status: "running",
  });

  const enhancement = await synthesizeContextualLabels(
    $before,
    labelItems,
    pageTitle,
    input.goal,
    beforeAnalysis.score,
    "verified WCAG AA",
    input.llmConfig
  );

  pushTrace({
    kind: "tool_result",
    phase: "Synthesis",
    toolName: "synthesize_accessible_names",
    title: `Remediation plan ready via ${enhancement.providerUsed}`,
    detail: `Generated ${Object.keys(enhancement.labelsBySelector).length} contextual label(s) + contrast & focus-ring rules.`,
    status: "success",
  });

  // Phase 6: Apply Surgical Patches + Self-Verification Loop
  pushTrace({
    kind: "patch_applied",
    phase: "Auto-Patch & Verify",
    toolName: "apply_and_verify_patches",
    title: "Applying HTML/ARIA/CSS patches & re-running verification loop",
    detail: "Patching DOM semantics, color contrast, keyboard focus rings, and re-testing with the 3-persona swarm.",
    status: "running",
  });

  const patched = applyAndVerifyPatches(
    html,
    externalCss,
    beforeAnalysis,
    enhancement.labelsBySelector,
    input.goal
  );

  // Mark before issues that are resolved in afterAnalysis
  const remainingKeys = new Set(
    patched.afterSnapshot.issues.map((i) => `${i.ruleId}::${i.selector}`)
  );
  beforeSnapshot.issues = beforeSnapshot.issues.map((iss) => ({
    ...iss,
    autoFixed: !remainingKeys.has(`${iss.ruleId}::${iss.selector}`),
  }));

  pushTrace({
    kind: "verification_loop",
    phase: "Auto-Patch & Verify",
    toolName: "verify_persona_recovery",
    title: `Verified Score: ${beforeSnapshot.score} → ${patched.afterSnapshot.score}/100 (${patched.iterations} pass${patched.iterations > 1 ? "es" : ""})`,
    detail: `Applied ${patched.patches.length} patches. Persona completion: ${patched.afterSnapshot.personaReports
      .map((p) => `${p.name.split(" ")[0]}=${p.status}`)
      .join(", ")}.`,
    status: patched.afterSnapshot.score >= 88 ? "success" : "warn",
    meta: {
      beforeScore: beforeSnapshot.score,
      afterScore: patched.afterSnapshot.score,
      patches: patched.patches.length,
      iterations: patched.iterations,
    },
  });

  const durationMs = Date.now() - startedAt;
  const baseResult: Omit<BlindSpotResult, "markdownReport" | "prDescription"> = {
    targetLabel,
    targetUrl,
    pageTitle,
    goal: input.goal,
    llmEnhanced: enhancement.llmEnhanced,
    llmProvider: enhancement.providerUsed,
    executiveSummary: enhancement.executiveSummary,
    durationMs,
    iterations: patched.iterations,
    originalHtml: html,
    patchedHtml: patched.patchedHtml,
    previewOriginalHtml: buildPreviewHtml(html),
    previewPatchedHtml: buildPreviewHtml(patched.patchedHtml),
    before: beforeSnapshot,
    after: patched.afterSnapshot,
    patches: patched.patches,
    unifiedDiff: patched.unifiedDiff,
    dropInCss: patched.dropInCss,
    dropInScript: patched.dropInScript,
    traceLog: [...traceLog],
  };

  const finalResult: BlindSpotResult = {
    ...baseResult,
    markdownReport: buildMarkdownReport(baseResult),
    prDescription: buildPrDescription(baseResult),
  };

  emit({
    id: `evt-${seq++}`,
    timestamp: new Date().toISOString(),
    kind: "final_result",
    phase: "Complete",
    title: `Mission complete in ${(durationMs / 1000).toFixed(2)}s`,
    detail: `Score jumped +${finalResult.after.score - finalResult.before.score} pts (${finalResult.before.score} → ${finalResult.after.score}). Ready to inspect Before/After & export PR patch.`,
    status: "success",
    result: finalResult,
  });

  return finalResult;
}

import * as cheerio from "cheerio";
import { AnalysisOutput } from "./a11y-analyzer";
import { AuditGoal, PersonaReport, PersonaStep } from "./types";

const GOAL_LABEL: Record<AuditGoal, string> = {
  signup: "Locate primary form / CTA and complete key action",
  navigate: "Navigate landmarks, headings, and key links cleanly",
  audit: "Verify full-page accessibility & independent operation",
};

function findPrimaryActionHint($: cheerio.CheerioAPI): string {
  const candidate = $(
    "form button, form [role='button'], .cta, .cta-btn, button.primary, .btn-primary, button"
  )
    .first()
    .text()
    .replace(/\s+/g, " ")
    .trim();
  return candidate ? `"${candidate.slice(0, 32)}"` : "primary call-to-action";
}

function buildMayaReport(
  $: cheerio.CheerioAPI,
  analysis: AnalysisOutput,
  goal: AuditGoal
): PersonaReport {
  const steps: PersonaStep[] = [];
  const blockers: string[] = [];
  const primaryAction = findPrimaryActionHint($);
  const { stats, issues } = analysis;

  // Step 1: Document language & landmarks
  if (stats.missingLang || stats.missingLandmarks > 0) {
    const problems = [
      stats.missingLang ? "no html lang" : null,
      stats.missingLandmarks > 0 ? "missing <main>/<nav> landmarks" : null,
    ]
      .filter(Boolean)
      .join(" & ");
    steps.push({
      stepNumber: 1,
      action: "Scan page landmarks & language",
      targetSelector: "html",
      targetLabel: "Document root",
      outcome: "friction",
      speechOrObservation: `VoiceOver: "Document loaded — ${problems}. Jumping straight to main content failed."`,
      detail: "Cannot use landmark shortcuts to bypass header noise.",
    });
  } else {
    steps.push({
      stepNumber: 1,
      action: "Jump via <main> landmark",
      targetSelector: "main",
      targetLabel: "Main landmark",
      outcome: "ok",
      speechOrObservation: `VoiceOver: "${$("html").attr("lang")} document. Main landmark found — jumped directly to content."`,
      detail: "Language and landmark structure cleanly announced.",
    });
  }

  // Step 2: Headings outline
  if (stats.headingSkips > 0) {
    const hIssue = issues.find((i) => i.ruleId.startsWith("heading-"));
    steps.push({
      stepNumber: 2,
      action: "Browse heading hierarchy (H key)",
      targetSelector: hIssue?.selector || "h2, h3, h4",
      targetLabel: "Heading outline",
      outcome: "friction",
      speechOrObservation: `NVDA: "${hIssue?.title || "Skipped heading levels"} — structure feels fragmented."`,
      detail: hIssue?.description || "Broken heading outline slows comprehension.",
    });
  } else {
    const h1Text = $("h1").first().text().replace(/\s+/g, " ").trim().slice(0, 40) || "Page title";
    steps.push({
      stepNumber: 2,
      action: "Browse heading hierarchy (H key)",
      targetSelector: "h1",
      targetLabel: h1Text,
      outcome: "ok",
      speechOrObservation: `NVDA: "Heading level 1: ${h1Text}. Clean hierarchy."`,
      detail: "All heading levels follow logical nesting.",
    });
  }

  // Step 3: Images & icons
  if (stats.imagesMissingAlt > 0) {
    const imgIss = issues.find((i) => i.ruleId === "img-alt-missing");
    steps.push({
      stepNumber: 3,
      action: "Inspect product/content media",
      targetSelector: imgIss?.selector || "img",
      targetLabel: "Unlabeled graphic",
      outcome: "friction",
      speechOrObservation: 'Screen Reader: "Graphic — unlabeled image. Skipping unknown visual content."',
      detail: `${stats.imagesMissingAlt} image(s) missing alt attributes.`,
    });
    if (stats.imagesMissingAlt >= 2) {
      blockers.push(`${stats.imagesMissingAlt} images lack alt descriptions`);
    }
  } else if (stats.imagesTotal > 0) {
    const firstAlt = $("img[alt]").first().attr("alt")?.slice(0, 45) || "Descriptive graphic";
    steps.push({
      stepNumber: 3,
      action: "Inspect media descriptions",
      targetSelector: "img",
      targetLabel: firstAlt,
      outcome: "ok",
      speechOrObservation: `Screen Reader: "Image: ${firstAlt}."`,
      detail: `All ${stats.imagesTotal} visible image(s) carry valid alt attributes.`,
    });
  }

  // Step 4: Form inputs & ambiguous links
  if (stats.inputsUnlabeled > 0) {
    const inpIss = issues.find((i) => i.ruleId === "form-label-missing");
    steps.push({
      stepNumber: 4,
      action: "Complete required form inputs",
      targetSelector: inpIss?.selector || "input",
      targetLabel: "Unlabeled input",
      outcome: "blocked",
      speechOrObservation: 'Screen Reader: "Edit text, blank — NO LABEL. Unsure what data is expected!"',
      detail: `${stats.inputsUnlabeled} form control(s) lack accessible labels.`,
    });
    blockers.push(`${stats.inputsUnlabeled} form inputs have no accessible label`);
  } else if (stats.inputsTotal > 0) {
    steps.push({
      stepNumber: 4,
      action: "Complete required form inputs",
      targetSelector: "input, select, textarea",
      targetLabel: `${stats.inputsTotal} labeled inputs`,
      outcome: "ok",
      speechOrObservation: 'Screen Reader: "All form fields announce clear labels and input types."',
      detail: "Every form control exposes an explicit accessible label.",
    });
  }

  // Step 5: Buttons, fake divs, ambiguous links
  const unlabeledBtns = issues.filter((i) => i.ruleId === "button-name-missing");
  const fakeBtns = issues.filter((i) => i.ruleId === "non-semantic-interactive");
  const badLinks = issues.filter((i) => i.ruleId === "link-name-ambiguous");

  if (unlabeledBtns.length > 0 || fakeBtns.length > 0 || (goal === "navigate" && badLinks.length > 0)) {
    const primaryBlocker = unlabeledBtns[0] || fakeBtns[0] || badLinks[0];
    steps.push({
      stepNumber: steps.length + 1,
      action: `Trigger ${primaryAction}`,
      targetSelector: primaryBlocker.selector,
      targetLabel: primaryBlocker.title,
      outcome: "blocked",
      speechOrObservation:
        unlabeledBtns.length > 0
          ? 'Screen Reader: "Button — unlabeled! Cannot tell whether this closes, deletes, or submits."'
          : fakeBtns.length > 0
            ? 'Screen Reader: "Clickable div not exposed as button in accessibility tree — missed CTA."'
            : `Screen Reader: "Link: '${badLinks[0].elementSnippet.slice(0, 28)}' — destination unknown."`,
      detail: primaryBlocker.description,
    });
    blockers.push(primaryBlocker.title);
  } else {
    steps.push({
      stepNumber: steps.length + 1,
      action: `Activate ${primaryAction}`,
      targetSelector: "button, [role='button'], a",
      targetLabel: primaryAction,
      outcome: "ok",
      speechOrObservation: `Screen Reader: "Button ${primaryAction} activated — goal achieved smoothly!"`,
      detail: "All interactive buttons and links carry descriptive accessible names.",
    });
  }

  const hasBlocker = blockers.length > 0 || steps.some((s) => s.outcome === "blocked");
  const hasFriction = steps.some((s) => s.outcome === "friction");
  const okSteps = steps.filter((s) => s.outcome === "ok").length;
  const completionRate = Math.round((okSteps / Math.max(1, steps.length)) * 100);

  return {
    id: "maya",
    name: "Maya Lin",
    role: "Screen Reader User",
    disabilityProfile: "Blind • NVDA / VoiceOver",
    goal: GOAL_LABEL[goal],
    status: hasBlocker ? "blocked" : hasFriction ? "degraded" : "completed",
    completionRate,
    steps,
    blockers,
    summary: hasBlocker
      ? `Blocked on ${blockers.length} critical barrier(s): ${blockers[0]}.`
      : hasFriction
        ? "Goal reachable, though minor structural friction slowed navigation."
        : "Completed goal smoothly via semantic landmarks, labels, and descriptive controls.",
  };
}

function buildArjunReport(
  analysis: AnalysisOutput,
  goal: AuditGoal
): PersonaReport {
  const steps: PersonaStep[] = [];
  const blockers: string[] = [];
  const { stats, issues } = analysis;
  const contrastIssues = issues.filter((i) => i.ruleId === "color-contrast");
  const colorOnlyIssues = issues.filter((i) => i.ruleId === "color-only-cue");

  // Step 1: Zoom capability
  if (stats.zoomLocked) {
    steps.push({
      stepNumber: 1,
      action: "Pinch/zoom interface to 200%",
      targetSelector: 'meta[name="viewport"]',
      targetLabel: "Viewport meta",
      outcome: "blocked",
      speechOrObservation: "Browser blocked zoom gesture (user-scalable=no / maximum-scale=1).",
      detail: "Unable to magnify small UI text or compact form inputs.",
    });
    blockers.push("Viewport disables user zoom");
  } else {
    steps.push({
      stepNumber: 1,
      action: "Scale viewport to 200% zoom",
      targetSelector: "meta[name='viewport']",
      targetLabel: "Viewport scaling",
      outcome: "ok",
      speechOrObservation: "200% magnification active without viewport lock.",
      detail: "Page supports native browser and mobile pinch zoom.",
    });
  }

  // Step 2: Contrast scan
  if (contrastIssues.length > 0) {
    const worst = [...contrastIssues].sort(
      (a, b) => (a.contrastBefore || 99) - (b.contrastBefore || 99)
    )[0];
    const severe = (worst.contrastBefore || 5) < 3.1 || contrastIssues.length >= 3;
    steps.push({
      stepNumber: 2,
      action: "Read primary copy, labels & CTAs",
      targetSelector: worst.selector,
      targetLabel: worst.title,
      outcome: severe ? "blocked" : "friction",
      speechOrObservation: `Detected ${contrastIssues.length} low-contrast element(s) — worst at ${worst.contrastBefore}:1 (${worst.fgColor} on ${worst.bgColor}).`,
      detail: worst.description,
    });
    if (severe) {
      blockers.push(`${contrastIssues.length} element(s) below WCAG contrast (min ${worst.contrastBefore}:1)`);
    }
  } else {
    steps.push({
      stepNumber: 2,
      action: "Read primary copy, labels & CTAs",
      targetSelector: "body",
      targetLabel: "Text & button contrast",
      outcome: "ok",
      speechOrObservation: "All sampled text and controls exceed WCAG AA contrast (>= 4.5:1).",
      detail: "Crisp legibility under Deuteranopia and low-vision blur simulation.",
    });
  }

  // Step 3: Color-only indicators
  if (colorOnlyIssues.length > 0) {
    const cIss = colorOnlyIssues[0];
    steps.push({
      stepNumber: 3,
      action: "Distinguish validation & status states",
      targetSelector: cIss.selector,
      targetLabel: "Status indicator",
      outcome: "friction",
      speechOrObservation: "Deuteranopia filter collapses red vs green badges into nearly identical muted olive tones.",
      detail: cIss.description,
    });
    blockers.push("Status relies on red/green color distinction alone");
  } else {
    steps.push({
      stepNumber: 3,
      action: "Verify status cues & action feedback",
      targetSelector: "main",
      targetLabel: "Visual hierarchy",
      outcome: "ok",
      speechOrObservation: "No color-only status ambiguity detected; visual cues stay readable in Deuteranopia view.",
      detail: "Status and interactive affordances remain unambiguous without red-green perception.",
    });
  }

  const hasBlocker = blockers.length > 0 || steps.some((s) => s.outcome === "blocked");
  const hasFriction = steps.some((s) => s.outcome === "friction");
  const okSteps = steps.filter((s) => s.outcome === "ok").length;

  return {
    id: "arjun",
    name: "Arjun Patel",
    role: "Low Vision & Color-Blind",
    disabilityProfile: "Deuteranopia • 200% Zoom",
    goal: GOAL_LABEL[goal],
    status: hasBlocker ? "blocked" : hasFriction ? "degraded" : "completed",
    completionRate: Math.round((okSteps / Math.max(1, steps.length)) * 100),
    steps,
    blockers,
    summary: hasBlocker
      ? `Struggled with ${blockers[0]}.`
      : hasFriction
        ? "Readable overall, with minor contrast/color friction."
        : "Every label, control, and status cue passes WCAG AA contrast and zoom checks.",
  };
}

function buildElenaReport(
  analysis: AnalysisOutput,
  goal: AuditGoal
): PersonaReport {
  const steps: PersonaStep[] = [];
  const blockers: string[] = [];
  const { stats, focusOrder, issues } = analysis;

  // Step 1: Skip link check
  if (!stats.hasSkipLink) {
    steps.push({
      stepNumber: 1,
      action: "Press Tab to bypass header",
      targetSelector: "body",
      targetLabel: "Top of page",
      outcome: "friction",
      speechOrObservation: `No skip link found — forced to Tab across ${Math.min(focusOrder.length, 6)} header controls first.`,
      detail: "Increases keystroke fatigue for switch and keyboard users.",
    });
  } else {
    steps.push({
      stepNumber: 1,
      action: "Press Tab -> activate Skip Link",
      targetSelector: ".blindspot-skip-link, a[href^='#']",
      targetLabel: "Skip to main content",
      outcome: "ok",
      speechOrObservation: "First Tab reveals high-contrast 'Skip to main content' button — bypassed navigation in 1 keystroke.",
      detail: "Efficient keyboard entry point verified.",
    });
  }

  // Step 2: Tab traversal & visible focus
  const invisibleFocusNodes = focusOrder.filter((n) => n.isFocusable && !n.hasVisibleFocus);
  const posTabIssues = issues.filter((i) => i.ruleId === "positive-tabindex");

  if (posTabIssues.length > 0) {
    steps.push({
      stepNumber: 2,
      action: "Step sequentially through Tab order",
      targetSelector: posTabIssues[0].selector,
      targetLabel: posTabIssues[0].title,
      outcome: "blocked",
      speechOrObservation: `Tab focus jumped erratically out of visual layout (${posTabIssues[0].title}).`,
      detail: posTabIssues[0].description,
    });
    blockers.push(posTabIssues[0].title);
  } else if (invisibleFocusNodes.length > 0) {
    steps.push({
      stepNumber: 2,
      action: "Track visible focus ring while Tabbing",
      targetSelector: invisibleFocusNodes[0].selector,
      targetLabel: invisibleFocusNodes[0].name,
      outcome: "blocked",
      speechOrObservation: `Focus landed on "${invisibleFocusNodes[0].name}", but outline: none hid the cursor completely!`,
      detail: `${invisibleFocusNodes.length} interactive control(s) have invisible keyboard focus.`,
    });
    blockers.push(`${invisibleFocusNodes.length} control(s) suppress keyboard focus rings`);
  } else {
    steps.push({
      stepNumber: 2,
      action: "Track visible focus ring while Tabbing",
      targetSelector: focusOrder[0]?.selector || "body",
      targetLabel: `${focusOrder.filter((n) => n.isFocusable).length} focusable stops`,
      outcome: "ok",
      speechOrObservation: "Every Tab stop renders a crisp, high-contrast focus ring in logical reading order.",
      detail: "Natural DOM focus order with visible :focus-visible outline.",
    });
  }

  // Step 3: Reach & activate non-semantic controls
  const nonSem = focusOrder.filter((n) => !n.isFocusable);
  if (nonSem.length > 0) {
    steps.push({
      stepNumber: 3,
      action: "Press Enter/Space on primary CTA",
      targetSelector: nonSem[0].selector,
      targetLabel: nonSem[0].name,
      outcome: "blocked",
      speechOrObservation: `Tab skipped right over "${nonSem[0].name}" (<${nonSem[0].tag}>) — impossible to activate without a mouse!`,
      detail: `${nonSem.length} clickable control(s) are omitted from keyboard Tab order.`,
    });
    blockers.push(`${nonSem.length} clickable <${nonSem[0].tag}> control(s) unreachable by keyboard`);
  } else {
    steps.push({
      stepNumber: 3,
      action: "Activate primary control with Enter/Space",
      targetSelector: focusOrder[focusOrder.length - 1]?.selector || "button",
      targetLabel: "Keyboard activation",
      outcome: "ok",
      speechOrObservation: "All interactive elements sit in Tab order and respond to Enter/Space cleanly.",
      detail: "Zero unreachable mouse-only controls remain.",
    });
  }

  const hasBlocker = blockers.length > 0 || steps.some((s) => s.outcome === "blocked");
  const hasFriction = steps.some((s) => s.outcome === "friction");
  const okSteps = steps.filter((s) => s.outcome === "ok").length;

  return {
    id: "elena",
    name: "Elena Vance",
    role: "Keyboard-Only Navigator",
    disabilityProfile: "Motor Impairment • Tab / Switch Control",
    goal: GOAL_LABEL[goal],
    status: hasBlocker ? "blocked" : hasFriction ? "degraded" : "completed",
    completionRate: Math.round((okSteps / Math.max(1, steps.length)) * 100),
    steps,
    blockers,
    summary: hasBlocker
      ? `Blocked from finishing task: ${blockers[0]}.`
      : hasFriction
        ? "All controls reachable, though missing skip link adds extra Tab presses."
        : "Full keyboard journey verified — crisp focus rings, natural Tab order, zero traps.",
  };
}

export function simulatePersonaSwarm(
  html: string,
  analysis: AnalysisOutput,
  goal: AuditGoal
): PersonaReport[] {
  const $ = cheerio.load(html);
  return [
    buildMayaReport($, analysis, goal),
    buildArjunReport(analysis, goal),
    buildElenaReport(analysis, goal),
  ];
}

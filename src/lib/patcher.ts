import * as cheerio from "cheerio";
import type { Element } from "domhandler";
import { createTwoFilesPatch } from "diff";
import {
  AnalysisOutput,
  analyzeAccessibilityTree,
  buildUniqueSelector,
  getAccessibleName,
  getSnippet,
} from "./a11y-analyzer";
import { adjustColorForContrast, parseCssColor } from "./color-contrast";
import { SemanticLabelItem } from "./llm-enhancer";
import { simulatePersonaSwarm } from "./persona-swarm";
import { AuditGoal, AuditSnapshot, PatchArtifact } from "./types";

const BASE_A11Y_CSS = `
.blindspot-skip-link {
  position: absolute;
  left: 12px;
  top: -120px;
  z-index: 99999;
  background: #0f172a;
  color: #f8fafc;
  padding: 10px 16px;
  border-radius: 8px;
  font-weight: 700;
  font-size: 14px;
  text-decoration: none;
  border: 2px solid #38bdf8;
  transition: top 120ms ease;
}
.blindspot-skip-link:focus {
  top: 12px;
  outline: 3px solid #38bdf8;
  outline-offset: 2px;
}
.blindspot-sr-only {
  position: absolute !important;
  width: 1px !important;
  height: 1px !important;
  padding: 0 !important;
  margin: -1px !important;
  overflow: hidden !important;
  clip: rect(0, 0, 0, 0) !important;
  white-space: nowrap !important;
  border: 0 !important;
}
:focus-visible,
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible,
[role="button"]:focus-visible,
[tabindex]:focus-visible {
  outline: 3px solid #0284c7 !important;
  outline-offset: 2px !important;
  box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.35) !important;
}
`.trim();

export function collectSemanticLabelItems(
  _html: string,
  analysis: AnalysisOutput
): SemanticLabelItem[] {
  const items: SemanticLabelItem[] = [];
  const seen = new Set<string>();

  for (const iss of analysis.issues) {
    if (seen.has(iss.selector)) continue;
    if (iss.ruleId === "img-alt-missing") {
      seen.add(iss.selector);
      items.push({ selector: iss.selector, kind: "img-alt", hint: iss.description });
    } else if (iss.ruleId === "button-name-missing") {
      seen.add(iss.selector);
      const isSwatch = iss.selector.includes("swatch");
      items.push({
        selector: iss.selector,
        kind: isSwatch ? "swatch-label" : "button-label",
        hint: iss.description,
      });
    } else if (iss.ruleId === "link-name-ambiguous") {
      seen.add(iss.selector);
      items.push({ selector: iss.selector, kind: "link-label", hint: iss.description });
    } else if (iss.ruleId === "form-label-missing") {
      seen.add(iss.selector);
      items.push({ selector: iss.selector, kind: "input-label", hint: iss.description });
    }
  }
  return items;
}

function getElBySelector($: cheerio.CheerioAPI, selector: string): cheerio.Cheerio<Element> | null {
  try {
    const found = $(selector).first();
    if (found.length > 0 && found[0]?.type === "tag") {
      return found as cheerio.Cheerio<Element>;
    }
    return null;
  } catch {
    return null;
  }
}

export interface PatchPipelineResult {
  patchedHtml: string;
  patches: PatchArtifact[];
  afterSnapshot: AuditSnapshot;
  afterAnalysis: AnalysisOutput;
  iterations: number;
  dropInCss: string;
  dropInScript: string;
  unifiedDiff: string;
}

export function applyAndVerifyPatches(
  originalHtml: string,
  externalCss: string[],
  beforeAnalysis: AnalysisOutput,
  labelsBySelector: Record<string, string>,
  goal: AuditGoal
): PatchPipelineResult {
  const $ = cheerio.load(originalHtml);
  const patches: PatchArtifact[] = [];
  const cssRulesToInject: string[] = [BASE_A11Y_CSS];
  let patchCounter = 1;
  const addPatch = (
    issueId: string,
    selector: string,
    kind: PatchArtifact["kind"],
    description: string,
    beforeSnippet: string,
    afterSnippet: string
  ) => {
    patches.push({
      id: `patch-${patchCounter++}`,
      issueId,
      selector,
      kind,
      description,
      beforeSnippet,
      afterSnippet,
    });
  };

  // 1. Language attribute
  if (beforeAnalysis.stats.missingLang) {
    $("html").attr("lang", "en");
    addPatch(
      beforeAnalysis.issues.find((i) => i.ruleId === "html-lang-missing")?.id || "lang",
      "html",
      "attribute",
      'Set lang="en" on root <html> element',
      "<html>",
      '<html lang="en">'
    );
  }

  // 2. Viewport zoom unlock
  const viewportMeta = $('meta[name="viewport"]').first();
  if (beforeAnalysis.stats.zoomLocked && viewportMeta.length > 0) {
    const beforeSnippet = getSnippet($, viewportMeta[0]);
    viewportMeta.attr("content", "width=device-width, initial-scale=1.0");
    addPatch(
      beforeAnalysis.issues.find((i) => i.ruleId === "viewport-zoom-locked")?.id || "zoom",
      'meta[name="viewport"]',
      "attribute",
      "Enable 200%+ pinch-to-zoom by removing user-scalable=no & maximum-scale=1",
      beforeSnippet,
      getSnippet($, viewportMeta[0])
    );
  }

  // 3. Semantic landmarks (<nav> and <main>)
  const navCandidate = $("header, .header, .topbar, .bar, .mast").first();
  if (
    beforeAnalysis.stats.missingLandmarks > 0 &&
    $("nav, [role='navigation']").length === 0 &&
    navCandidate.length > 0
  ) {
    const navCluster = navCandidate.find("div:has(a), .nav-links, .header-nav").first();
    if (navCluster.length > 0) {
      const beforeNav = getSnippet($, navCluster[0]);
      navCluster.attr("role", "navigation");
      navCluster.attr("aria-label", "Primary navigation");
      addPatch(
        "landmark-nav",
        buildUniqueSelector($, navCluster[0]),
        "semantic",
        'Exposed navigation links via role="navigation" landmark',
        beforeNav,
        getSnippet($, navCluster[0])
      );
    }
  }

  if ($("main, [role='main']").length === 0 && $("body").length > 0) {
    const mainCandidate = $(
      ".container, .hero, .wrap, .article, #main, #content, main"
    ).first();
    if (mainCandidate.length > 0) {
      const beforeMain = getSnippet($, mainCandidate[0]);
      mainCandidate.attr("role", "main");
      if (!mainCandidate.attr("id")) mainCandidate.attr("id", "blindspot-main");
      addPatch(
        "landmark-main",
        buildUniqueSelector($, mainCandidate[0]),
        "semantic",
        'Added role="main" landmark & skip target id',
        beforeMain.slice(0, 120),
        `<${mainCandidate[0].tagName.toLowerCase()} role="main" id="${mainCandidate.attr("id")}">`
      );
    } else {
      const mainId = "blindspot-main";
      $("body").wrapInner(`<main id="${mainId}"></main>`);
      addPatch(
        "landmark-main",
        "body",
        "semantic",
        "Wrapped body content in semantic <main> landmark",
        "<body>...</body>",
        `<body><main id="${mainId}">...</main></body>`
      );
    }
  }

  // 4. Skip to main content link
  if (!beforeAnalysis.stats.hasSkipLink && $("body").length > 0) {
    const targetId = $("main, [role='main']").first().attr("id") || "blindspot-main";
    if (!$("main, [role='main']").first().attr("id")) {
      $("main, [role='main']").first().attr("id", targetId);
    }
    $("body").prepend(
      `<a class="blindspot-skip-link" href="#${targetId}">Skip to main content</a>\n`
    );
    addPatch(
      "skip-link",
      "body",
      "element",
      "Injected focus-visible Skip to main content bypass link",
      "<body>",
      `<body><a class="blindspot-skip-link" href="#${targetId}">Skip to main content</a>`
    );
  }

  // 5. Heading hierarchy repair (preserve visual sizing!)
  if ($("h1").length === 0) {
    const firstH = $("h2, h3, h4, h5, h6").first();
    if (firstH.length > 0) {
      const beforeTag = firstH[0].tagName.toLowerCase();
      const beforeSnippet = getSnippet($, firstH[0]);
      const sel = buildUniqueSelector($, firstH[0]);
      firstH[0].tagName = "h1";
      if (!$(firstH).attr("style")?.includes("font-size")) {
        const sizeMap: Record<string, string> = {
          h2: "26px",
          h3: "22px",
          h4: "20px",
          h5: "18px",
          h6: "16px",
        };
        const existingStyle = $(firstH).attr("style") || "";
        $(firstH).attr("style", `${existingStyle}${existingStyle ? ";" : ""}font-size:${sizeMap[beforeTag] || "22px"};margin-top:0;`);
      }
      addPatch(
        "heading-h1",
        sel,
        "semantic",
        `Promoted primary <${beforeTag}> to <h1> while preserving visual font scale`,
        beforeSnippet,
        getSnippet($, firstH[0])
      );
    }
  }

  // Fix any remaining heading jumps
  let expectedMax = 1;
  $("h1, h2, h3, h4, h5, h6").each((_, hEl) => {
    const lvl = parseInt(hEl.tagName.slice(1), 10);
    if (lvl > expectedMax + 1) {
      const targetLvl = expectedMax + 1;
      const beforeSnippet = getSnippet($, hEl);
      hEl.tagName = `h${targetLvl}`;
      addPatch(
        "heading-skip",
        buildUniqueSelector($, hEl),
        "semantic",
        `Adjusted heading level <h${lvl}> -> <h${targetLvl}> to maintain valid outline`,
        beforeSnippet,
        getSnippet($, hEl)
      );
      expectedMax = targetLvl;
    } else {
      expectedMax = lvl;
    }
  });

  // 6. Images missing alt
  $("img").each((_, imgEl) => {
    if ($(imgEl).attr("alt") !== undefined || $(imgEl).attr("aria-hidden") === "true") return;
    const sel = buildUniqueSelector($, imgEl);
    const beforeSnippet = getSnippet($, imgEl);
    const altText = labelsBySelector[sel] || "Informational section graphic";
    $(imgEl).attr("alt", altText);
    addPatch(
      "img-alt",
      sel,
      "attribute",
      `Added contextual alt="${altText}"`,
      beforeSnippet,
      getSnippet($, imgEl)
    );
  });

  // 7. Unlabeled form inputs
  let inputIdx = 1;
  $("input, select, textarea").each((_, inpEl) => {
    const tag = inpEl.tagName.toLowerCase();
    const type = ($(inpEl).attr("type") || "text").toLowerCase();
    if (tag === "input" && ["hidden", "submit", "button", "reset"].includes(type)) return;
    if (getAccessibleName($, inpEl)) return;

    const sel = buildUniqueSelector($, inpEl);
    const beforeSnippet = getSnippet($, inpEl);
    const labelText =
      labelsBySelector[sel] ||
      $(inpEl).attr("placeholder")?.trim() ||
      $(inpEl).attr("name")?.replace(/[-_]/g, " ") ||
      `${type} field`;

    let id = $(inpEl).attr("id");
    if (!id) {
      id = `bs-field-${inputIdx++}`;
      $(inpEl).attr("id", id);
    }
    $(inpEl).attr("aria-label", labelText);
    $(inpEl).before(`<label for="${id}" class="blindspot-sr-only">${labelText}</label>`);
    addPatch(
      "input-label",
      sel,
      "element",
      `Bound explicit sr-only <label> + aria-label="${labelText}"`,
      beforeSnippet,
      `<label for="${id}" class="blindspot-sr-only">${labelText}</label> ${getSnippet($, inpEl)}`
    );
  });

  // 8. Clickable non-semantic divs/spans & unlabeled buttons & positive tabindex & ambiguous links
  $("a, button, [role='button'], [onclick], [tabindex], .btn, .button, .cta, .cta-btn, .swatch").each(
    (_, el) => {
      const tag = el.tagName.toLowerCase();
      const sel = buildUniqueSelector($, el);
      const beforeSnippet = getSnippet($, el);
      const tabAttr = $(el).attr("tabindex");
      const parsedTab = tabAttr !== undefined ? parseInt(tabAttr, 10) : NaN;

      if (!Number.isNaN(parsedTab) && parsedTab > 0) {
        $(el).attr("tabindex", "0");
        addPatch(
          "positive-tabindex",
          sel,
          "attribute",
          `Normalized positive tabindex="${parsedTab}" -> "0" for natural reading order`,
          beforeSnippet,
          getSnippet($, el)
        );
      }

      const nativelyFocusable =
        tag === "button" ||
        (tag === "a" && $(el).attr("href") !== undefined) ||
        ["input", "select", "textarea"].includes(tag);

      const isFakeBtn =
        !nativelyFocusable &&
        ($(el).attr("onclick") !== undefined ||
          $(el).attr("role") === "button" ||
          $(el).hasClass("btn") ||
          $(el).hasClass("button") ||
          $(el).hasClass("cta") ||
          $(el).hasClass("cta-btn") ||
          $(el).hasClass("swatch"));

      if (isFakeBtn) {
        if (!$(el).attr("role")) $(el).attr("role", "button");
        if ($(el).attr("tabindex") === undefined) $(el).attr("tabindex", "0");
        const existingKeydown = $(el).attr("onkeydown") || "";
        if (!existingKeydown.includes("Enter")) {
          $(el).attr(
            "onkeydown",
            "if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click();}"
          );
        }
        if (!getAccessibleName($, el)) {
          const lbl = labelsBySelector[sel] || "Interactive action";
          $(el).attr("aria-label", lbl);
        }
        addPatch(
          "non-semantic-btn",
          sel,
          "attribute",
          `Converted <${tag}> into keyboard-reachable button (role="button", tabindex="0", Enter/Space handler)`,
          beforeSnippet,
          getSnippet($, el)
        );
      } else if (tag === "button" && !getAccessibleName($, el)) {
        const lbl = labelsBySelector[sel] || "Action button";
        $(el).attr("aria-label", lbl);
        $(el).attr("title", lbl);
        addPatch(
          "button-name",
          sel,
          "attribute",
          `Added aria-label="${lbl}" to icon-only button`,
          beforeSnippet,
          getSnippet($, el)
        );
      } else if (tag === "a") {
        const curName = getAccessibleName($, el).toLowerCase();
        const ambiguous = ["click here", "here", "read more", "learn more", "more", "link", "details", ""].includes(
          curName
        );
        if (ambiguous && !$(el).attr("aria-label")) {
          const lbl = labelsBySelector[sel] || "Open linked resource";
          $(el).attr("aria-label", lbl);
          addPatch(
            "link-label",
            sel,
            "attribute",
            `Disambiguated link with aria-label="${lbl}"`,
            beforeSnippet,
            getSnippet($, el)
          );
        }
      }
    }
  );

  // 9. Color-only cues -> add ARIA status & visible semantic marker
  for (const iss of beforeAnalysis.issues.filter((i) => i.ruleId === "color-only-cue")) {
    const target = getElBySelector($, iss.selector);
    if (target) {
      const beforeSnippet = getSnippet($, target[0]);
      target.attr("role", "status");
      target.attr("aria-live", "polite");
      const currentTxt = target.text();
      if (!currentTxt.includes("Required") && !currentTxt.includes("[Important]")) {
        target.prepend('<strong class="blindspot-badge-cue">[Notice] </strong>');
      }
      addPatch(
        iss.id,
        iss.selector,
        "element",
        'Added role="status" and explicit [Notice] prefix beyond color alone',
        beforeSnippet,
        getSnippet($, target[0])
      );
    }
  }

  // 10. Color contrast remediation (Pass 1)
  const contrastFixesCss: string[] = [];
  const patchedContrastSelectors = new Set<string>();

  const applyContrastPass = (issuesList: typeof beforeAnalysis.issues, useImportant: boolean) => {
    for (const iss of issuesList) {
      if (iss.ruleId !== "color-contrast") continue;
      if (patchedContrastSelectors.has(iss.selector) && !useImportant) continue;

      const fg = parseCssColor(iss.fgColor);
      const bg = parseCssColor(iss.bgColor);
      if (!fg || !bg) continue;

      const targetRatio = iss.severity === "critical" ? 4.85 : 4.75;
      const { adjustedHex, achievedRatio } = adjustColorForContrast(fg, bg, targetRatio);
      const imp = useImportant ? " !important" : "";

      // If inline style specified color, update inline style too
      const el = getElBySelector($, iss.selector);
      if (el) {
        const inlineStyle = el.attr("style") || "";
        if (/\bcolor\s*:/i.test(inlineStyle)) {
          el.attr(
            "style",
            inlineStyle.replace(/\bcolor\s*:\s*[^;]+/i, `color: ${adjustedHex}`)
          );
        }
      }

      contrastFixesCss.push(
        `${iss.selector} { color: ${adjustedHex}${imp}; }`
      );

      if (!patchedContrastSelectors.has(iss.selector)) {
        patchedContrastSelectors.add(iss.selector);
        addPatch(
          iss.id,
          iss.selector,
          "css",
          `Adjusted text color ${iss.fgColor} -> ${adjustedHex} (${iss.contrastBefore}:1 -> ${achievedRatio}:1)`,
          `color: ${iss.fgColor}; /* contrast ${iss.contrastBefore}:1 */`,
          `color: ${adjustedHex}; /* verified ${achievedRatio}:1 */`
        );
      }
    }
  };

  applyContrastPass(beforeAnalysis.issues, false);

  const injectPatchStyle = (rules: string[]) => {
    $("#blindspot-a11y-patch").remove();
    const cssText = rules.join("\n");
    if ($("head").length > 0) {
      $("head").append(`<style id="blindspot-a11y-patch">\n${cssText}\n</style>`);
    } else {
      $.root().prepend(`<style id="blindspot-a11y-patch">\n${cssText}\n</style>`);
    }
    return cssText;
  };

  let combinedCss = injectPatchStyle([...cssRulesToInject, ...contrastFixesCss]);
  let patchedHtml = $.html();

  // VERIFICATION LOOP — Pass 1
  let iterations = 1;
  let afterAnalysis = analyzeAccessibilityTree(patchedHtml, externalCss);

  // Self-Correction Pass 2 if any contrast or focus issue survived Pass 1
  const remainingContrast = afterAnalysis.issues.filter((i) => i.ruleId === "color-contrast");
  if (remainingContrast.length > 0) {
    iterations = 2;
    applyContrastPass(remainingContrast, true);
    // Add strong contrast rules for stubborn nested spans/links
    for (const iss of remainingContrast) {
      const fg = parseCssColor(iss.fgColor);
      const bg = parseCssColor(iss.bgColor);
      if (fg && bg) {
        const { adjustedHex } = adjustColorForContrast(fg, bg, 5.1);
        contrastFixesCss.push(`${iss.selector}, ${iss.selector} * { color: ${adjustedHex} !important; }`);
      }
    }
    combinedCss = injectPatchStyle([...cssRulesToInject, ...contrastFixesCss]);
    patchedHtml = $.html();
    afterAnalysis = analyzeAccessibilityTree(patchedHtml, externalCss);
  }

  // Mark fixed issues on beforeAnalysis clone or keep cleanly computed afterSnapshot
  const afterPersonaReports = simulatePersonaSwarm(patchedHtml, afterAnalysis, goal);
  const afterCritical = afterAnalysis.issues.filter((i) => i.severity === "critical").length;
  const afterSerious = afterAnalysis.issues.filter((i) => i.severity === "serious").length;
  const afterModerate = afterAnalysis.issues.filter((i) => i.severity === "moderate").length;

  const afterSnapshot: AuditSnapshot = {
    score: afterAnalysis.score,
    grade: afterAnalysis.grade,
    issueCounts: {
      critical: afterCritical,
      serious: afterSerious,
      moderate: afterModerate,
      total: afterAnalysis.issues.length,
    },
    stats: afterAnalysis.stats,
    issues: afterAnalysis.issues,
    focusOrder: afterAnalysis.focusOrder,
    personaReports: afterPersonaReports,
  };

  const dropInCss = `/* BlindSpot Auto-Generated WCAG 2.1 AA Remediation Stylesheet */\n${combinedCss}`;
  const dropInScript = buildDropInRuntimeScript(patches, labelsBySelector, combinedCss);
  const unifiedDiff = createTwoFilesPatch(
    "before/index.html",
    "after/index.html",
    originalHtml.trim(),
    patchedHtml.trim(),
    "Original Page",
    "BlindSpot Patched (WCAG 2.1 AA)"
  );

  return {
    patchedHtml,
    patches,
    afterSnapshot,
    afterAnalysis,
    iterations,
    dropInCss,
    dropInScript,
    unifiedDiff,
  };
}

function buildDropInRuntimeScript(
  patches: PatchArtifact[],
  labelsBySelector: Record<string, string>,
  cssText: string
): string {
  return `// BlindSpot Drop-In Runtime Accessibility Patch
// Paste before </body> or test directly in Browser DevTools Console
(function() {
  if (!document.getElementById('blindspot-a11y-patch')) {
    var style = document.createElement('style');
    style.id = 'blindspot-a11y-patch';
    style.textContent = ${JSON.stringify(cssText)};
    document.head.appendChild(style);
  }
  if (!document.documentElement.lang) document.documentElement.lang = 'en';
  var labels = ${JSON.stringify(labelsBySelector, null, 2)};
  Object.keys(labels).forEach(function(sel) {
    try {
      var el = document.querySelector(sel);
      if (!el) return;
      if (el.tagName === 'IMG' && !el.hasAttribute('alt')) el.setAttribute('alt', labels[sel]);
      else if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', labels[sel]);
    } catch (e) {}
  });
  document.querySelectorAll('[onclick], .btn, .button, .cta, .cta-btn, .swatch').forEach(function(el) {
    var tag = el.tagName;
    if (tag !== 'BUTTON' && tag !== 'A' && tag !== 'INPUT') {
      if (!el.getAttribute('role')) el.setAttribute('role', 'button');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      el.addEventListener('keydown', function(ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); el.click(); }
      });
    }
  });
  console.info('[BlindSpot] Applied ${patches.length} accessibility patches.');
})();`;
}

/**
 * Injects an isolated, postMessage-driven overlay bridge into preview HTML
 * so the studio can highlight blocked/fixed selectors and render numbered Tab-order pins
 * inside <iframe sandbox="allow-scripts">.
 */
export function buildPreviewHtml(rawHtml: string): string {
  const bridge = `
<style id="blindspot-preview-overlay-css">
  .bs-highlight-ring {
    outline: 3px solid #f43f5e !important;
    outline-offset: 3px !important;
    box-shadow: 0 0 0 6px rgba(244, 63, 94, 0.25) !important;
    transition: outline 150ms ease;
  }
  .bs-highlight-ring-ok {
    outline: 3px solid #10b981 !important;
    outline-offset: 3px !important;
    box-shadow: 0 0 0 6px rgba(16, 185, 129, 0.25) !important;
  }
  .bs-tab-pin {
    position: fixed;
    z-index: 2147483647;
    min-width: 20px;
    height: 20px;
    padding: 0 5px;
    border-radius: 999px;
    font-family: ui-monospace, monospace;
    font-size: 11px;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    box-shadow: 0 2px 8px rgba(0,0,0,0.45);
  }
  .bs-tab-pin-ok { background: #0284c7; color: #fff; border: 1.5px solid #bae6fd; }
  .bs-tab-pin-bad { background: #e11d48; color: #fff; border: 1.5px solid #fecdd3; }
  #bs-toast {
    position: fixed;
    bottom: 12px;
    left: 12px;
    right: 12px;
    z-index: 2147483647;
    background: rgba(15, 23, 42, 0.94);
    color: #f8fafc;
    border: 1px solid #38bdf8;
    border-radius: 10px;
    padding: 9px 12px;
    font-family: system-ui, sans-serif;
    font-size: 12px;
    line-height: 1.4;
    display: none;
    box-shadow: 0 10px 25px rgba(0,0,0,0.4);
  }
</style>
<div id="bs-toast"></div>
<script>
(function() {
  var currentEl = null;
  var pins = [];
  var lastNodes = [];
  var overlayActive = false;

  function clearHighlight() {
    if (currentEl) {
      currentEl.classList.remove('bs-highlight-ring', 'bs-highlight-ring-ok');
      currentEl = null;
    }
    var toast = document.getElementById('bs-toast');
    if (toast) toast.style.display = 'none';
  }

  function renderPins(nodes) {
    pins.forEach(function(p) { p.remove(); });
    pins = [];
    if (!overlayActive || !Array.isArray(nodes)) return;
    nodes.forEach(function(n) {
      try {
        var el = document.querySelector(n.selector);
        if (!el) return;
        var rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        var badge = document.createElement('div');
        var bad = !n.isFocusable || !n.hasVisibleFocus || (n.issues && n.issues.length > 0);
        badge.className = 'bs-tab-pin ' + (bad ? 'bs-tab-pin-bad' : 'bs-tab-pin-ok');
        badge.textContent = n.isFocusable ? String(n.index) : '✕';
        badge.style.top = Math.max(4, rect.top - 15) + 'px';
        badge.style.left = Math.max(4, rect.left - 6) + 'px';
        document.body.appendChild(badge);
        pins.push(badge);
      } catch (e) {}
    });
  }

  window.addEventListener('scroll', function() {
    if (overlayActive) renderPins(lastNodes);
  }, { passive: true });
  window.addEventListener('resize', function() {
    if (overlayActive) renderPins(lastNodes);
  });

  // Prevent links inside preview from navigating the sandbox away
  document.addEventListener('click', function(ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a') : null;
    if (a && a.getAttribute('href') && !a.getAttribute('href').startsWith('#')) {
      ev.preventDefault();
    }
  }, true);

  window.addEventListener('message', function(ev) {
    var msg = ev.data || {};
    if (msg.type === 'HIGHLIGHT_SELECTOR') {
      clearHighlight();
      try {
        var el = msg.selector ? document.querySelector(msg.selector) : null;
        if (el) {
          currentEl = el;
          el.classList.add(msg.tone === 'ok' ? 'bs-highlight-ring-ok' : 'bs-highlight-ring');
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch (e) {}
      var toast = document.getElementById('bs-toast');
      if (toast && msg.caption) {
        toast.textContent = msg.caption;
        toast.style.display = 'block';
      }
    } else if (msg.type === 'TOGGLE_TAB_OVERLAY') {
      overlayActive = Boolean(msg.enabled);
      lastNodes = msg.nodes || [];
      renderPins(lastNodes);
    } else if (msg.type === 'CLEAR_OVERLAYS') {
      clearHighlight();
    }
  });
})();
</script>`;

  const $ = cheerio.load(rawHtml);
  // Strip existing scripts for safety in preview (keep inline onclick demo handlers or safe DOM)
  $("script").remove();
  if ($("body").length > 0) {
    $("body").append(bridge);
  } else {
    $.root().append(bridge);
  }
  return $.html();
}

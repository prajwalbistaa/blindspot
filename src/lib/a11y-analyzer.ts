import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import {
  adjustColorForContrast,
  contrastRatio,
  rgbaToHex,
} from "./color-contrast";
import {
  CssKnowledgeBase,
  parseStylesheets,
  resolveElementVisualStyle,
} from "./css-analyzer";
import {
  A11yIssue,
  AccessibilityNode,
  AuditStats,
} from "./types";

const AMBIGUOUS_LINK_TEXTS = new Set([
  "click here",
  "here",
  "read more",
  "learn more",
  "more",
  "link",
  "details",
  "view",
  "go",
  "submit",
]);

const COLOR_ONLY_REGEX = /\b(red|green|yellow|orange|blue)\b.*\b(indicates?|means?|error|success|required|status|dot|circle)\b|\b(marked|highlighted|shown)\s+in\s+(red|green|yellow|orange)\b/i;

export function buildUniqueSelector($: cheerio.CheerioAPI, el: Element): string {
  const id = $(el).attr("id")?.trim();
  if (id && /^[a-zA-Z_][\w-]*$/.test(id)) {
    return `#${id}`;
  }

  const parts: string[] = [];
  let cur: Element | null = el;
  while (cur && cur.type === "tag" && cur.tagName.toLowerCase() !== "html") {
    const tag = cur.tagName.toLowerCase();
    const curId = $(cur).attr("id")?.trim();
    if (curId && /^[a-zA-Z_][\w-]*$/.test(curId)) {
      parts.unshift(`#${curId}`);
      break;
    }

    const classes = ($(cur).attr("class") || "")
      .trim()
      .split(/\s+/)
      .filter((c) => c && !c.startsWith("blindspot-") && /^[a-zA-Z_][\w-]*$/.test(c))
      .slice(0, 2);

    let seg = classes.length > 0 ? `${tag}.${classes.join(".")}` : tag;

    const parent: AnyNode | null = cur.parent;
    if (parent && parent.type === "tag") {
      const sameTagSiblings = $(parent)
        .children(tag)
        .toArray();
      if (sameTagSiblings.length > 1) {
        const idx = sameTagSiblings.indexOf(cur) + 1;
        seg += `:nth-of-type(${idx})`;
      }
    }
    parts.unshift(seg);
    cur = parent && parent.type === "tag" ? (parent as Element) : null;
    if (parts.length >= 4) break;
  }

  return parts.join(" > ") || el.tagName.toLowerCase();
}

export function getSnippet($: cheerio.CheerioAPI, el: Element): string {
  const html = $.html(el) || "";
  const compact = html.replace(/\s+/g, " ").trim();
  return compact.length > 160 ? `${compact.slice(0, 157)}...` : compact;
}

function getDirectText($: cheerio.CheerioAPI, el: Element): string {
  return $(el)
    .contents()
    .filter((_, n) => n.type === "text")
    .text()
    .replace(/\s+/g, " ")
    .trim();
}

export function getAccessibleName($: cheerio.CheerioAPI, el: Element): string {
  const ariaLabel = $(el).attr("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;

  const labelledBy = $(el).attr("aria-labelledby")?.trim();
  if (labelledBy) {
    const refText = labelledBy
      .split(/\s+/)
      .map((id) => $(`#${id}`).text().trim())
      .filter(Boolean)
      .join(" ");
    if (refText) return refText;
  }

  const tag = el.tagName.toLowerCase();
  if (tag === "img") {
    return $(el).attr("alt")?.trim() || $(el).attr("title")?.trim() || "";
  }

  if (tag === "input" || tag === "select" || tag === "textarea") {
    const id = $(el).attr("id")?.trim();
    if (id) {
      const labelText = $(`label[for="${id}"]`).first().text().trim();
      if (labelText) return labelText;
    }
    const parentLabel = $(el).closest("label").text().trim();
    if (parentLabel) return parentLabel;
    const type = ($(el).attr("type") || "").toLowerCase();
    if (type === "submit" || type === "button" || type === "reset") {
      return $(el).attr("value")?.trim() || "";
    }
    return "";
  }

  const text = $(el).text().replace(/\s+/g, " ").trim();
  if (text) return text;

  const imgAlt = $(el).find("img[alt]").first().attr("alt")?.trim();
  if (imgAlt) return imgAlt;

  const svgTitle = $(el).find("svg title").first().text().trim();
  if (svgTitle) return svgTitle;

  return $(el).attr("title")?.trim() || "";
}

function isHiddenElement($: cheerio.CheerioAPI, el: Element): boolean {
  const style = ($(el).attr("style") || "").toLowerCase();
  if (style.includes("display:none") || style.includes("display: none") || style.includes("visibility:hidden")) {
    return true;
  }
  if ($(el).attr("hidden") !== undefined) return true;
  if ($(el).hasClass("blindspot-sr-only") || $(el).hasClass("sr-only")) return false;
  return false;
}

export interface AnalysisOutput {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  stats: AuditStats;
  issues: A11yIssue[];
  focusOrder: AccessibilityNode[];
  cssKb: CssKnowledgeBase;
}

export function analyzeAccessibilityTree(
  html: string,
  externalCss: string[] = []
): AnalysisOutput {
  const $ = cheerio.load(html);
  const inlineCssChunks: string[] = [];
  $("style").each((_, el) => {
    const content = $(el).html();
    if (content) inlineCssChunks.push(content);
  });

  const cssKb = parseStylesheets([...externalCss, ...inlineCssChunks]);
  const styleCache = new Map<AnyNode, Record<string, string>>();
  const issues: A11yIssue[] = [];
  let issueCounter = 1;
  const nextId = () => `iss-${issueCounter++}`;

  // 1. <html lang>
  const htmlEl = $("html").first();
  const langAttr = (htmlEl.attr("lang") || "").trim();
  const missingLang = !langAttr;
  if (missingLang) {
    issues.push({
      id: nextId(),
      ruleId: "html-lang-missing",
      wcagRef: "WCAG 3.1.1 (Level A)",
      severity: "serious",
      category: "structure",
      title: "Document missing language attribute",
      description: "The <html> element lacks a valid lang attribute, causing screen readers to guess pronunciation rules.",
      selector: "html",
      elementSnippet: "<html>",
      impactSummary: "Screen readers may switch to the wrong voice accent or mispronounce entire pages.",
      fixSummary: 'Add lang="en" on the root <html> element.',
      autoFixed: false,
    });
  }

  // 2. Viewport zoom lock
  const viewportContent = ($('meta[name="viewport"]').attr("content") || "").toLowerCase();
  const zoomLocked =
    viewportContent.includes("user-scalable=no") ||
    viewportContent.includes("user-scalable=0") ||
    /maximum-scale\s*=\s*1(\.0+)?(\b|$)/.test(viewportContent);
  if (zoomLocked) {
    issues.push({
      id: nextId(),
      ruleId: "viewport-zoom-locked",
      wcagRef: "WCAG 1.4.4 (Level AA)",
      severity: "critical",
      category: "zoom",
      title: "Pinch-to-zoom disabled in viewport meta",
      description: `Viewport locks magnification ("${viewportContent}"), blocking low-vision users from zooming up to 200%.`,
      selector: 'meta[name="viewport"]',
      elementSnippet: getSnippet($, $('meta[name="viewport"]')[0]),
      impactSummary: "Low-vision users cannot enlarge tiny text or controls on mobile and tablet screens.",
      fixSummary: "Remove user-scalable=no and maximum-scale=1 restrictions.",
      autoFixed: false,
    });
  }

  // 3. Skip link
  const firstLinks = $("body a").slice(0, 3).toArray();
  const hasSkipLink = firstLinks.some((a) => {
    const href = $(a).attr("href") || "";
    const txt = $(a).text().toLowerCase();
    return href.startsWith("#") && (txt.includes("skip") || txt.includes("main content"));
  });
  if (!hasSkipLink) {
    issues.push({
      id: nextId(),
      ruleId: "skip-link-missing",
      wcagRef: "WCAG 2.4.1 (Level A)",
      severity: "moderate",
      category: "keyboard",
      title: "Missing 'Skip to main content' bypass link",
      description: "Keyboard and screen-reader users must Tab through every header and navigation item on each visit.",
      selector: "body",
      elementSnippet: "<body>",
      impactSummary: "Forces keyboard users through repetitive header links before reaching primary actions.",
      fixSummary: "Inject a focus-visible skip link targeting the <main> landmark.",
      autoFixed: false,
    });
  }

  // 4. Landmarks (<main> & <nav>)
  const hasMain = $("main, [role='main']").length > 0;
  const hasNav = $("nav, [role='navigation']").length > 0;
  let missingLandmarks = 0;
  if (!hasMain) {
    missingLandmarks++;
    issues.push({
      id: nextId(),
      ruleId: "landmark-main-missing",
      wcagRef: "WCAG 1.3.1 / 2.4.1 (Level A)",
      severity: "serious",
      category: "structure",
      title: "Missing <main> page landmark",
      description: "No <main> or role='main' landmark exists for assistive technologies to jump straight to primary content.",
      selector: "body",
      elementSnippet: "<body>...</body>",
      impactSummary: "Screen-reader users lose landmark shortcut navigation.",
      fixSummary: "Wrap primary page content in a semantic <main> landmark.",
      autoFixed: false,
    });
  }
  if (!hasNav && $("header a, .nav a, .navbar a, .topbar a").length >= 2) {
    missingLandmarks++;
    issues.push({
      id: nextId(),
      ruleId: "landmark-nav-missing",
      wcagRef: "WCAG 1.3.1 (Level A)",
      severity: "moderate",
      category: "structure",
      title: "Navigation links not wrapped in <nav> landmark",
      description: "Top navigation links sit inside generic <div> containers instead of a <nav> landmark.",
      selector: "header, .nav, .navbar, .topbar",
      elementSnippet: getSnippet($, $("header, .nav, .navbar, .topbar")[0]),
      impactSummary: "Screen readers cannot announce or skip navigation regions cleanly.",
      fixSummary: 'Wrap navigation cluster in <nav aria-label="Primary navigation">.',
      autoFixed: false,
    });
  }

  // 5. Heading hierarchy
  const headings = $("h1, h2, h3, h4, h5, h6").toArray();
  let headingSkips = 0;
  if ($("h1").length === 0 && headings.length > 0) {
    headingSkips++;
    const firstHeading = headings[0];
    issues.push({
      id: nextId(),
      ruleId: "heading-missing-h1",
      wcagRef: "WCAG 1.3.1 / 2.4.6 (Level AA)",
      severity: "serious",
      category: "structure",
      title: "Page is missing a top-level <h1> heading",
      description: `The first heading is <${firstHeading.tagName.toLowerCase()}> instead of <h1>, breaking the document outline.`,
      selector: buildUniqueSelector($, firstHeading),
      elementSnippet: getSnippet($, firstHeading),
      impactSummary: "Screen-reader users scanning by headings miss the primary topic of the page.",
      fixSummary: "Promote the primary page title heading to <h1> while keeping visual classes intact.",
      autoFixed: false,
    });
  }

  let prevLevel = $("h1").length > 0 ? 1 : 0;
  for (const h of headings) {
    const level = parseInt(h.tagName.slice(1), 10);
    if (prevLevel > 0 && level > prevLevel + 1) {
      headingSkips++;
      issues.push({
        id: nextId(),
        ruleId: "heading-hierarchy-skip",
        wcagRef: "WCAG 1.3.1 (Level A)",
        severity: "moderate",
        category: "structure",
        title: `Skipped heading level (<h${prevLevel}> -> <h${level}>)`,
        description: `Heading "${$(h).text().trim().slice(0, 48)}" jumps from h${prevLevel} directly to h${level}.`,
        selector: buildUniqueSelector($, h),
        elementSnippet: getSnippet($, h),
        impactSummary: "Confuses screen-reader outline navigation and implies missing content sections.",
        fixSummary: `Adjust semantic level to <h${prevLevel + 1}> without altering visual font styling.`,
        autoFixed: false,
      });
    }
    prevLevel = level;
  }

  // 6. Images missing alt
  let imagesTotal = 0;
  let imagesMissingAlt = 0;
  $("img").each((_, el) => {
    if (isHiddenElement($, el)) return;
    imagesTotal++;
    const alt = $(el).attr("alt");
    const ariaHidden = $(el).attr("aria-hidden") === "true" || $(el).attr("role") === "presentation";
    if (alt === undefined && !ariaHidden) {
      imagesMissingAlt++;
      issues.push({
        id: nextId(),
        ruleId: "img-alt-missing",
        wcagRef: "WCAG 1.1.1 (Level A)",
        severity: "critical",
        category: "screen-reader",
        title: "Image missing alt description",
        description: `Image (${$(el).attr("src")?.slice(0, 40) || "inline image"}) has no alt attribute.`,
        selector: buildUniqueSelector($, el),
        elementSnippet: getSnippet($, el),
        impactSummary: "Screen readers either stay silent or read out raw filenames like 'img_492.png'.",
        fixSummary: "Synthesize contextual alt text from filename, caption, or surrounding context.",
        autoFixed: false,
      });
    }
  });

  // 7. Form inputs missing label
  let inputsTotal = 0;
  let inputsUnlabeled = 0;
  $("input, select, textarea").each((_, el) => {
    if (isHiddenElement($, el)) return;
    const tag = el.tagName.toLowerCase();
    const type = ($(el).attr("type") || "text").toLowerCase();
    if (tag === "input" && (type === "hidden" || type === "submit" || type === "button" || type === "reset")) {
      return;
    }
    inputsTotal++;
    const name = getAccessibleName($, el);
    if (!name) {
      inputsUnlabeled++;
      const placeholder = $(el).attr("placeholder") || type;
      issues.push({
        id: nextId(),
        ruleId: "form-label-missing",
        wcagRef: "WCAG 1.3.1 / 4.1.2 (Level A)",
        severity: "critical",
        category: "screen-reader",
        title: `Form field (${type}) has no accessible label`,
        description: `Input relies only on visual layout or placeholder ("${placeholder}") without a <label> or aria-label.`,
        selector: buildUniqueSelector($, el),
        elementSnippet: getSnippet($, el),
        impactSummary: "Screen-reader users hear 'Edit text, blank' and do not know what value to enter.",
        fixSummary: "Attach an explicit <label> / aria-label derived from placeholder, name, or type.",
        autoFixed: false,
      });
    }
  });

  // 8. Interactive controls, buttons, links, non-semantic clickables, focus traps, tabindex
  let interactiveTotal = 0;
  let nonSemanticInteractive = 0;
  let focusTrapCount = 0;
  const focusNodesRaw: Array<{ node: AccessibilityNode; sortIndex: number; domOrder: number }> = [];
  let domCounter = 0;

  $("a, button, input, select, textarea, [role='button'], [role='link'], [onclick], [tabindex], .btn, .button, .cta, .cta-btn, .swatch").each(
    (_, el) => {
      if (isHiddenElement($, el)) return;
      const tag = el.tagName.toLowerCase();
      if (tag === "input" && ($(el).attr("type") || "").toLowerCase() === "hidden") return;

      domCounter++;
      interactiveTotal++;
      const selector = buildUniqueSelector($, el);
      const roleAttr = $(el).attr("role");
      const onclick = $(el).attr("onclick") !== undefined;
      const tabIndexAttr = $(el).attr("tabindex");
      const parsedTab = tabIndexAttr !== undefined ? parseInt(tabIndexAttr, 10) : NaN;
      const nativelyFocusable =
        tag === "button" ||
        (tag === "a" && $(el).attr("href") !== undefined) ||
        tag === "input" ||
        tag === "select" ||
        tag === "textarea";

      const isFakeButton =
        !nativelyFocusable &&
        (onclick ||
          roleAttr === "button" ||
          $(el).hasClass("btn") ||
          $(el).hasClass("button") ||
          $(el).hasClass("cta") ||
          $(el).hasClass("cta-btn") ||
          $(el).hasClass("swatch"));

      const isFocusable = nativelyFocusable || (!Number.isNaN(parsedTab) && parsedTab >= 0);
      const effectiveTabIndex = !Number.isNaN(parsedTab) ? parsedTab : isFocusable ? 0 : -1;
      const accName = getAccessibleName($, el);
      const visual = resolveElementVisualStyle($, el, cssKb, styleCache);
      const hasVisibleFocus = !visual.hasOutlineNone || visual.hasCustomFocusVisible;
      const nodeIssues: string[] = [];

      if (isFakeButton && !isFocusable) {
        nonSemanticInteractive++;
        focusTrapCount++;
        nodeIssues.push("Not keyboard focusable (missing tabindex & role)");
        issues.push({
          id: nextId(),
          ruleId: "non-semantic-interactive",
          wcagRef: "WCAG 2.1.1 / 4.1.2 (Level A)",
          severity: "critical",
          category: "keyboard",
          title: `Clickable <${tag}> is unreachable via keyboard`,
          description: `Control "${accName || selector}" uses <${tag}> instead of <button>, blocking Tab and Enter activation.`,
          selector,
          elementSnippet: getSnippet($, el),
          impactSummary: "Keyboard-only users skip right past this control and cannot complete the action.",
          fixSummary: 'Add role="button", tabindex="0", and Enter/Space keyboard activation.',
          autoFixed: false,
        });
      }

      if ((tag === "button" || roleAttr === "button" || isFakeButton) && !accName) {
        nodeIssues.push("Missing accessible button name");
        issues.push({
          id: nextId(),
          ruleId: "button-name-missing",
          wcagRef: "WCAG 4.1.2 (Level A)",
          severity: "critical",
          category: "screen-reader",
          title: "Icon-only or empty button has no accessible name",
          description: `Button (${selector}) contains no text or aria-label.`,
          selector,
          elementSnippet: getSnippet($, el),
          impactSummary: "Screen readers announce only 'Button' with zero clue what clicking it will trigger.",
          fixSummary: "Synthesize descriptive aria-label from icon class, SVG hint, or nearby action.",
          autoFixed: false,
        });
      }

      if (tag === "a") {
        const lowerName = accName.toLowerCase();
        if (!accName || AMBIGUOUS_LINK_TEXTS.has(lowerName)) {
          nodeIssues.push(`Ambiguous or empty link text ("${accName || "empty"}")`);
          issues.push({
            id: nextId(),
            ruleId: "link-name-ambiguous",
            wcagRef: "WCAG 2.4.4 (Level A)",
            severity: "serious",
            category: "screen-reader",
            title: accName ? `Ambiguous link text "${accName}"` : "Empty link with no accessible text",
            description: `Link to "${$(el).attr("href") || "#"}" gives screen-reader users no destination context out of context.`,
            selector,
            elementSnippet: getSnippet($, el),
            impactSummary: "Screen-reader link lists announce vague labels like 'click here' repeatedly.",
            fixSummary: "Add contextual aria-label describing the link destination.",
            autoFixed: false,
          });
        }
      }

      if (isFocusable && !hasVisibleFocus) {
        focusTrapCount++;
        nodeIssues.push("Focus outline removed (outline: none)");
        issues.push({
          id: nextId(),
          ruleId: "focus-outline-removed",
          wcagRef: "WCAG 2.4.7 (Level AA)",
          severity: "serious",
          category: "keyboard",
          title: "Keyboard focus indicator suppressed (outline: none)",
          description: `Interactive control (${accName || selector}) hides focus outlines with no :focus-visible replacement.`,
          selector,
          elementSnippet: getSnippet($, el),
          impactSummary: "Keyboard users lose track of where they are on the page.",
          fixSummary: "Inject high-contrast :focus-visible focus ring rules.",
          autoFixed: false,
        });
      }

      if (!Number.isNaN(parsedTab) && parsedTab > 0) {
        focusTrapCount++;
        nodeIssues.push(`Positive tabindex="${parsedTab}" breaks visual order`);
        issues.push({
          id: nextId(),
          ruleId: "positive-tabindex",
          wcagRef: "WCAG 2.4.3 (Level A)",
          severity: "serious",
          category: "keyboard",
          title: `Positive tabindex="${parsedTab}" scrambles Tab order`,
          description: `Element (${accName || selector}) jumps ahead of natural reading order.`,
          selector,
          elementSnippet: getSnippet($, el),
          impactSummary: "Keyboard navigation jumps unpredictably across the screen.",
          fixSummary: 'Normalize positive tabindex values to tabindex="0".',
          autoFixed: false,
        });
      }

      const role =
        roleAttr ||
        (tag === "a" ? "link" : tag === "button" ? "button" : tag === "input" ? `input[${$(el).attr("type") || "text"}]` : tag);

      focusNodesRaw.push({
        sortIndex: effectiveTabIndex > 0 ? effectiveTabIndex : 100000,
        domOrder: domCounter,
        node: {
          index: domCounter,
          tag,
          role,
          name: accName || "(unlabeled)",
          selector,
          isFocusable,
          tabIndex: effectiveTabIndex,
          hasVisibleFocus,
          issues: nodeIssues,
          textSample: $(el).text().replace(/\s+/g, " ").trim().slice(0, 60),
        },
      });
    }
  );

  const focusOrder = focusNodesRaw
    .sort((a, b) => a.sortIndex - b.sortIndex || a.domOrder - b.domOrder)
    .map((entry, idx) => ({ ...entry.node, index: idx + 1 }));

  // 9. Color contrast & Color-only cues
  let lowContrastCount = 0;
  const seenContrastSelectors = new Set<string>();

  $("h1, h2, h3, h4, h5, h6, p, span, a, button, label, li, td, th, div, small, strong").each(
    (_, el) => {
      if (isHiddenElement($, el)) return;
      if ($(el).hasClass("blindspot-sr-only") || $(el).hasClass("blindspot-skip-link")) return;
      const direct = getDirectText($, el);
      const fallbackText =
        el.tagName.toLowerCase() === "button" || el.tagName.toLowerCase() === "a"
          ? $(el).text().replace(/\s+/g, " ").trim()
          : direct;
      if (!fallbackText || fallbackText.length < 2) return;

      const selector = buildUniqueSelector($, el);
      if (seenContrastSelectors.has(selector)) return;
      seenContrastSelectors.add(selector);

      // Color-only instruction cue check
      const hasSemanticStatusCompanion =
        $(el).closest('[role="status"], [role="alert"]').length > 0 ||
        $(el).find(".blindspot-badge-cue").length > 0 ||
        $(el).hasClass("blindspot-badge-cue");
      if (!hasSemanticStatusCompanion && COLOR_ONLY_REGEX.test(fallbackText)) {
        issues.push({
          id: nextId(),
          ruleId: "color-only-cue",
          wcagRef: "WCAG 1.4.1 (Level A)",
          severity: "moderate",
          category: "contrast",
          title: "Relies on color alone to convey meaning",
          description: `Text "${fallbackText.slice(0, 64)}" communicates status solely via color cues.`,
          selector,
          elementSnippet: getSnippet($, el),
          impactSummary: "Color-blind users (Deuteranopia/Protanopia) cannot distinguish red/green states.",
          fixSummary: "Pair color cues with explicit status text/symbol and ARIA live status.",
          autoFixed: false,
        });
      }

      const visual = resolveElementVisualStyle($, el, cssKb, styleCache);
      const ratio = contrastRatio(visual.color, visual.backgroundColor);
      const isLargeText = visual.fontSizePx >= 24 || (visual.fontSizePx >= 18.66 && visual.isBold);
      const threshold = isLargeText ? 3.0 : 4.5;

      if (ratio < threshold) {
        lowContrastCount++;
        const fgHex = rgbaToHex(visual.color);
        const bgHex = rgbaToHex(visual.backgroundColor);
        const target = adjustColorForContrast(visual.color, visual.backgroundColor, isLargeText ? 3.2 : 4.75);

        issues.push({
          id: nextId(),
          ruleId: "color-contrast",
          wcagRef: "WCAG 1.4.3 (Level AA)",
          severity: ratio < 3.0 ? "critical" : "serious",
          category: "contrast",
          title: `Insufficient color contrast (${ratio}:1 < ${threshold}:1)`,
          description: `Text "${fallbackText.slice(0, 42)}" renders ${fgHex} on ${bgHex} (ratio ${ratio}:1, needs >= ${threshold}:1).`,
          selector,
          elementSnippet: getSnippet($, el),
          impactSummary: "Nearly unreadable for low-vision, aging, color-blind, or sunlit mobile users.",
          fixSummary: `Shift foreground to ${target.adjustedHex} (${target.achievedRatio}:1) preserving hue.`,
          contrastBefore: ratio,
          contrastAfter: target.achievedRatio,
          fgColor: fgHex,
          bgColor: bgHex,
          autoFixed: false,
        });
      }
    }
  );

  // Score calculation (deterministic, transparent 0-100)
  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const seriousCount = issues.filter((i) => i.severity === "serious").length;
  const moderateCount = issues.filter((i) => i.severity === "moderate").length;

  const rawPenalty = criticalCount * 4.5 + seriousCount * 2.5 + moderateCount * 1.5;
  const score = Math.max(12, Math.min(100, Math.round(100 * Math.exp(-rawPenalty / 85))));
  const grade: "A" | "B" | "C" | "D" | "F" =
    score >= 90 ? "A" : score >= 78 ? "B" : score >= 62 ? "C" : score >= 45 ? "D" : "F";

  return {
    score,
    grade,
    stats: {
      imagesTotal,
      imagesMissingAlt,
      inputsTotal,
      inputsUnlabeled,
      interactiveTotal,
      nonSemanticInteractive,
      lowContrastCount,
      focusTrapCount,
      missingLandmarks,
      headingSkips,
      hasSkipLink,
      zoomLocked,
      missingLang,
    },
    issues,
    focusOrder,
    cssKb,
  };
}

import * as cheerio from "cheerio";
import type { AnyNode, Element } from "domhandler";
import {
  compositeOver,
  extractColorTokenFromBackground,
  parseCssColor,
  RgbaColor,
} from "./color-contrast";

export interface ParsedCssRule {
  selector: string;
  pseudoFocus: boolean;
  specificity: number;
  declarations: Record<string, string>;
}

export interface CssKnowledgeBase {
  rules: ParsedCssRule[];
  focusOutlineRemovedSelectors: string[];
  hasFocusVisibleRule: boolean;
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, "");
}

function parseDeclarations(body: string): Record<string, string> {
  const decls: Record<string, string> = {};
  for (const part of body.split(";")) {
    const colon = part.indexOf(":");
    if (colon === -1) continue;
    const prop = part.slice(0, colon).trim().toLowerCase();
    let val = part.slice(colon + 1).trim();
    if (!prop || !val) continue;
    val = val.replace(/\s*!important\s*$/i, "").trim();
    decls[prop] = val;
  }
  return decls;
}

function computeSimpleSpecificity(selector: string): number {
  const ids = (selector.match(/#[a-zA-Z0-9_-]+/g) || []).length;
  const classes = (selector.match(/\.[a-zA-Z0-9_-]+|\[[^\]]+\]/g) || []).length;
  const tags = (selector.match(/(^|[\s>+~])[a-zA-Z][a-zA-Z0-9-]*/g) || []).length;
  return ids * 100 + classes * 10 + tags;
}

/**
 * Parses inline & external stylesheets into rule declarations, safely unwrapping
 * simple @media/@layer blocks while ignoring @keyframes / @font-face.
 */
export function parseStylesheets(cssChunks: string[]): CssKnowledgeBase {
  const rules: ParsedCssRule[] = [];
  const focusOutlineRemovedSelectors: string[] = [];
  let hasFocusVisibleRule = false;

  const processBlock = (raw: string) => {
    const clean = stripCssComments(raw);
    let idx = 0;
    while (idx < clean.length) {
      const open = clean.indexOf("{", idx);
      if (open === -1) break;
      const prelude = clean.slice(idx, open).trim();

      // Match balanced braces
      let depth = 1;
      let cursor = open + 1;
      while (cursor < clean.length && depth > 0) {
        if (clean[cursor] === "{") depth++;
        else if (clean[cursor] === "}") depth--;
        cursor++;
      }
      const body = clean.slice(open + 1, cursor - 1);
      idx = cursor;

      if (!prelude) continue;

      if (prelude.startsWith("@")) {
        const lower = prelude.toLowerCase();
        if (lower.startsWith("@media") || lower.startsWith("@layer") || lower.startsWith("@supports")) {
          if (!lower.includes("prefers-reduced-motion") && !lower.includes("print")) {
            processBlock(body);
          }
        }
        continue;
      }

      const decls = parseDeclarations(body);
      if (Object.keys(decls).length === 0) continue;

      for (const rawSel of prelude.split(",")) {
        const sel = rawSel.trim();
        if (!sel) continue;

        const isFocusPseudo = /:focus-visible\b|:focus\b/i.test(sel);
        if (/:focus-visible\b/i.test(sel)) {
          const outlineVal = (decls["outline"] || decls["outline-style"] || "").toLowerCase();
          if (outlineVal && outlineVal !== "none" && outlineVal !== "0") {
            hasFocusVisibleRule = true;
          }
          if (decls["box-shadow"] && decls["box-shadow"] !== "none") {
            hasFocusVisibleRule = true;
          }
        }

        const outlineVal = (decls["outline"] || decls["outline-style"] || "").toLowerCase();
        const removesOutline = outlineVal === "none" || outlineVal === "0" || outlineVal === "0px";
        const hasReplacementShadow = Boolean(decls["box-shadow"] && decls["box-shadow"] !== "none");
        if (removesOutline && !hasReplacementShadow) {
          focusOutlineRemovedSelectors.push(sel);
        }

        rules.push({
          selector: sel,
          pseudoFocus: isFocusPseudo,
          specificity: computeSimpleSpecificity(sel),
          declarations: decls,
        });
      }
    }
  };

  for (const chunk of cssChunks) {
    processBlock(chunk);
  }

  return {
    rules,
    focusOutlineRemovedSelectors: Array.from(new Set(focusOutlineRemovedSelectors)),
    hasFocusVisibleRule,
  };
}

export function parseInlineStyle(styleAttr: string | undefined): Record<string, string> {
  if (!styleAttr) return {};
  return parseDeclarations(styleAttr);
}

function selectorMatchesElement(
  $: cheerio.CheerioAPI,
  el: Element,
  rawSelector: string
): boolean {
  const baseSelector = rawSelector.replace(/:(hover|focus|focus-visible|focus-within|active|visited|before|after)\b/gi, "").trim();
  if (!baseSelector || baseSelector.includes("::") || baseSelector === "*") {
    return baseSelector === "*";
  }
  try {
    return $(el).is(baseSelector);
  } catch {
    return false;
  }
}

export interface ComputedVisualStyle {
  color: RgbaColor;
  backgroundColor: RgbaColor;
  fontSizePx: number;
  isBold: boolean;
  hasOutlineNone: boolean;
  hasCustomFocusVisible: boolean;
}

function parseFontSizePx(raw: string | undefined, fallback = 16): number {
  if (!raw) return fallback;
  const s = raw.trim().toLowerCase();
  if (s.endsWith("px")) return parseFloat(s) || fallback;
  if (s.endsWith("rem") || s.endsWith("em")) return (parseFloat(s) || 1) * 16;
  if (s.endsWith("pt")) return ((parseFloat(s) || 12) * 96) / 72;
  return fallback;
}

export function resolveElementVisualStyle(
  $: cheerio.CheerioAPI,
  el: Element,
  kb: CssKnowledgeBase,
  cache: Map<AnyNode, Record<string, string>>
): ComputedVisualStyle {
  const getOwnProps = (node: Element): Record<string, string> => {
    const cached = cache.get(node);
    if (cached) return cached;

    const matched = kb.rules
      .filter((r) => !r.pseudoFocus && selectorMatchesElement($, node, r.selector))
      .sort((a, b) => a.specificity - b.specificity);

    const props: Record<string, string> = {};
    for (const rule of matched) {
      Object.assign(props, rule.declarations);
    }
    Object.assign(props, parseInlineStyle($(node).attr("style")));
    cache.set(node, props);
    return props;
  };

  // Build ancestor chain root -> el
  const chain: Element[] = [];
  let cur: AnyNode | null = el;
  while (cur && cur.type === "tag") {
    chain.unshift(cur as Element);
    cur = cur.parent;
  }

  let effectiveBg: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
  let effectiveFg: RgbaColor = { r: 17, g: 24, b: 39, a: 1 };
  let fontSizePx = 16;
  let isBold = false;

  for (const node of chain) {
    const props = getOwnProps(node);
    const bgToken = extractColorTokenFromBackground(props["background-color"] || props["background"]);
    if (bgToken && bgToken.a > 0) {
      effectiveBg = bgToken.a < 1 ? compositeOver(bgToken, effectiveBg) : bgToken;
    }
    const fgToken = parseCssColor(props["color"]);
    if (fgToken) {
      effectiveFg = fgToken.a < 1 ? compositeOver(fgToken, effectiveBg) : fgToken;
    }
    if (props["font-size"]) {
      fontSizePx = parseFontSizePx(props["font-size"], fontSizePx);
    }
    if (props["font-weight"]) {
      const w = props["font-weight"].toLowerCase();
      const num = parseInt(w, 10);
      isBold = w === "bold" || w === "bolder" || (!Number.isNaN(num) && num >= 700);
    }
  }

  const own = getOwnProps(el);
  const outlineVal = (own["outline"] || own["outline-style"] || "").toLowerCase();
  let hasOutlineNone = outlineVal === "none" || outlineVal === "0" || outlineVal === "0px";
  let hasCustomFocusVisible = kb.hasFocusVisibleRule;

  // Also check :focus rules targeting this element
  for (const rule of kb.rules) {
    if (!rule.pseudoFocus) continue;
    if (selectorMatchesElement($, el, rule.selector)) {
      const o = (rule.declarations["outline"] || rule.declarations["outline-style"] || "").toLowerCase();
      const bs = (rule.declarations["box-shadow"] || "").toLowerCase();
      if ((o === "none" || o === "0" || o === "0px") && (!bs || bs === "none")) {
        hasOutlineNone = true;
      } else if (o && o !== "none" && o !== "0") {
        hasCustomFocusVisible = true;
        hasOutlineNone = false;
      } else if (bs && bs !== "none") {
        hasCustomFocusVisible = true;
        hasOutlineNone = false;
      }
    }
  }

  return {
    color: effectiveFg,
    backgroundColor: effectiveBg,
    fontSizePx,
    isBold,
    hasOutlineNone,
    hasCustomFocusVisible,
  };
}

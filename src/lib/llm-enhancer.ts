import * as cheerio from "cheerio";
import type { Element } from "domhandler";
import { parseCssColor } from "./color-contrast";
import { AuditGoal, LlmConfig } from "./types";

export interface SemanticLabelItem {
  selector: string;
  kind: "img-alt" | "button-label" | "link-label" | "input-label" | "swatch-label";
  hint: string;
}

export interface LlmEnhancementOutput {
  labelsBySelector: Record<string, string>;
  executiveSummary: string;
  llmEnhanced: boolean;
  providerUsed: string;
}

function describeHexRoughly(rawColor: string): string {
  const c = parseCssColor(rawColor);
  if (!c) return "accent";
  const { r, g, b } = c;
  if (r > 200 && g < 100 && b < 100) return "Crimson Red";
  if (r < 100 && g > 170 && b < 140) return "Emerald Green";
  if (r < 100 && g < 150 && b > 200) return "Cobalt Blue";
  if (r > 210 && g > 180 && b < 100) return "Amber Gold";
  if (r < 60 && g < 60 && b < 60) return "Charcoal Black";
  if (r > 220 && g > 220 && b > 220) return "Pure White";
  return `Color ${rawColor}`;
}

function inferImageAltHeuristic($: cheerio.CheerioAPI, el: Element): string {
  const src = $(el).attr("src") || "";
  if (src.startsWith("data:image/svg+xml")) {
    const decoded = decodeURIComponent(src);
    const textMatches = Array.from(decoded.matchAll(/<text[^>]*>([^<]+)<\/text>/gi))
      .map((m) => m[1].trim())
      .filter(Boolean);
    if (textMatches.length > 0) {
      return `${textMatches.join(" — ")} banner graphic`;
    }
  }
  const figCaption = $(el).closest("figure").find("figcaption").text().trim();
  if (figCaption) return figCaption.slice(0, 90);
  const nextCaption = $(el).next(".caption, figcaption").text().trim();
  if (nextCaption) return nextCaption.slice(0, 90);
  const parentHeading = $(el).closest("div, section, article").find("h1,h2,h3,h4").first().text().trim();
  if (parentHeading) return `Illustration for ${parentHeading.slice(0, 60)}`;
  const filename = src.split("/").pop()?.split("?")[0]?.replace(/[-_]/g, " ")?.replace(/\.\w+$/, "");
  if (filename && filename.length > 2 && !filename.startsWith("data:")) {
    return `${filename} preview image`;
  }
  return "Informational section graphic";
}

function inferButtonLabelHeuristic($: cheerio.CheerioAPI, el: Element): string {
  const cls = ($(el).attr("class") || "").toLowerCase();
  const id = ($(el).attr("id") || "").toLowerCase();
  const html = ($.html(el) || "").toLowerCase();
  const style = ($(el).attr("style") || "").toLowerCase();

  if (cls.includes("swatch") || (style.includes("background") && $(el).text().trim() === "")) {
    const bgMatch = style.match(/background(?:-color)?\s*:\s*([^;]+)/i);
    if (bgMatch) {
      return `Select ${describeHexRoughly(bgMatch[1].trim())} option`;
    }
    return "Select color variant";
  }

  if (cls.includes("close") || id.includes("close") || html.includes("18 6l6 18") || html.includes("m18 6")) {
    return "Close panel";
  }
  if (cls.includes("search") || id.includes("search") || html.includes("21 21l-4.35") || $(el).prev("input[type='search']").length > 0) {
    return "Submit search query";
  }
  if (cls.includes("cart") || cls.includes("bag") || html.includes("v14a2 2 0 0 0 2 2h14")) {
    return "Open shopping bag";
  }
  if (cls.includes("menu") || cls.includes("hamburger")) {
    return "Toggle navigation menu";
  }
  const title = $(el).attr("title")?.trim();
  if (title) return title;
  return "Activate action";
}

function inferLinkLabelHeuristic($: cheerio.CheerioAPI, el: Element): string {
  const href = ($(el).attr("href") || "").trim();
  const current = $(el).text().replace(/\s+/g, " ").trim();
  const prevHeading = $(el).closest("div, section, article, p").find("h1,h2,h3,h4").first().text().trim();
  const parentText = $(el).parent().text().replace(/\s+/g, " ").trim();

  if (href.startsWith("#") && href.length > 1) {
    const topic = href.slice(1).replace(/[-_]/g, " ");
    return `Jump to ${topic} section`;
  }
  if (prevHeading) {
    return `${current || "Open"}: ${prevHeading.slice(0, 50)}`;
  }
  const slug = href.replace(/^https?:\/\/[^/]+/, "").replace(/[\/_-]+/g, " ").trim();
  if (slug && slug.length > 2) {
    return `${current || "Open"} (${slug.slice(0, 42)})`;
  }
  if (parentText.length > current.length + 8) {
    const cleanContext = parentText.replace(current, "").trim().slice(0, 48);
    return `${current}: ${cleanContext}`;
  }
  return `${current || "Navigate"} details`;
}

function inferInputLabelHeuristic($: cheerio.CheerioAPI, el: Element): string {
  const placeholder = $(el).attr("placeholder")?.trim();
  if (placeholder) return placeholder;
  const name = $(el).attr("name")?.replace(/[-_]/g, " ").trim();
  if (name) return name.replace(/\b\w/g, (c) => c.toUpperCase());
  const type = ($(el).attr("type") || "text").trim();
  return `${type.charAt(0).toUpperCase() + type.slice(1)} input`;
}

export function buildHeuristicLabels(
  $: cheerio.CheerioAPI,
  items: SemanticLabelItem[]
): Record<string, string> {
  const map: Record<string, string> = {};
  for (const item of items) {
    let el: Element | undefined;
    try {
      const node = $(item.selector).first()[0];
      el = node && node.type === "tag" ? (node as Element) : undefined;
    } catch {
      el = undefined;
    }
    if (!el) continue;

    switch (item.kind) {
      case "img-alt":
        map[item.selector] = inferImageAltHeuristic($, el);
        break;
      case "button-label":
      case "swatch-label":
        map[item.selector] = inferButtonLabelHeuristic($, el);
        break;
      case "link-label":
        map[item.selector] = inferLinkLabelHeuristic($, el);
        break;
      case "input-label":
        map[item.selector] = inferInputLabelHeuristic($, el);
        break;
    }
  }
  return map;
}

async function callOpenAiJson(
  apiKey: string,
  model: string,
  prompt: string
): Promise<{ labels?: Record<string, string>; executiveSummary?: string } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You are BlindSpot, an expert WCAG 2.1 AA accessibility remediation agent. Output valid JSON only with keys `labels` (object mapping selector -> concise accessible label) and `executiveSummary` (2-sentence summary).",
          },
          { role: "user", content: prompt },
        ],
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return content ? JSON.parse(content) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiJson(
  apiKey: string,
  model: string,
  prompt: string
): Promise<{ labels?: Record<string, string>; executiveSummary?: string } | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "You are BlindSpot, an expert WCAG 2.1 AA accessibility remediation agent. Return strict JSON with keys `labels` (object mapping CSS selector to concise accessible label) and `executiveSummary` (2 concise sentences).\n\n" +
                  prompt,
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function synthesizeContextualLabels(
  $: cheerio.CheerioAPI,
  items: SemanticLabelItem[],
  pageTitle: string,
  goal: AuditGoal,
  beforeScore: number,
  afterEstimatedLabel: string,
  llmConfig?: LlmConfig
): Promise<LlmEnhancementOutput> {
  const heuristicLabels = buildHeuristicLabels($, items);
  const fallbackSummary = `BlindSpot audited "${pageTitle}" for "${goal}" accessibility barriers, resolving ${items.length} semantic label gaps alongside contrast, focus-ring, landmark, and keyboard-trap patches (baseline score ${beforeScore}/100 -> ${afterEstimatedLabel}).`;

  const BUILTIN_ENGINE = "BlindSpot Autonomous Engine";
  const providerPref = llmConfig?.provider || "auto";
  if (providerPref === "none") {
    return {
      labelsBySelector: heuristicLabels,
      executiveSummary: fallbackSummary,
      llmEnhanced: false,
      providerUsed: BUILTIN_ENGINE,
    };
  }

  const userKey = llmConfig?.apiKey?.trim();
  const openaiKey = providerPref === "openai" ? userKey || process.env.OPENAI_API_KEY : process.env.OPENAI_API_KEY;
  const geminiKey = providerPref === "gemini" ? userKey || process.env.GEMINI_API_KEY : process.env.GEMINI_API_KEY;

  const hasOpenAi = Boolean(openaiKey && (providerPref === "auto" || providerPref === "openai"));
  const hasGemini = Boolean(geminiKey && (providerPref === "auto" || providerPref === "gemini"));

  if (!hasOpenAi && !hasGemini) {
    return {
      labelsBySelector: heuristicLabels,
      executiveSummary: fallbackSummary,
      llmEnhanced: false,
      providerUsed: BUILTIN_ENGINE,
    };
  }

  const prompt = JSON.stringify({
    pageTitle,
    goal,
    elementsNeedingAccessibleNames: items.slice(0, 18),
    baselineHeuristics: heuristicLabels,
  });

  let parsed: { labels?: Record<string, string>; executiveSummary?: string } | null = null;
  let providerUsed = BUILTIN_ENGINE;

  if (hasGemini && (providerPref === "gemini" || !hasOpenAi)) {
    const model = llmConfig?.model?.trim() || "gemini-2.5-flash";
    parsed = await callGeminiJson(geminiKey!, model, prompt);
    if (parsed) providerUsed = `Gemini (${model})`;
  }
  if (!parsed && hasOpenAi && providerPref !== "gemini") {
    const model = llmConfig?.model?.trim() || "gpt-4o-mini";
    parsed = await callOpenAiJson(openaiKey!, model, prompt);
    if (parsed) providerUsed = `OpenAI (${model})`;
  }

  if (!parsed) {
    return {
      labelsBySelector: heuristicLabels,
      executiveSummary: fallbackSummary,
      llmEnhanced: false,
      providerUsed: BUILTIN_ENGINE,
    };
  }

  const mergedLabels = { ...heuristicLabels };
  if (parsed.labels && typeof parsed.labels === "object") {
    for (const [sel, val] of Object.entries(parsed.labels)) {
      if (typeof val === "string" && val.trim().length >= 2) {
        mergedLabels[sel] = val.trim().slice(0, 110);
      }
    }
  }

  return {
    labelsBySelector: mergedLabels,
    executiveSummary:
      typeof parsed.executiveSummary === "string" && parsed.executiveSummary.trim()
        ? parsed.executiveSummary.trim()
        : fallbackSummary,
    llmEnhanced: true,
    providerUsed,
  };
}

import * as cheerio from "cheerio";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "0.0.0.0",
  "127.0.0.1",
  "::1",
  "metadata.google.internal",
  "169.254.169.254",
]);

function isPrivateIp(host: string): boolean {
  const clean = host.replace(/^\[|\]$/g, "");
  const ipType = net.isIP(clean);
  if (ipType === 4) {
    const parts = clean.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  } else if (ipType === 6) {
    const lower = clean.toLowerCase();
    if (lower === "::1" || lower === "::" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80")) {
      return true;
    }
  }
  return false;
}

export function assertSafePublicUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error("Please enter a valid http:// or https:// URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    isPrivateIp(hostname)
  ) {
    throw new Error("Private or loopback network URLs are blocked for safety.");
  }

  return parsed;
}

export interface FetchedPagePayload {
  finalUrl: string;
  html: string;
  externalCss: string[];
  fetchedStylesheetCount: number;
  pageTitle: string;
}

export async function fetchLiveTarget(rawUrl: string): Promise<FetchedPagePayload> {
  const startUrl = assertSafePublicUrl(rawUrl);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 11000);

  let html = "";
  let finalUrl = startUrl.toString();

  try {
    const res = await fetch(startUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (res.url) {
      assertSafePublicUrl(res.url);
      finalUrl = res.url;
    }

    if (!res.ok) {
      throw new Error(
        `Target returned HTTP ${res.status}. Some sites block automated requests. Try another URL, paste the HTML directly, or select a demo page.`
      );
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      throw new Error(`Expected an HTML webpage but received "${contentType || "unknown"}".`);
    }

    const rawText = await res.text();
    if (!rawText.trim()) {
      throw new Error("The target page returned an empty HTML document.");
    }
    html = rawText.slice(0, 1_500_000);
  } finally {
    clearTimeout(timer);
  }

  const $ = cheerio.load(html);
  const pageTitle = $("title").first().text().trim() || new URL(finalUrl).hostname;

  // Fetch up to 3 external stylesheets to resolve real contrast & focus styles
  const stylesheetHrefs: string[] = [];
  $('link[rel="stylesheet"]').each((_, el) => {
    const href = $(el).attr("href");
    if (href && stylesheetHrefs.length < 3) {
      try {
        const resolved = new URL(href, finalUrl);
        assertSafePublicUrl(resolved.toString());
        stylesheetHrefs.push(resolved.toString());
      } catch {
        // Ignore invalid or blocked stylesheet URLs
      }
    }
  });

  const externalCss: string[] = [];
  await Promise.all(
    stylesheetHrefs.map(async (cssUrl) => {
      const cssCtrl = new AbortController();
      const cssTimer = setTimeout(() => cssCtrl.abort(), 4500);
      try {
        const r = await fetch(cssUrl, {
          signal: cssCtrl.signal,
          headers: { Accept: "text/css,*/*;q=0.1" },
        });
        if (r.ok) {
          const cssText = (await r.text()).slice(0, 180_000);
          externalCss.push(cssText);
        }
      } catch {
        // Non-fatal: proceed with inline/style tags
      } finally {
        clearTimeout(cssTimer);
      }
    })
  );

  // Inject <base href> in HTML if missing so relative CSS/assets resolve inside preview sandbox
  if ($("base").length === 0 && $("head").length > 0) {
    $("head").prepend(`<base href="${finalUrl.replace(/"/g, "&quot;")}" />`);
    html = $.html();
  }

  return {
    finalUrl,
    html,
    externalCss,
    fetchedStylesheetCount: externalCss.length,
    pageTitle,
  };
}

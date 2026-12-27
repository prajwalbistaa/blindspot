import { AuditGoal } from "./types";

export interface SitePreset {
  id: string;
  name: string;
  category: string;
  tagline: string;
  defaultGoal: AuditGoal;
  fakeUrl: string;
  html: string;
}

export const SITE_PRESETS: SitePreset[] = [
  {
    id: "nova-checkout",
    name: "NovaPay Cloud Checkout",
    category: "SaaS Upgrade & Billing",
    tagline: "Icon-only close button, placeholder-only inputs, clickable <div> CTA, outline:none & pale gray contrast.",
    defaultGoal: "signup",
    fakeUrl: "https://demo.blindspot.dev/novapay-checkout",
    html: `<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no, maximum-scale=1" />
  <title>NovaPay Cloud | Upgrade to Pro</title>
  <style>
    * { box-sizing: border-box; outline: none; }
    body { margin: 0; font-family: Inter, system-ui, -apple-system, sans-serif; background: #f8fafc; color: #1e293b; }
    .topbar { background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 14px 28px; display: flex; justify-content: space-between; align-items: center; }
    .brand { font-weight: 800; font-size: 18px; color: #0f172a; display: flex; align-items: center; gap: 8px; }
    .nav-links { display: flex; gap: 18px; align-items: center; }
    .nav-links a { color: #94a3b8; text-decoration: none; font-size: 13px; font-weight: 500; }
    .icon-close { background: #f1f5f9; border: none; width: 34px; height: 34px; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; color: #64748b; }
    .container { max-width: 820px; margin: 28px auto; padding: 0 20px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 22px; }
    .card { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 22px; box-shadow: 0 6px 20px rgba(15,23,42,0.04); }
    .eyebrow { color: #94a3b8; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 6px; }
    .card h4 { margin: 0 0 10px; font-size: 20px; color: #0f172a; }
    .subtitle { color: #9ca3af; font-size: 13px; line-height: 1.5; margin: 0 0 18px; }
    .field { margin-bottom: 12px; }
    .input { width: 100%; padding: 11px 12px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 14px; color: #334155; background: #ffffff; }
    .status-note { font-size: 12px; color: #ef4444; background: #fef2f2; border-radius: 8px; padding: 9px 11px; margin-bottom: 14px; display: flex; align-items: center; gap: 8px; }
    .dot-red { width: 9px; height: 9px; border-radius: 999px; background: #ef4444; display: inline-block; }
    .cta-btn { background: #38bdf8; color: #ffffff; text-align: center; padding: 12px 16px; border-radius: 10px; font-weight: 700; font-size: 14px; cursor: pointer; }
    .summary-price { font-size: 32px; font-weight: 800; color: #0f172a; margin: 8px 0; }
    .muted-row { display: flex; justify-content: space-between; font-size: 13px; color: #9ca3af; padding: 8px 0; border-bottom: 1px solid #f1f5f9; }
    .plan-img { width: 100%; height: 96px; border-radius: 10px; object-fit: cover; margin-bottom: 12px; display: block; background: #e0f2fe; }
    .footer-help { font-size: 12px; color: #94a3b8; margin-top: 12px; }
    .footer-help a { color: #60a5fa; }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="brand">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="#0284c7"><circle cx="12" cy="12" r="10"/></svg>
      NovaPay Cloud
    </div>
    <div class="nav-links">
      <a href="#pricing">Pricing</a>
      <a href="#docs">API Docs</a>
      <a href="#support">click here</a>
      <button class="icon-close" type="button">
        <svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
      </button>
    </div>
  </div>

  <div class="container">
    <div class="card">
      <p class="eyebrow">Step 2 of 2</p>
      <h4>Complete Billing Information</h4>
      <p class="subtitle">Instant activation for up to 25 team workspaces and priority webhooks.</p>

      <div class="field">
        <input class="input" type="email" name="billing_email" placeholder="Work email address" />
      </div>
      <div class="field">
        <input class="input" type="text" name="card_number" placeholder="Card number (4242 •••• •••• 4242)" />
      </div>
      <div class="field">
        <input class="input" type="text" name="company_tax_id" placeholder="Company GST / Tax ID (optional)" />
      </div>

      <div class="status-note">
        <span class="dot-red"></span>
        <span>Fields marked in red are required before checkout proceeds.</span>
      </div>

      <div class="cta-btn" onclick="this.textContent='Processing Upgrade...'">Upgrade &amp; Pay $49/mo</div>
      <p class="footer-help">Need enterprise invoicing? <a href="/enterprise">Read more</a></p>
    </div>

    <div class="card">
      <img class="plan-img" src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='96'><rect width='320' height='96' fill='%23e0f2fe'/><text x='18' y='54' font-family='sans-serif' font-size='18' font-weight='bold' fill='%230369a1'>NovaPay Pro Workspace</text></svg>" />
      <h4>Order Summary</h4>
      <div class="summary-price">$49.00 <span style="font-size:13px; color:#94a3b8; font-weight:500;">/ month</span></div>
      <div class="muted-row"><span>25 Team Seats</span><span>Included</span></div>
      <div class="muted-row"><span>99.99% Uptime SLA</span><span>Included</span></div>
      <div class="muted-row"><span>Promo Discount</span><span>-$0.00</span></div>
    </div>
  </div>
</body>
</html>`,
  },
  {
    id: "metro-civic",
    name: "MetroCity Citizen Benefits Portal",
    category: "Public Services & Transit",
    tagline: "Scrambled positive tabindex, missing landmarks, illegible alert banner, ambiguous links & uncaptioned photos.",
    defaultGoal: "navigate",
    fakeUrl: "https://demo.blindspot.dev/metro-civic",
    html: `<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MetroCity Citizen Subsidy &amp; Transit Portal</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #f1f5f9; color: #1e293b; }
    .header { background: #0f172a; color: #ffffff; padding: 14px 26px; display: flex; align-items: center; justify-content: space-between; }
    .header-nav { display: flex; gap: 16px; }
    .header-nav a { color: #64748b; text-decoration: none; font-size: 13px; }
    .header-nav a:focus { outline: none; }
    .hero { background: #ffffff; max-width: 820px; margin: 24px auto; padding: 24px; border-radius: 12px; border: 1px solid #cbd5e1; }
    .alert { background: #fef9c3; color: #ca8a04; padding: 12px 14px; border-radius: 8px; font-size: 13px; margin-bottom: 16px; border: 1px solid #fde047; }
    h3 { margin: 0 0 8px; font-size: 22px; color: #0f172a; }
    .lead { color: #94a3b8; font-size: 14px; margin: 0 0 18px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 18px; }
    .panel { border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; background: #f8fafc; }
    .panel img { width: 100%; height: 76px; border-radius: 8px; display: block; margin-bottom: 8px; }
    .panel p { font-size: 13px; color: #64748b; margin: 0 0 8px; }
    .btn-apply { display: inline-block; background: #22c55e; color: #ffffff; padding: 10px 16px; border-radius: 8px; font-weight: 700; font-size: 13px; cursor: pointer; }
    .search-box { display: flex; gap: 8px; margin-top: 12px; }
    .search-box input { flex: 1; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; }
    .search-box button { padding: 0 14px; background: #e2e8f0; border: none; border-radius: 8px; cursor: pointer; }
  </style>
</head>
<body>
  <div class="header">
    <div style="font-weight:700; font-size:16px;">MetroCity Civic Hub</div>
    <div class="header-nav">
      <a href="#transit" tabindex="4">Transit Pass</a>
      <a href="#housing" tabindex="2">Housing Grant</a>
      <a href="#faq">here</a>
    </div>
  </div>

  <div class="hero">
    <div class="alert">Notice: Applications marked in yellow expire this Friday at 5:00 PM.</div>
    <h3>2026 Student &amp; Senior Commuter Pass</h3>
    <p class="lead">Verify eligibility and submit your municipal transit subsidy request in under two minutes.</p>

    <div class="grid">
      <div class="panel">
        <img src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='76'><rect width='300' height='76' fill='%23dbeafe'/><text x='14' y='44' font-family='sans-serif' font-size='15' font-weight='bold' fill='%231e40af'>Metro Bus &amp; Rail Pass</text></svg>" />
        <p>50% fare subsidy for registered students and seniors across Zones 1–4.</p>
        <a href="/transit-rules">Learn more</a>
      </div>
      <div class="panel">
        <img src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='76'><rect width='300' height='76' fill='%23dcfce7'/><text x='14' y='44' font-family='sans-serif' font-size='15' font-weight='bold' fill='%23166534'>Clean Energy Rebate</text></svg>" />
        <p>Household solar and EV micro-mobility grant voucher application.</p>
        <a href="/rebate-rules">Read more</a>
      </div>
    </div>

    <div class="search-box">
      <input type="search" name="citizen_lookup" placeholder="Enter Ward ID or Postcode" tabindex="5" />
      <button type="button">
        <svg width="16" height="16" viewBox="0 0 24 24" stroke="#475569" fill="none" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
      </button>
    </div>

    <div style="margin-top:16px;">
      <span class="btn-apply" onclick="this.textContent='Draft Started'">Start Subsidy Application</span>
    </div>
  </div>
</body>
</html>`,
  },
  {
    id: "pulse-shop",
    name: "AuraWear Sneaker Drop",
    category: "E-Commerce Product Page",
    tagline: "Color-swatch <span> traps, pale sale badges, unlabeled restock alert input & missing image alts.",
    defaultGoal: "signup",
    fakeUrl: "https://demo.blindspot.dev/aurawear-drop",
    html: `<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, user-scalable=no" />
  <title>AuraWear Aero-X1 Limited Drop</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #f8fafc; }
    .bar { padding: 14px 26px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; }
    .bar a { color: #475569; text-decoration: none; font-size: 13px; margin-right: 14px; }
    .wrap { max-width: 820px; margin: 26px auto; padding: 0 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
    .product-img { width: 100%; height: 220px; border-radius: 14px; display: block; border: 1px solid #1e293b; }
    .badge { display: inline-block; background: #1e293b; color: #64748b; padding: 4px 10px; border-radius: 999px; font-size: 11px; margin-bottom: 8px; }
    h4 { margin: 0 0 8px; font-size: 24px; color: #f8fafc; }
    .desc { color: #64748b; font-size: 13px; line-height: 1.5; margin: 0 0 14px; }
    .swatches { display: flex; gap: 10px; margin-bottom: 16px; }
    .swatch { width: 28px; height: 28px; border-radius: 999px; cursor: pointer; display: inline-block; border: 2px solid #334155; }
    .notify-row { display: flex; gap: 8px; margin-bottom: 14px; }
    .notify-row input { flex: 1; padding: 10px 12px; border-radius: 8px; border: 1px solid #334155; background: #111827; color: #f8fafc; }
    .buy-cta { background: #22d3ee; color: #ffffff; font-weight: 700; text-align: center; padding: 12px; border-radius: 10px; cursor: pointer; }
    .buy-cta:focus, button:focus, a:focus { outline: none; }
  </style>
</head>
<body>
  <div class="bar">
    <strong>AURAWEAR</strong>
    <div>
      <a href="#drops">Drops</a>
      <a href="#sizing">Sizing</a>
      <button type="button" style="background:#1e293b;color:#94a3b8;border:none;padding:7px 10px;border-radius:8px;cursor:pointer;">
        <svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/></svg>
      </button>
    </div>
  </div>

  <div class="wrap">
    <div>
      <img class="product-img" src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='360' height='220'><rect width='360' height='220' fill='%23111827'/><circle cx='180' cy='110' r='74' fill='%230e7490' opacity='0.35'/><text x='64' y='118' font-family='sans-serif' font-size='22' font-weight='bold' fill='%23e2e8f0'>Aero-X1 Carbon Runner</text></svg>" />
    </div>
    <div>
      <span class="badge">LIMITED EDITION • $189</span>
      <h4>Aero-X1 Carbon Runner</h4>
      <p class="desc">Ultra-light knit upper with dual-density nitrogen foam. Select colorway and join restock SMS alerts.</p>
      <div class="swatches">
        <span class="swatch" style="background:#ef4444" onclick="this.style.borderColor='#fff'"></span>
        <span class="swatch" style="background:#10b981" onclick="this.style.borderColor='#fff'"></span>
        <span class="swatch" style="background:#3b82f6" onclick="this.style.borderColor='#fff'"></span>
      </div>
      <div class="notify-row">
        <input type="email" name="drop_email" placeholder="Email for instant restock alert" />
      </div>
      <div class="buy-cta" onclick="this.textContent='Added to Bag!'">Add to Bag | $189</div>
      <p style="font-size:12px;color:#475569;margin-top:10px;">Shipping policy details: <a href="/shipping" style="color:#64748b;">click here</a></p>
    </div>
  </div>
</body>
</html>`,
  },
  {
    id: "pixel-news",
    name: "TechPulse Editorial & Newsletter",
    category: "Media & Publishing",
    tagline: "Skipped heading hierarchy (h1 -> h4), faint author bylines, unlabeled newsletter & vague links.",
    defaultGoal: "audit",
    fakeUrl: "https://demo.blindspot.dev/techpulse-daily",
    html: `<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TechPulse Daily | Accessibility Systems Report</title>
  <style>
    body { margin: 0; font-family: Georgia, serif; background: #ffffff; color: #1e293b; }
    .mast { border-bottom: 2px solid #0f172a; padding: 14px 28px; display: flex; justify-content: space-between; align-items: center; font-family: system-ui, sans-serif; }
    .mast h1 { margin: 0; font-size: 20px; }
    .article { max-width: 720px; margin: 28px auto; padding: 0 20px; }
    .byline { font-family: system-ui, sans-serif; font-size: 12px; color: #cbd5e1; margin-bottom: 14px; }
    h4 { font-size: 24px; margin: 10px 0; color: #0f172a; }
    p { font-size: 16px; line-height: 1.7; color: #475569; }
    .caption { font-family: system-ui, sans-serif; font-size: 12px; color: #94a3b8; margin-top: 6px; }
    .newsletter { margin-top: 24px; padding: 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; font-family: system-ui, sans-serif; }
    .newsletter input { padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; width: 65%; }
    .newsletter button { padding: 10px 16px; background: #93c5fd; color: #ffffff; border: none; border-radius: 8px; font-weight: 700; cursor: pointer; }
    .newsletter button:focus { outline: none; }
  </style>
</head>
<body>
  <div class="mast">
    <h1>TechPulse Daily</h1>
    <div>
      <a href="#technology" style="color:#94a3b8;margin-right:14px;text-decoration:none;">Technology</a>
      <a href="#policy" style="color:#94a3b8;text-decoration:none;">Policy</a>
    </div>
  </div>
  <div class="article">
    <h4>Why 96% of Web Apps Still Break for Assistive Technology</h4>
    <div class="byline">By Editorial Desk • Updated Dec 26, 2026 • 4 min read</div>
    <img style="width:100%;height:140px;border-radius:10px;display:block;" src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='680' height='140'><rect width='680' height='140' fill='%23eff6ff'/><text x='24' y='78' font-family='sans-serif' font-size='20' font-weight='bold' fill='%231d4ed8'>Web Accessibility Gap Benchmark 2026</text></svg>" />
    <div class="caption">Figure 1: Automated scanners report defects, but rarely verify whether a user can complete the task.</div>
    <p>Static checklists overwhelm engineering teams with hundreds of abstract warnings while missing whether a real person can still check out or read an article. <a href="/full-report" style="color:#60a5fa;">Read more</a></p>

    <div class="newsletter">
      <p style="margin:0 0 10px;font-size:14px;font-weight:700;color:#0f172a;">Get the Morning Briefing</p>
      <input type="email" name="newsletter_email" placeholder="Enter your email" />
      <button type="submit">Subscribe</button>
    </div>
  </div>
</body>
</html>`,
  },
];

export function getPresetById(id: string | undefined): SitePreset {
  return SITE_PRESETS.find((p) => p.id === id) || SITE_PRESETS[0];
}

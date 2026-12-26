# BlindSpot — Autonomous Web Accessibility & Live Remediation Agent

> **Don't just list accessibility errors. Experience the web through real assistive barriers, patch the code, and prove users can finish the task.**

Built for **AI Agent Hackathon 2026 (Cosmicraft Labs)** under the **Open Innovation** theme: *solving an overlooked real-world problem with autonomous multi-step AI agents.*

---

## 1. The Overlooked Problem

Over **96% of public websites** fail basic WCAG 2.1 accessibility checks — locking out blind screen-reader users, color-blind and low-vision readers, and keyboard-only navigators from essential everyday tasks like paying bills, applying for public subsidies, or completing online checkout.

Existing tools stop at **passive checklists**:
- They dump 150 abstract warnings without showing *whether a human can actually finish the task*.
- They do not synthesize working code fixes.
- They never re-test the patched UI to verify that the barrier is genuinely gone.

---

## 2. Our Solution: BlindSpot

**BlindSpot** is an autonomous **Persona-Swarm Accessibility & Remediation Agent**. Given any live public URL, raw HTML snippet, or interactive benchmark target, BlindSpot:

1. **Inspects Live DOM + CSS Cascade** — Safely fetches HTML and external stylesheets (with SSRF guardrails), builds the Accessibility Tree, resolves inherited backgrounds, and computes exact WCAG 2.1 sRGB contrast ratios and keyboard focus order.
2. **Dispatches a 3-Persona User Swarm** — Simulates goal-directed journeys by:
   - **Maya Lin (Blind • Screen Reader User):** Navigates landmarks, heading hierarchy, image `alt` descriptions, form `<label>` bindings, and button/link accessible names.
   - **Arjun Patel (Low Vision & Deuteranopia • 200% Zoom):** Verifies viewport zoom freedom, WCAG AA contrast (`4.5:1` / `3.0:1`), and color-only status traps.
   - **Elena Vance (Keyboard-Only Navigator):** Steps through Tab order, flags `outline: none` focus traps, catches positive `tabindex` jumps, and detects unreachable `<div onclick>` / `<span>` controls.
3. **Synthesizes Surgical HTML/ARIA/CSS Patches** — Uses optional LLM reasoning (Google Gemini or OpenAI) paired with a deterministic context-aware synthesis engine to generate hue-preserving WCAG AA color shifts, `aria-label`s, `alt` texts, semantic landmarks, skip links, and keyboard handlers.
4. **Runs a Self-Correcting Verification Loop** — Re-runs both the WCAG analyzer and all 3 persona journeys on the **patched HTML** (with an automatic Pass 2 tightening pass if stubborn CSS contrast rules conflict) until task recovery is verified.
5. **Renders an Interactive Before / After Studio** — Split-screen & drag-slider sandbox with real SVG color-blindness filters (Deuteranopia, Protanopia, Tritanopia, Achromatopsia, Low-Vision Blur), numbered Keyboard Tab-Order pins, and an interactive Screen-Reader Walkthrough Tour (with optional Web Speech narration).
6. **Exports Production PR Artifacts** — One-click Unified Git Diff (`.patch`), drop-in `blindspot-fix.css`, drop-in `blindspot-aria.js`, Markdown Audit Report, and GitHub PR description.

---

## 3. Agentic Architecture

```mermaid
flowchart TD
    U["User Input: Live URL / HTML / Benchmark + Task Goal"] --> R["Reconnaissance Tool: fetch_live_page() + SSRF Guard"]
    R --> A["Analysis Tool: analyze_accessibility_tree() + CSS Contrast Solver"]
    A --> S["Persona Swarm Simulation (Baseline)"]
    S --> M["Maya (Screen Reader)"]
    S --> AR["Arjun (Deuteranopia + Zoom)"]
    S --> E["Elena (Keyboard Only)"]
    M & AR & E --> L["Context Synthesis: synthesize_accessible_names() (Gemini / OpenAI / Built-in Engine)"]
    L --> P["Patch Engine: apply_and_verify_patches()"]
    P --> V{"Verification Loop: Any Contrast/Focus Gaps?"}
    V -- "Yes (Pass 2 Self-Correction)" --> P
    V -- "Verified Clean" --> OUT["Interactive Before/After Studio + Git Diff + CSS/JS + PR Report"]
```

### Why This Is True Agentic AI (Not a Static Wrapper)
- **Autonomous Tool Chaining:** Live HTTP/CSS fetching → CSS cascade resolution → WCAG relative luminance math → DOM tree traversal → patch synthesis → re-evaluation.
- **Goal-Directed Reasoning:** Persona agents evaluate whether a specific task (`Complete Signup / Primary CTA`, `Navigate Landmarks`, or `Full Audit`) succeeds or gets blocked.
- **Self-Correction Verification Loop:** BlindSpot never trusts its first patch blindly — it re-audits the actual patched output and triggers Pass 2 `!important` specificity escalation when needed.
- **Zero-Crash Reliability:** Runs end-to-end out of the box via the built-in deterministic heuristic synthesizer, and upgrades seamlessly when `GEMINI_API_KEY` or `OPENAI_API_KEY` is provided via environment variables or the in-app BYOK settings drawer.

---

## 4. Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Turbopack) + React 19
- **Styling & Icons:** Tailwind CSS v4, Lucide Icons, custom SVG Color-Vision Deficiency `<feColorMatrix>` filters
- **Parsing & Diffing:** `cheerio` + `domhandler`, custom CSS cascade & WCAG 2.1 luminance/HSL contrast solver, `diff` (unified patch generation)
- **Streaming Telemetry:** Server-Sent Events (`/api/agent/run`) streaming real-time agent steps, tool calls, persona runs, and verification loops
- **Security:** SSRF origin validator blocking loopback/private network IPs, sandboxed `<iframe sandbox="allow-scripts">` preview isolation via `postMessage`

---

## 5. Local Setup

### Prerequisites
- Node.js 20+ (tested on Node 24)
- npm 10+

### Install & Run
```bash
git clone <your-public-repo-url>
cd blindspot
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Optional AI Brain Configuration
Copy `.env.example` to `.env.local` if you want LLM-enhanced semantic label synthesis via server env (or enter a key in the UI's **Autonomous Engine** button):
```env
# Optional — BlindSpot works end-to-end out of the box even without API keys!
GEMINI_API_KEY=
OPENAI_API_KEY=
```

### Production Build & Verification
```bash
npx tsc --noEmit
npm run build
npm run start
```

---

## 6. Deployment

### Option A: Vercel (Recommended — 1-Click / CLI)
1. Push this repository to a public GitHub repository.
2. Import the repo in [vercel.com/new](https://vercel.com/new) (root directory: `.`).
3. Optional: add `GEMINI_API_KEY` or `OPENAI_API_KEY` in Environment Variables.
4. Click **Deploy** — `vercel.json` is pre-configured.

### Option B: Docker / Render / Railway
```bash
docker build -t blindspot .
docker run -p 3000:3000 blindspot
```

---

## 7. Project Structure

```text
src/
├── app/
│   ├── api/agent/run/route.ts    # Streaming SSE agent orchestrator endpoint
│   ├── api/health/route.ts       # Health & LLM capability probe
│   ├── globals.css               # Accessible dark studio theme + focus rings
│   ├── layout.tsx                # Self-audited root layout + skip link
│   └── page.tsx                  # Entry point
├── components/
│   ├── BeforeAfterSandbox.tsx    # Split/Slider preview, Vision Lenses, Tab Pins, SR Tour
│   ├── BlindSpotStudio.tsx       # Mission Launcher, Scorecards, Studio Tabs
│   ├── ExportPanel.tsx           # Unified Git Diff, CSS, JS, Markdown & PR exporter
│   ├── IssuesPanel.tsx           # Filterable WCAG defects & contrast color swatches
│   ├── MissionTrace.tsx          # Live SSE agent telemetry stream
│   ├── ScoreGauge.tsx            # Circular score & grade indicator
│   └── VisionFilters.tsx         # SVG <feColorMatrix> Protanopia/Deuteranopia/Tritanopia filters
└── lib/
    ├── a11y-analyzer.ts          # WCAG 2.1 AA DOM tree & focus-order analyzer
    ├── agent-runner.ts           # Multi-step agent orchestration & trace emitter
    ├── color-contrast.ts         # Exact WCAG luminance, alpha compositing & HSL fixer
    ├── css-analyzer.ts           # CSS rule cascade & :focus-visible analyzer
    ├── fetch-target.ts           # Safe public webpage & stylesheet fetcher (SSRF-guarded)
    ├── llm-enhancer.ts           # Gemini / OpenAI + contextual heuristic synthesizer
    ├── patcher.ts                # Surgical patch engine + Pass 1/2 verification loop
    ├── persona-swarm.ts          # Maya, Arjun & Elena goal-directed user simulations
    ├── presets.ts                # 4 realistic benchmark web targets
    └── types.ts                  # End-to-end TypeScript contracts
```

---

## 8. Hackathon Evaluation Alignment

- **Overlooked Real-World Problem:** Shifts accessibility from ignored error logs to verified task recovery for people with disabilities.
- **UI/UX Design (25%):** Interactive Before/After drag slider, real-time color-blindness SVG filters, live Tab-order pin overlays, Screen-Reader voice tour, and a self-audited WCAG AA interface.
- **True Agency:** Multi-step plan → live web/CSS tool calls → 3-persona swarm → surgical patching → Pass 1/2 self-verification loop.

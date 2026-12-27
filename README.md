# BlindSpot

BlindSpot audits a webpage for WCAG 2.1 AA issues, applies local remediation patches, and verifies the result against three simulated accessibility needs:

- Screen-reader navigation
- Low vision and deuteranopia
- Keyboard-only navigation

The project accepts a live public URL, raw HTML, or one of four built-in demo pages.

## Features

- Fetches public HTML and up to three external stylesheets
- Checks document language, landmarks, headings, images, form labels, focus order, and contrast
- Simulates screen-reader, low-vision, and keyboard journeys
- Generates HTML, ARIA, and CSS patches
- Re-runs the audit after patching
- Provides before-and-after previews
- Exports a unified diff, CSS, JavaScript, audit report, and pull request description

## Tech Stack

- Next.js 16 with the App Router
- React 19 and TypeScript
- Tailwind CSS
- Cheerio and `domhandler`
- Lucide React
- Gemini or OpenAI APIs, with a built-in fallback

## Local Setup

Node.js 20 or newer and npm 10 or newer are required.

```bash
git clone https://github.com/prajwalbistaa/blindspot.git
cd blindspot
npm install
npm run dev
```

Open http://localhost:3000.

## Optional LLM Configuration

Copy `.env.example` to `.env.local` to enable label synthesis with Gemini or OpenAI:

```env
GEMINI_API_KEY=
OPENAI_API_KEY=
```

The application also works without API keys. A provider can also be selected and supplied in the in-app settings panel.

## Verification

```bash
npx tsc --noEmit
npm run lint
npm run build
npm run start
```

## Project Structure

```text
src/
├── app/
│   ├── api/agent/run/route.ts
│   ├── api/health/route.ts
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── BeforeAfterSandbox.tsx
│   ├── BlindSpotStudio.tsx
│   ├── ExportPanel.tsx
│   ├── IssuesPanel.tsx
│   ├── MissionTrace.tsx
│   ├── PersonaSwarmPanel.tsx
│   ├── ScoreGauge.tsx
│   └── VisionFilters.tsx
└── lib/
    ├── a11y-analyzer.ts
    ├── agent-runner.ts
    ├── color-contrast.ts
    ├── css-analyzer.ts
    ├── fetch-target.ts
    ├── llm-enhancer.ts
    ├── patcher.ts
    ├── persona-swarm.ts
    ├── presets.ts
    └── types.ts
```

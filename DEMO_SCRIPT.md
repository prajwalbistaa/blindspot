# BlindSpot — 3-Minute Demo Video Script & Unstop Submission Kit

## Unstop Submission Form Fields (Copy-Paste Ready)

1. **Project Name:**
   `BlindSpot — Autonomous Web Accessibility & Live Remediation Agent`
2. **GitHub Repository Link:**
   `https://github.com/<your-username>/blindspot` *(make sure repo is Public!)*
3. **Live Project / Deployment Link:**
   `https://<your-app>.vercel.app` *(verify in Incognito window!)*
4. **Project Demo Video Link:**
   Public/Unlisted YouTube, Loom, or Google Drive link (set to *"Anyone with the link can view"*), **strictly under 3:00**.

---

## Timed 2:45 Demo Video Script (One-Take Screen Recording)

### [0:00 – 0:25] The Overlooked Problem & Hook
- **On Screen:** Open BlindSpot live deployed URL (`NovaPay Cloud Checkout` already auto-running and streaming Mission Telemetry).
- **Say:**
  > "96% of websites fail basic accessibility — locking out blind, color-blind, and keyboard-only users from simple tasks like paying a bill or checking out. Existing tools just dump a passive checklist nobody fixes. Meet **BlindSpot**: an autonomous AI agent swarm that *experiences* any webpage as real disabled users, writes the fixes, and re-tests the page to prove the user can finish the task."

### [0:25 – 1:05] Watch the Agent Think, Call Tools & Run the Persona Swarm
- **On Screen:** Expand **Agent Mission Telemetry** briefly, then scroll to the **Scorecard** (`Before` → `After`) and switch to **Persona Swarm Journeys (3)**.
- **Say:**
  > "When we launch BlindSpot, our orchestrator streams live tool calls: it resolves the DOM and CSS cascade, computes exact WCAG 2.1 contrast ratios, and dispatches three autonomous personas: **Maya** using a screen reader, **Arjun** with Deuteranopia and 200% zoom, and **Elena** using only a keyboard. On baseline NovaPay Checkout, all three personas get blocked — placeholder-only inputs, pale gray contrast, invisible focus rings, and a clickable `<div>` checkout button that Tab skips right past."

### [1:05 – 1:55] The "Wow" Visual Demo — Interactive Before / After Sandbox
- **On Screen:** Switch to **Live Before / After Sandbox**:
  1. Toggle **Drag Compare** slider back and forth (show pale gray text sharpening cleanly while keeping brand colors).
  2. Switch **Vision Lens** to **Deuteranopia** (show red/green notice becoming clear with `[Notice]` badge & high contrast).
  3. Turn ON **Tab Order Pins** (show red `✕` on unreachable controls in Before vs numbered `1, 2, 3...` in After).
  4. Click **Screen Reader Tour** (let 2 steps highlight Before vs After live!).
- **Say:**
  > "Now watch the **Before vs. After Sandbox**. Using hue-preserving contrast math and context synthesis, BlindSpot patches the DOM, ARIA labels, landmarks, and CSS, then runs a self-verification loop. Under our live Deuteranopia filter, failing status cues become readable; our Tab-Order overlay shows the unreachable `<div>` CTA converted into a keyboard-accessible button; and Maya's Screen-Reader Tour completes checkout cleanly."

### [1:55 – 2:25] Live External Website Audit + Export PR Patch
- **On Screen:** Click **Audit Any Live URL**, click `https://news.ycombinator.com` (or paste any live site) -> click **Run Persona Swarm & Auto-Patch** -> jump to **Export & GitHub PR Patch** tab showing Unified Git Diff & Drop-in JS/CSS.
- **Say:**
  > "This also works on live external URLs — here it audits Hacker News live, fetches its CSS, and outputs a ready-to-merge Unified Git Diff, drop-in CSS, runtime JS snippet, and GitHub PR description."

### [2:25 – 2:45] Closing
- **On Screen:** Show the Before → After score jump and Persona `BLOCKED -> COMPLETED` strip.
- **Say:**
  > "BlindSpot turns accessibility from a neglected audit report into autonomous, verified software remediation. Thanks for watching!"

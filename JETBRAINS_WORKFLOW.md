# JetBrains AI-Powered Workflow Story — RiftPulse War Room

> Companion guide for **WebStorm 2026.3 + JetBrains Air + Junie** (targeting the **$1,000 Best AI-Powered Workflow Story** bonus prize).

## 1. Opening & Running in WebStorm (1-Click Setup)
1. Open `c9-lol-fearless-warroom` in **WebStorm**.
2. In the top toolbar Run Configuration dropdown, three shared configs are pre-configured automatically:
   - **`ETL Official GRID LoL Data`** — streams all 745 official `.jsonl.zst` series via Node 24 native zstd.
   - **`Run Vitest Suite`** — verifies Hard Fearless Draft lockouts, role-pinch alerts, and comp evaluation rules.
   - **`Dev Server (RiftPulse)`** — launches Vite with automatic `.cache/grid_lol_full.json` detection.

## 2. Recommended JetBrains Air + Junie Polish Tasks (Capture Screenshots & Diffs for Devpost!)
Before recording your 3-minute submission video, open **JetBrains Air** (`Ctrl + Alt + S` → Plugins → **Air** / **Junie**) and run **2–3 focused, verifiable agent tasks** while capturing screenshots of Air's diff review & test runner:

1. **Task A (Junie — Coach Rules Engine Expansion)**:
   > *"Add a unit-tested `computeMatchupComparison(teamA, teamB)` function in `src/engine/fearlessEngine.ts` that calculates head-to-head macro deltas (First Voidgrub %, First Dragon %, First Turret %, Blue/Red WR, Early Kill Topside Bias) and renders a compact Head-to-Head Coach Edge Card at the top of `MacroScoutingView.tsx`. Run `npm test` and `npm run build` until green."*
2. **Task B (Junie — Interactive Draft Series Notes & Export)**:
   > *"Add a Coach Series Plan Export button in `FearlessWarRoom.tsx` that exports the completed Bo5 Fearless draft sequence (Games 1–5 bans, picks, locked pool, and pinch alerts) as a clean Markdown table, plus a unit test in `fearlessEngine.test.ts`."*
3. **Task C (Air Diff Review + TypeScript Inspection)**:
   > Use **WebStorm Inspections** + **JetBrains Air Diff Viewer** to inspect type safety (`strict: true`), review every agent change line-by-line, run `npm run etl:verify`, and commit cleanly.

## 3. Why This Wins the $1,000 Bonus Prize
- Demonstrates **verifiable multi-agent orchestration** inside WebStorm + JetBrains Air (scaffolding, streaming ETL, domain rules, Vitest verification, and coach-requested UX polish).
- Shows **concrete before/after diffs**, green Vitest runs, and zero raw GRID data leakage enforced by `etl:verify`.

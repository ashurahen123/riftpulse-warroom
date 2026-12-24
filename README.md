# RiftPulse · Cloud9 LoL Fearless Draft & Macro Scouting War Room

> **Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 — Category 2 (League of Legends: Macro Scouting & Draft Management System)**

- **Live Zero-Setup Demo**: https://ashurahen123.github.io/riftpulse-warroom/
- **Open-Source Repository (MIT)**: https://github.com/ashurahen123/riftpulse-warroom

RiftPulse unifies **both official Category 2 coaching blueprints** into a single broadcast-grade pre-match war room powered by official **GRID 2025–2026 LoL pro telemetry** (745 series · 1,697 valid finished games across **LCS, LTA North, LTA South, LEC, and LCK**, including all 142 Cloud9 Kia games):

1. **Interactive Hard Fearless Draft War Room (Bo5 Simulator)**
   - Authentic 20-step tournament pick/ban sequence across Games 1–5 with side swapping.
   - Automatic **Hard Fearless Lockouts** stamping every prior-game pick (`G1`–`G4`) permanently out of the series.
   - **Live Coach Intelligence Engine**: Real-time Target-Ban & Role-Pinch Alerts (`CRITICAL` / `WARNING`), Synergy & Counter-Pick recommendations backed by GRID win rates, Comp Balance (AP/AD/Engage), **1-click "Demo G4 Crunch"** simulation, **Real Pro GRID Series Replay** loader, and **1-click Bo5 Draft Plan Markdown Export**.
   - **Bo5 Pool Depletion Stress Curve** comparing Cloud9 Kia vs. any opponent across Games 1–5.
2. **Automated Pre-Match Macro Scouting Dossier & Head-to-Head Edge**
   - **Head-to-Head Coach Edge Card**: Instant macro delta comparison (1st Voidgrub, 1st Dragon, 1st Turret, 1st Blood, Blue/Red WR, Topside Bias) plus automated Opponent Weakest-Pool Pinch Target detection.
   - Objective Priority & Tempo DNA: First Voidgrub, First Dragon, First Rift Herald, First Turret, First Blood, First Baron, average timings, Topside vs. Botside turret plate bias, and Scuttle control.
   - **Real GRID Spatial Heatmap (`Summoner's Rift`)**: Plots `<14:00` early-game skirmish density bins projected directly from GRID `{x, y}` coordinates (`0..15000`) with Blue/Red side toggles.
   - **5-Player Fearless Depth Matrix**: Every starter graded `S / A / B / C` by unique champions, proven pool (`≥2` pro games), and Top-3 concentration.
   - **1-Click Markdown Coach Dossier Export** (with H2H deltas) ready for Discord or Notion pre-scrim review.
3. **Global Fearless Meta Telemetry**
   - Cross-league breakdown (LCK, LEC, LCS, LTA North/South), champion presence/win-rate explorer, **Game 1–2 Staples vs. Game 3–5 Deep Fearless Specialists**, plus real GRID Synergy & Counter matchup inspector.

---

## Quick Start (Local Full GRID Corpus Mode)

### Prerequisites
- **Node.js 24+** (uses built-in native `zlib.createZstdDecompress()` — zero native binaries or Python dependencies required)
- Official GRID starter repo cloned as a **sibling directory** (never inside this repo):

```bash
# Parent hackathon folder
git clone --filter=blob:none --sparse https://github.com/cloud9esports/stl-hackathon-2026-grid-starter.git
cd stl-hackathon-2026-grid-starter
git sparse-checkout set lol meta
cd ..

# Run RiftPulse
cd c9-lol-fearless-warroom
npm install

# Stream all 745 official GRID LoL .jsonl.zst feeds (~60s) into gitignored .cache/
npm run etl:grid

# Run unit tests & verify zero raw GRID data in git
npm test
npm run etl:verify

# Launch interactive War Room (auto-detects local full 745-series cache!)
npm run dev
```

You can also point to a custom data location via `STL_DATA_DIR`:

```bash
STL_DATA_DIR=/path/to/stl-hackathon-2026-grid-starter npm run etl:grid
```

---

## Data License & Compliance
- **Zero proprietary GRID raw feeds (`.zst`, `.jsonl`, `meta/*.csv`, or derived databases) are committed to this repository.**
- Local full-corpus extraction writes to gitignored `.cache/grid_lol_full.json`.
- For instant zero-setup judge evaluation on the hosted web demo, `src/data/aggregated_warroom_snapshot.json` stores strictly **high-level aggregate statistics** (team/champion averages and 12×12 spatial count bins), per the official starter README guidelines.
- Run `npm run etl:verify` before any git push to enforce zero-data compliance.

---

## JetBrains Workflow (WebStorm + JetBrains Air + Junie)
Shared JetBrains run configurations are included under `.idea/runConfigurations/` (`Dev Server`, `Run Vitest Suite`, `ETL Official GRID LoL Data`). See [`JETBRAINS_WORKFLOW.md`](./JETBRAINS_WORKFLOW.md) for the complete AI-assisted engineering & review workflow story.

---

## License
MIT License — see [`LICENSE`](./LICENSE). League of Legends is a trademark of Riot Games, Inc.; match telemetry provided by GRID for the Cloud9 × JetBrains Hackathon 2026.

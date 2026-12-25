import React, { useEffect, useState } from 'react';
import { BarChart3, Crosshair, Database, Layers, ShieldCheck, Upload } from 'lucide-react';
import snapshotRaw from './data/aggregated_warroom_snapshot.json';
import type { WarRoomDataset } from './types/warroom';
import { FearlessWarRoom } from './components/FearlessWarRoom';
import { MacroScoutingView } from './components/MacroScoutingView';
import { FearlessMetaView } from './components/FearlessMetaView';

type TabKey = 'warroom' | 'scouting' | 'meta';

const DEFAULT_SNAPSHOT = snapshotRaw as unknown as WarRoomDataset;

export function App() {
  const [dataset, setDataset] = useState<WarRoomDataset>(DEFAULT_SNAPSHOT);
  const [tab, setTab] = useState<TabKey>('warroom');

  const defaultTeamA =
    dataset.teams.find((t) => t.id === '47351')?.id || dataset.teams[0]?.id || '';
  const defaultTeamB =
    dataset.teams.find((t) => t.id !== defaultTeamA && t.league === 'LCS')?.id ||
    dataset.teams.find((t) => t.id !== defaultTeamA)?.id ||
    '';

  const [teamAId, setTeamAId] = useState<string>(defaultTeamA);
  const [teamBId, setTeamBId] = useState<string>(defaultTeamB);
  const [scoutTeamId, setScoutTeamId] = useState<string>(defaultTeamA);

  // Automatically upgrade to full local GRID corpus only in Vite dev mode (zero 404s on static GitHub Pages)
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let alive = true;
    fetch('/api/local-grid-corpus')
      .then((res) => (res.ok ? res.json() : null))
      .then((fullData: WarRoomDataset | null) => {
        if (alive && fullData && Array.isArray(fullData.teams) && fullData.teams.length > 0) {
          setDataset(fullData);
        }
      })
      .catch(() => {
        // Static judge deployment — gracefully stays on aggregated snapshot
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleUploadLocalCache = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as WarRoomDataset;
        if (parsed && Array.isArray(parsed.teams) && Array.isArray(parsed.champions)) {
          setDataset(parsed);
        }
      } catch {
        // Ignore malformed JSON
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="warroom-bg min-h-screen text-slate-100">
      {/* Top Broadcast War Room Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060a13]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/50 bg-gradient-to-br from-sky-500/30 to-blue-900/40 shadow-[0_0_20px_rgba(0,174,255,0.28)]">
              <Layers className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold tracking-tight text-white">
                  RiftPulse <span className="text-sky-400">War Room</span>
                </h1>
                <span className="hidden sm:inline-flex items-center rounded-md border border-sky-500/35 bg-sky-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-300">
                  C9 × JETBRAINS · TRACK 2
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                League of Legends Macro Scouting &amp; Hard Fearless Draft Coach Suite
              </p>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/90 p-1">
            <button
              onClick={() => setTab('warroom')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === 'warroom'
                  ? 'bg-sky-500 text-slate-950 shadow-[0_0_16px_rgba(0,174,255,0.35)]'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              Fearless Draft War Room
            </button>
            <button
              onClick={() => setTab('scouting')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === 'scouting'
                  ? 'bg-sky-500 text-slate-950 shadow-[0_0_16px_rgba(0,174,255,0.35)]'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              Macro Scouting Dossier
            </button>
            <button
              onClick={() => setTab('meta')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === 'meta'
                  ? 'bg-sky-500 text-slate-950 shadow-[0_0_16px_rgba(0,174,255,0.35)]'
                  : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              Global Fearless Meta
            </button>
          </nav>

          {/* GRID Data Provenance Badge */}
          <div className="flex items-center gap-2">
            <div
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
                dataset.mode === 'local-full-corpus'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                  : 'border-sky-500/35 bg-sky-500/10 text-sky-200'
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span className="font-mono-num">
                {dataset.meta.totalValidGames.toLocaleString()} GRID Games · {dataset.teams.length} Teams
              </span>
            </div>

            <label
              title="Load local .cache/grid_lol_full.json generated via npm run etl:grid"
              className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-sky-400 hover:text-white cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Load Cache</span>
              <input type="file" accept="application/json" onChange={handleUploadLocalCache} className="hidden" />
            </label>
          </div>
        </div>
      </header>

      {/* Main Content Workspace (kept mounted so Bo5 Fearless Draft state persists across tab switches) */}
      <main className="mx-auto max-w-[1520px] px-4 py-5">
        <div className={tab === 'warroom' ? 'block' : 'hidden'}>
          <FearlessWarRoom
            teams={dataset.teams}
            champions={dataset.champions}
            replays={dataset.replays}
            teamAId={teamAId}
            teamBId={teamBId}
            onChangeTeams={(a, b) => {
              setTeamAId(a);
              setTeamBId(b);
            }}
          />
        </div>

        <div className={tab === 'scouting' ? 'block' : 'hidden'}>
          <MacroScoutingView
            teams={dataset.teams}
            selectedTeamId={scoutTeamId}
            defaultOpponentId={teamBId}
            onSelectTeam={setScoutTeamId}
            onLaunchWarRoom={(a, b) => {
              setTeamAId(a);
              setTeamBId(b);
              setTab('warroom');
            }}
          />
        </div>

        <div className={tab === 'meta' ? 'block' : 'hidden'}>
          <FearlessMetaView leagues={dataset.leagues} champions={dataset.champions} />
        </div>
      </main>

      {/* Footer Compliance Bar */}
      <footer className="mt-8 border-t border-slate-800/70 bg-slate-950/60 py-4 text-center text-[11px] text-slate-500">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-2 px-4">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              Built for Cloud9 × JetBrains Sky&apos;s The Limit Hackathon 2026 (Category 2) · Zero raw GRID feeds committed
            </span>
          </div>
          <div>
            Data powered by official GRID 2025–2026 LCK / LEC / LCS / LTA telemetry · Not endorsed by Riot Games
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;

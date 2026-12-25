import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Download,
  FastForward,
  History,
  Lock,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Undo2,
  Zap,
} from 'lucide-react';
import type {
  ChampionMeta,
  GameDraftState,
  Role,
  SeriesReplay,
  TeamProfile,
} from '../types/warroom';
import {
  applyDraftAction,
  computeDraftRecommendations,
  computeDraftWinProbability,
  computeRolePinchAlerts,
  computeSeriesDepletionCurve,
  createBo5Series,
  createEmptyGameDraft,
  DRAFT_SEQUENCE,
  evaluateCompBalance,
  generateSeriesDraftMarkdown,
  getFearlessLockedMap,
  getUnavailableInCurrentGame,
  ROLES,
  undoDraftAction,
} from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';

interface FearlessWarRoomProps {
  teams: TeamProfile[];
  champions: ChampionMeta[];
  replays: SeriesReplay[];
  teamAId: string;
  teamBId: string;
  onChangeTeams: (a: string, b: string) => void;
}

export const FearlessWarRoom: React.FC<FearlessWarRoomProps> = ({
  teams,
  champions,
  replays,
  teamAId,
  teamBId,
  onChangeTeams,
}) => {
  const [series, setSeries] = useState<GameDraftState[]>(() => createBo5Series(teamAId, teamBId));
  const [gameIdx, setGameIdx] = useState<number>(0);
  const [roleFilter, setRoleFilter] = useState<'ALL' | Role>('ALL');
  const [query, setQuery] = useState('');
  const [activeReplayLabel, setActiveReplayLabel] = useState<string>('');

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams]);
  const champMap = useMemo(() => new Map(champions.map((c) => [c.name, c])), [champions]);
  const prevMatchupRef = useRef(`${teamAId}::${teamBId}`);

  // Always resync series cleanly whenever parent changes matchup (including after Demo G4 Crunch)
  useEffect(() => {
    const key = `${teamAId}::${teamBId}`;
    if (prevMatchupRef.current !== key) {
      prevMatchupRef.current = key;
      const g1 = series[0];
      const alreadyMatches =
        g1 &&
        ((g1.blueTeamId === teamAId && g1.redTeamId === teamBId) ||
          (g1.blueTeamId === teamBId && g1.redTeamId === teamAId));
      if (!alreadyMatches) {
        setSeries(createBo5Series(teamAId, teamBId));
        setGameIdx(0);
        setActiveReplayLabel('');
      }
    }
  }, [teamAId, teamBId, series]);

  // Keep series synced if team selection changed
  const handleSelectTeamA = (newA: string) => {
    const nextB = newA === teamBId ? teams.find((t) => t.id !== newA)?.id || teamBId : teamBId;
    onChangeTeams(newA, nextB);
    setSeries(createBo5Series(newA, nextB));
    setGameIdx(0);
    setActiveReplayLabel('');
  };

  const handleSelectTeamB = (newB: string) => {
    const nextA = newB === teamAId ? teams.find((t) => t.id !== newB)?.id || teamAId : teamAId;
    onChangeTeams(nextA, newB);
    setSeries(createBo5Series(nextA, newB));
    setGameIdx(0);
    setActiveReplayLabel('');
  };

  const currentGame = series[gameIdx] || series[0];
  const blueTeam = teamMap.get(currentGame.blueTeamId) || teams[0];
  const redTeam = teamMap.get(currentGame.redTeamId) || teams[1] || teams[0];
  const currentStep = DRAFT_SEQUENCE[currentGame.stepIndex] || null;

  const lockedMap = useMemo(() => getFearlessLockedMap(series, gameIdx), [series, gameIdx]);
  const unavailableSet = useMemo(() => getUnavailableInCurrentGame(series, gameIdx), [series, gameIdx]);

  const recommendations = useMemo(
    () => computeDraftRecommendations(blueTeam, redTeam, series, gameIdx, champions),
    [blueTeam, redTeam, series, gameIdx, champions]
  );

  const pinchAlerts = useMemo(
    () => computeRolePinchAlerts(blueTeam, redTeam, series, gameIdx, champMap),
    [blueTeam, redTeam, series, gameIdx, champMap]
  );

  const blueEval = useMemo(
    () => evaluateCompBalance(currentGame.bluePicks, blueTeam, champMap),
    [currentGame.bluePicks, blueTeam, champMap]
  );
  const redEval = useMemo(
    () => evaluateCompBalance(currentGame.redPicks, redTeam, champMap),
    [currentGame.redPicks, redTeam, champMap]
  );

  const winProb = useMemo(
    () => computeDraftWinProbability(blueTeam, redTeam, series, gameIdx, champMap),
    [blueTeam, redTeam, series, gameIdx, champMap]
  );

  const depletionA = useMemo(() => computeSeriesDepletionCurve(blueTeam), [blueTeam]);
  const depletionB = useMemo(() => computeSeriesDepletionCurve(redTeam), [redTeam]);

  const filteredChampions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return champions.filter((c) => {
      if (roleFilter !== 'ALL' && c.role !== roleFilter) return false;
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [champions, roleFilter, query]);

  const handlePickOrBan = (champName: string) => {
    setSeries((prev) => applyDraftAction(prev, gameIdx, champName));
  };

  const handleUndo = () => {
    setSeries((prev) => undoDraftAction(prev, gameIdx));
  };

  const handleResetGame = () => {
    setSeries((prev) =>
      prev.map((g, idx) =>
        idx === gameIdx ? createEmptyGameDraft(g.gameNumber, g.blueTeamId, g.redTeamId) : g
      )
    );
  };

  const handleSwapSides = () => {
    setSeries((prev) =>
      prev.map((g, idx) =>
        idx === gameIdx
          ? createEmptyGameDraft(g.gameNumber, g.redTeamId, g.blueTeamId)
          : g
      )
    );
  };

  const handleExportSeriesPlan = () => {
    const md = generateSeriesDraftMarkdown(series, teamMap, pinchAlerts);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `riftpulse-bo5-plan-${blueTeam.name.toLowerCase().replace(/\s+/g, '-')}-vs-${redTeam.name.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAutoStep = () => {
    if (!currentStep) return;
    if (recommendations[0]) {
      handlePickOrBan(recommendations[0].champ);
      return;
    }
    const fallback = champions.find((c) => !unavailableSet.has(c.name));
    if (fallback) handlePickOrBan(fallback.name);
  };

  const handleSimToGame4 = () => {
    // Auto-simulate Games 1, 2, 3 using coach recommendations so judges immediately experience G4 Fearless Crunch!
    let nextSeries = createBo5Series(teamAId, teamBId);
    for (let gi = 0; gi < 3; gi++) {
      const bT = teamMap.get(nextSeries[gi].blueTeamId) || teams[0];
      const rT = teamMap.get(nextSeries[gi].redTeamId) || teams[1] || teams[0];
      for (let step = 0; step < 20; step++) {
        const recs = computeDraftRecommendations(bT, rT, nextSeries, gi, champions);
        const unavail = getUnavailableInCurrentGame(nextSeries, gi);
        const chosen = recs[0]?.champ || champions.find((c) => !unavail.has(c.name))?.name;
        if (!chosen) break;
        nextSeries = applyDraftAction(nextSeries, gi, chosen);
      }
    }
    setSeries(nextSeries);
    setGameIdx(3);
    setActiveReplayLabel('Simulated G1–G3 → Live G4 Fearless Crunch (30 Champs Locked)');
  };

  const handleLoadReplay = (replayId: string) => {
    const rep = replays.find((r) => r.seriesId === replayId);
    if (!rep || rep.games.length === 0) return;

    const t1 = rep.teams[0]?.id || teamAId;
    const t2 = rep.teams[1]?.id || teamBId;
    // Sync team selectors if both exist in our team profiles
    if (teamMap.has(t1) && teamMap.has(t2)) {
      onChangeTeams(t1, t2);
    }

    const loadedSeries: GameDraftState[] = [1, 2, 3, 4, 5].map((gn) => {
      const rg = rep.games.find((x) => x.gameNumber === gn);
      if (!rg) {
        const bId = gn % 2 === 1 ? t1 : t2;
        const rId = gn % 2 === 1 ? t2 : t1;
        return createEmptyGameDraft(gn, bId, rId);
      }
      const pad5 = (arr: string[]) => [
        arr[0] || null,
        arr[1] || null,
        arr[2] || null,
        arr[3] || null,
        arr[4] || null,
      ];
      return {
        gameNumber: gn,
        blueTeamId: rg.blueTeamId,
        redTeamId: rg.redTeamId,
        blueBans: pad5(rg.blueBans),
        redBans: pad5(rg.redBans),
        bluePicks: pad5(rg.bluePicks),
        redPicks: pad5(rg.redPicks),
        stepIndex: 20,
        winnerId: rg.winnerId,
      };
    });

    setSeries(loadedSeries);
    setGameIdx(Math.min(rep.games.length - 1, 3));
    setActiveReplayLabel(`${rep.event} · ${rep.teams.map((t) => t.name).join(' vs ')} (${rep.date})`);
  };

  const lockedList = useMemo(
    () => Array.from(lockedMap.values()).sort((a, b) => a.gameNumber - b.gameNumber),
    [lockedMap]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Top Series Control Bar */}
      <div className="tactical-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        {/* Team Selectors */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-sky-500/35 bg-sky-950/35 px-3 py-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">Team A</span>
            <select
              value={teamAId}
              onChange={(e) => handleSelectTeamA(e.target.value)}
              className="bg-transparent text-sm font-semibold text-white outline-none cursor-pointer"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                  {t.name} ({t.league})
                </option>
              ))}
            </select>
          </div>

          <span className="font-display text-xs font-bold text-slate-500">VS</span>

          <div className="flex items-center gap-2 rounded-xl border border-rose-500/35 bg-rose-950/35 px-3 py-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-300">Team B</span>
            <select
              value={teamBId}
              onChange={(e) => handleSelectTeamB(e.target.value)}
              className="bg-transparent text-sm font-semibold text-white outline-none cursor-pointer"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                  {t.name} ({t.league})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bo5 Game Switcher */}
        <div className="flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-950/80 p-1">
          {series.map((gm, idx) => {
            const lockedBefore = getFearlessLockedMap(series, idx).size;
            const isComplete = gm.stepIndex >= 20;
            return (
              <button
                key={gm.gameNumber}
                onClick={() => setGameIdx(idx)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  idx === gameIdx
                    ? 'bg-sky-500 text-slate-950 shadow-[0_0_14px_rgba(0,174,255,0.4)]'
                    : isComplete
                      ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <span>G{gm.gameNumber}</span>
                {lockedBefore > 0 && (
                  <span
                    className={`rounded px-1 text-[10px] font-mono-num ${
                      idx === gameIdx ? 'bg-slate-950/25 text-slate-950' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {lockedBefore}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Coach Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSimToGame4}
            title="Auto-draft Games 1–3 using GRID coach logic to jump straight into Game 4 Fearless crunch"
            className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25 cursor-pointer"
          >
            <FastForward className="h-3.5 w-3.5" />
            Demo G4 Crunch
          </button>

          {replays.length > 0 && (
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-2.5 py-1.5 text-xs">
              <History className="h-3.5 w-3.5 text-sky-400" />
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) handleLoadReplay(e.target.value);
                  e.target.value = '';
                }}
                className="max-w-[175px] bg-transparent text-xs text-slate-200 outline-none cursor-pointer"
              >
                <option value="" className="bg-slate-900">
                  Load Real GRID Series...
                </option>
                {replays.map((r) => (
                  <option key={r.seriesId} value={r.seriesId} className="bg-slate-900">
                    [{r.league}] {r.teams.map((t) => t.name).join(' vs ')} ({r.games.length}G)
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            onClick={handleSwapSides}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
            title="Swap Blue / Red side for this game"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Swap
          </button>

          <button
            onClick={handleUndo}
            disabled={currentGame.stepIndex === 0}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white disabled:opacity-35 cursor-pointer"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={handleResetGame}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            title="Reset current game draft"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={handleExportSeriesPlan}
            className="flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            title="Export Games 1–5 Fearless Draft sequence & pinch alerts as Markdown"
          >
            <Download className="h-3.5 w-3.5" />
            Plan .md
          </button>
        </div>
      </div>

      {activeReplayLabel && (
        <div className="flex items-center justify-between rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2 text-xs text-sky-200">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-sky-400" />
            <span>{activeReplayLabel}</span>
          </div>
          <span className="font-mono-num text-[11px] text-amber-300">
            {lockedMap.size} Champions Permanently Locked by Fearless Rules
          </span>
        </div>
      )}

      {/* Live Transparent Draft Win-Probability Gauge */}
      <div className="tactical-card rounded-2xl px-4 py-3 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-sky-400" />
            <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-200">
              Live GRID Draft Win-Probability
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {winProb.factors.map((f) => (
              <span
                key={f.label}
                className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-semibold ${
                  f.side === 'blue'
                    ? 'border-sky-500/35 bg-sky-500/10 text-sky-300'
                    : f.side === 'red'
                      ? 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                }`}
              >
                {f.label} {f.delta >= 0 ? `+${f.delta}%` : `${f.delta}%`}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="min-w-[120px] text-left">
            <span className="font-display text-xs font-bold text-sky-300">{blueTeam.name}</span>
            <span className="ml-2 font-mono-num text-sm font-bold text-white">{winProb.blueWinProb}%</span>
          </div>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-rose-500/80 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${winProb.blueWinProb}%` }}
            />
            <div className="absolute bottom-0 left-1/2 top-0 w-[2px] bg-white/70" />
          </div>
          <div className="min-w-[120px] text-right">
            <span className="mr-2 font-mono-num text-sm font-bold text-white">{winProb.redWinProb}%</span>
            <span className="font-display text-xs font-bold text-rose-300">{redTeam.name}</span>
          </div>
        </div>
      </div>

      {/* Main 3-Column Broadcast Draft Arena */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* LEFT: BLUE SIDE */}
        <div className="tactical-card-cyan rounded-2xl p-4 xl:col-span-3 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-sky-500/20 pb-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
                Blue Side · First Pick
              </div>
              <div className="font-display text-lg font-bold text-white">{blueTeam.name}</div>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-sm font-bold text-sky-300">{blueTeam.blueWinRate}%</div>
              <div className="text-[10px] text-slate-400">Blue WR</div>
            </div>
          </div>

          {/* Blue Bans */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Blue Bans
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {currentGame.blueBans.map((b, i) => {
                const isActive =
                  currentStep?.side === 'blue' &&
                  currentStep?.type === 'ban' &&
                  currentStep?.slotIndex === i;
                return (
                  <div
                    key={i}
                    className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                      isActive
                        ? 'border-sky-400 bg-sky-500/20 ring-2 ring-sky-400/50 animate-pulse'
                        : 'border-slate-700/80 bg-slate-950/70'
                    }`}
                  >
                    {b ? (
                      <ChampionAvatar name={b} size="sm" banned className="w-full h-full border-0" />
                    ) : (
                      <span className="font-mono-num text-[10px] text-slate-600">B{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Blue Picks */}
          <div className="flex flex-col gap-2">
            {currentGame.bluePicks.map((p, i) => {
              const isActive =
                currentStep?.side === 'blue' &&
                currentStep?.type === 'pick' &&
                currentStep?.slotIndex === i;
              const meta = p ? champMap.get(p) : null;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 transition ${
                    isActive
                      ? 'border-sky-400 bg-sky-500/20 shadow-[0_0_16px_rgba(0,174,255,0.28)]'
                      : p
                        ? 'border-sky-500/25 bg-slate-900/85'
                        : 'border-slate-800 bg-slate-950/50'
                  }`}
                >
                  {p ? (
                    <ChampionAvatar name={p} size="md" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-slate-700 font-mono-num text-xs font-bold text-slate-500">
                      B{i + 1}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-sm font-semibold text-white">
                      {p || (isActive ? 'Selecting Blue Pick...' : `Blue Pick ${i + 1}`)}
                    </div>
                    {meta ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-sky-300">
                          {meta.role}
                        </span>
                        <span>{meta.damage}</span>
                        <span>·</span>
                        <span className="font-mono-num text-emerald-300">{meta.blueWr || meta.winRate}% WR</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        {i === 0 ? 'Blind / Priority Power' : i < 3 ? 'Phase 1 Core' : 'Phase 2 Counter / Flex'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Blue Comp Balance */}
          <div className="mt-auto rounded-xl border border-slate-800 bg-slate-950/75 p-2.5 text-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">Comp Balance</span>
              <span
                className={`font-mono-num text-xs font-bold ${
                  blueEval.projectedEdge >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {blueEval.projectedEdge >= 0 ? '+' : ''}
                {blueEval.projectedEdge}% Edge
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                {blueEval.damageProfile} ({blueEval.apCount}AP / {blueEval.adCount}AD)
              </span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-sky-300">{blueEval.engageStatus}</span>
            </div>
          </div>
        </div>

        {/* CENTER: LIVE COACH ENGINE + CHAMPION PICKER */}
        <div className="tactical-card rounded-2xl p-4 xl:col-span-6 flex flex-col gap-3.5">
          {/* Active Turn Status Banner */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 ${
              !currentStep
                ? 'border-emerald-500/40 bg-emerald-500/15'
                : currentStep.side === 'blue'
                  ? 'border-sky-500/45 bg-sky-500/15'
                  : 'border-rose-500/45 bg-rose-500/15'
            }`}
          >
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-300">
                Game {currentGame.gameNumber} of 5 · Hard Fearless Rules Active
              </div>
              <div className="font-display text-base font-bold text-white">
                {currentStep ? (
                  <>
                    Phase {currentStep.phase} {currentStep.type === 'ban' ? 'BAN' : 'PICK'} ·{' '}
                    <span className={currentStep.side === 'blue' ? 'text-sky-300' : 'text-rose-300'}>
                      {currentStep.side === 'blue' ? blueTeam.name : redTeam.name} ({currentStep.label})
                    </span>
                  </>
                ) : (
                  <span className="text-emerald-300">
                    Game {currentGame.gameNumber} Draft Complete — Advance to Game {Math.min(5, currentGame.gameNumber + 1)} to lock these 10 picks!
                  </span>
                )}
              </div>
            </div>

            {currentStep ? (
              <button
                onClick={handleAutoStep}
                className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 text-amber-300" />
                Auto-Coach Step
              </button>
            ) : (
              gameIdx < 4 && (
                <button
                  onClick={() => setGameIdx(gameIdx + 1)}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 transition cursor-pointer"
                >
                  Next Game (G{gameIdx + 2}) →
                </button>
              )
            )}
          </div>

          {/* LIVE COACH RECOMMENDATIONS */}
          {currentStep && recommendations.length > 0 && (
            <div className="rounded-xl border border-amber-500/25 bg-slate-950/65 p-3">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    Live GRID Coach {currentStep.type === 'ban' ? 'Target Bans' : 'Pick Recommendations'} (Click to Lock)
                  </span>
                </div>
                <span className="font-mono-num text-[10px] text-slate-400">
                  {lockedMap.size} Fearless Locked
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {recommendations.slice(0, 6).map((rec) => (
                  <button
                    key={rec.champ}
                    onClick={() => handlePickOrBan(rec.champ)}
                    className="group flex items-start gap-2.5 rounded-xl border border-slate-700/80 bg-slate-900/90 p-2.5 text-left transition hover:border-sky-400/70 hover:bg-slate-800/90 cursor-pointer"
                  >
                    <ChampionAvatar name={rec.champ} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-xs font-bold text-white group-hover:text-sky-300">
                          {rec.champ}
                        </span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            rec.badge === 'PINCH BAN'
                              ? 'bg-rose-500/25 text-rose-300'
                              : rec.badge === 'COUNTER PICK'
                                ? 'bg-amber-500/25 text-amber-300'
                                : rec.badge === 'SYNERGY'
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : 'bg-sky-500/20 text-sky-300'
                          }`}
                        >
                          {rec.badge}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-200">
                        {rec.reasons[0]}
                      </div>
                      {rec.reasons[1] && (
                        <div className="mt-0.5 text-[10px] leading-snug text-sky-300/90">
                          {rec.reasons[1]}
                        </div>
                      )}
                      <div className="mt-1 font-mono-num text-[10px] text-slate-400">
                        {rec.role} · {rec.presencePct}% P+B · {rec.globalWr}% WR
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search & Role Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
              {(['ALL', ...ROLES] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRoleFilter(r)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    roleFilter === r
                      ? 'bg-sky-500/25 text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[160px] max-w-[230px]">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search champion..."
                className="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {/* Champion Selection Grid */}
          <div className="grid max-h-[340px] grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-7">
            {filteredChampions.map((ch) => {
              const lockInfo = lockedMap.get(ch.name);
              const isUsedNow = !lockInfo && unavailableSet.has(ch.name);
              const disabled = !currentStep || !!lockInfo || isUsedNow;

              return (
                <button
                  key={ch.name}
                  disabled={disabled}
                  onClick={() => handlePickOrBan(ch.name)}
                  title={
                    lockInfo
                      ? `${ch.name} — LOCKED (Picked in Game ${lockInfo.gameNumber})`
                      : `${ch.name} (${ch.role}) · ${ch.presencePct}% Presence · ${ch.winRate}% WR`
                  }
                  className={`group flex flex-col items-center rounded-xl border p-1.5 transition ${
                    disabled
                      ? 'border-slate-800/60 bg-slate-950/40 opacity-55 cursor-not-allowed'
                      : 'border-slate-800 bg-slate-900/80 hover:border-sky-400 hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  <ChampionAvatar
                    name={ch.name}
                    size="md"
                    lockedGame={lockInfo?.gameNumber}
                    banned={isUsedNow}
                  />
                  <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-slate-200">
                    {ch.name}
                  </span>
                  <span className="font-mono-num text-[9px] text-slate-500">{ch.presencePct}%</span>
                </button>
              );
            })}
          </div>

          {/* Fearless Locked Tray */}
          {lockedList.length > 0 && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                <Lock className="h-3.5 w-3.5" />
                <span>Fearless Vault ({lockedList.length} Permanently Eliminated Prior Picks)</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {lockedList.map((lk) => (
                  <div
                    key={lk.champ}
                    className="flex items-center gap-1 rounded-md border border-amber-500/25 bg-slate-950/80 px-1.5 py-0.5 text-[10px] text-slate-300"
                  >
                    <span className="font-mono-num font-bold text-amber-400">G{lk.gameNumber}</span>
                    <span>{lk.champ}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: RED SIDE */}
        <div className="tactical-card-rose rounded-2xl p-4 xl:col-span-3 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-rose-500/20 pb-2.5">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-rose-400">
                Red Side · Counter Pick
              </div>
              <div className="font-display text-lg font-bold text-white">{redTeam.name}</div>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-sm font-bold text-rose-300">{redTeam.redWinRate}%</div>
              <div className="text-[10px] text-slate-400">Red WR</div>
            </div>
          </div>

          {/* Red Bans */}
          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Red Bans
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {currentGame.redBans.map((b, i) => {
                const isActive =
                  currentStep?.side === 'red' &&
                  currentStep?.type === 'ban' &&
                  currentStep?.slotIndex === i;
                return (
                  <div
                    key={i}
                    className={`flex aspect-square items-center justify-center rounded-lg border transition ${
                      isActive
                        ? 'border-rose-400 bg-rose-500/20 ring-2 ring-rose-400/50 animate-pulse'
                        : 'border-slate-700/80 bg-slate-950/70'
                    }`}
                  >
                    {b ? (
                      <ChampionAvatar name={b} size="sm" banned className="w-full h-full border-0" />
                    ) : (
                      <span className="font-mono-num text-[10px] text-slate-600">R{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Red Picks */}
          <div className="flex flex-col gap-2">
            {currentGame.redPicks.map((p, i) => {
              const isActive =
                currentStep?.side === 'red' &&
                currentStep?.type === 'pick' &&
                currentStep?.slotIndex === i;
              const meta = p ? champMap.get(p) : null;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-2.5 rounded-xl border p-2 transition ${
                    isActive
                      ? 'border-rose-400 bg-rose-500/20 shadow-[0_0_16px_rgba(244,63,94,0.28)]'
                      : p
                        ? 'border-rose-500/25 bg-slate-900/85'
                        : 'border-slate-800 bg-slate-950/50'
                  }`}
                >
                  {p ? (
                    <ChampionAvatar name={p} size="md" />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-slate-700 font-mono-num text-xs font-bold text-slate-500">
                      R{i + 1}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-sm font-semibold text-white">
                      {p || (isActive ? 'Selecting Red Pick...' : `Red Pick ${i + 1}`)}
                    </div>
                    {meta ? (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                        <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-rose-300">
                          {meta.role}
                        </span>
                        <span>{meta.damage}</span>
                        <span>·</span>
                        <span className="font-mono-num text-emerald-300">{meta.redWr || meta.winRate}% WR</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500">
                        {i < 2 ? 'R1/R2 Power Pair' : i === 4 ? 'R5 Last-Pick Counter' : 'Flex / Adaptation'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Red Comp Balance */}
          <div className="mt-auto rounded-xl border border-slate-800 bg-slate-950/75 p-2.5 text-xs">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">Comp Balance</span>
              <span
                className={`font-mono-num text-xs font-bold ${
                  redEval.projectedEdge >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {redEval.projectedEdge >= 0 ? '+' : ''}
                {redEval.projectedEdge}% Edge
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                {redEval.damageProfile} ({redEval.apCount}AP / {redEval.adCount}AD)
              </span>
              <span className="rounded bg-slate-800 px-2 py-0.5 text-rose-300">{redEval.engageStatus}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Intelligence Row: Role Pinch Radar + Series Pool Depletion Stress Curve */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Role Pinch Vulnerability Alerts */}
        <div className="tactical-card rounded-2xl p-4 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white">
                Fearless Role Pinch Radar (Game {currentGame.gameNumber})
              </h3>
            </div>
            <span className="text-xs text-slate-400">
              Flags rosters with ≤2 Tier-1 signature picks open
            </span>
          </div>

          {pinchAlerts.length === 0 ? (
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-xs text-emerald-200">
              Both teams still hold ≥3 proven comfort picks in all open roles. Advance to Games 3–5 or click{' '}
              <strong className="text-amber-300">Demo G4 Crunch</strong> to stress-test Fearless pool depletion!
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {pinchAlerts.slice(0, 6).map((al, i) => (
                <div
                  key={i}
                  className={`rounded-xl border p-2.5 text-xs ${
                    al.severity === 'CRITICAL'
                      ? 'border-rose-500/45 bg-rose-950/35'
                      : 'border-amber-500/35 bg-amber-950/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-white">
                      <AlertTriangle
                        className={`h-3.5 w-3.5 ${
                          al.severity === 'CRITICAL' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                      <span>
                        {al.teamName} · {al.playerName} ({al.role})
                      </span>
                    </div>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono-num text-[9px] font-bold ${
                        al.severity === 'CRITICAL'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {al.severity}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">{al.note}</p>
                  <div className="mt-1 font-mono-num text-[10px] text-slate-400">
                    Locked prior: {al.lockedCount} · Banned now: {al.bannedCount}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Bo5 Fearless Pool Depletion Stress Curve */}
        <div className="tactical-card rounded-2xl p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white">
              Bo5 Pool Depletion Stress Curve
            </h3>
            <span className="text-[11px] text-slate-400">Proven Picks Left (G1 → G5)</span>
          </div>

          <div className="flex flex-col gap-2.5">
            {depletionA.map((ptA, idx) => {
              const ptB = depletionB[idx];
              const maxPool = Math.max(25, depletionA[0]?.remainingProven || 25, depletionB[0]?.remainingProven || 25);
              const pctA = Math.min(100, Math.round((ptA.remainingProven / maxPool) * 100));
              const pctB = Math.min(100, Math.round(((ptB?.remainingProven || 0) / maxPool) * 100));
              const isCurrent = idx === gameIdx;

              return (
                <div
                  key={ptA.game}
                  className={`rounded-lg px-2 py-1 ${isCurrent ? 'bg-sky-500/10 ring-1 ring-sky-500/35' : ''}`}
                >
                  <div className="mb-1 flex items-center justify-between text-[11px]">
                    <span className="font-mono-num font-bold text-slate-200">{ptA.game}</span>
                    <div className="flex items-center gap-3 font-mono-num text-[10px]">
                      <span className="text-sky-300">
                        {blueTeam.name.split(' ')[0]}: {ptA.remainingProven}
                      </span>
                      <span className="text-rose-300">
                        {redTeam.name.split(' ')[0]}: {ptB?.remainingProven ?? 0}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pctA}%` }} />
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-rose-400 transition-all" style={{ width: `${pctB}%` }} />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

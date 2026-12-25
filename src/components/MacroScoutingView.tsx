import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, Download, Scale, Shield, Swords, Target, Timer, Trophy } from 'lucide-react';
import type { TeamProfile } from '../types/warroom';
import { computeMatchupComparison, generateScoutingMarkdown } from '../engine/fearlessEngine';
import { formatClock } from '../utils/ddragon';
import { ChampionAvatar } from './ChampionAvatar';
import { SummonersRiftMap } from './SummonersRiftMap';

interface MacroScoutingViewProps {
  teams: TeamProfile[];
  selectedTeamId: string;
  defaultOpponentId?: string;
  onSelectTeam: (id: string) => void;
  onLaunchWarRoom?: (teamAId: string, teamBId: string) => void;
}

export const MacroScoutingView: React.FC<MacroScoutingViewProps> = ({
  teams,
  selectedTeamId,
  defaultOpponentId,
  onSelectTeam,
  onLaunchWarRoom,
}) => {
  const [leagueFilter, setLeagueFilter] = useState<string>('ALL');
  const [opponentId, setOpponentId] = useState<string>(defaultOpponentId || '');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (defaultOpponentId) setOpponentId(defaultOpponentId);
  }, [defaultOpponentId]);

  const leagues = useMemo(() => {
    const set = new Set<string>();
    teams.forEach((t) => set.add(t.league));
    return ['ALL', ...Array.from(set)];
  }, [teams]);

  const filteredTeams = useMemo(
    () => (leagueFilter === 'ALL' ? teams : teams.filter((t) => t.league === leagueFilter)),
    [teams, leagueFilter]
  );

  const team = useMemo(
    () => teams.find((t) => t.id === selectedTeamId) || filteredTeams[0] || teams[0],
    [teams, selectedTeamId, filteredTeams]
  );

  const opponent = useMemo(
    () =>
      teams.find((t) => t.id === opponentId && t.id !== team.id) ||
      teams.find((t) => t.id !== team.id && t.league === team.league) ||
      teams.find((t) => t.id !== team.id),
    [teams, opponentId, team]
  );

  const matchup = useMemo(
    () => (opponent ? computeMatchupComparison(team, opponent) : null),
    [team, opponent]
  );

  const handleCopyBrief = async () => {
    const md = generateScoutingMarkdown(team, opponent);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback download
      handleDownloadBrief();
    }
  };

  const handleDownloadBrief = () => {
    const md = generateScoutingMarkdown(team, opponent);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scouting-dossier-${team.name.toLowerCase().replace(/\s+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const objectiveBars = [
    {
      label: 'First Voidgrub',
      pct: team.macro.firstGrubPct,
      sub: `Avg ${team.macro.avgGrubs}/g · ${formatClock(team.macro.avgFgSec)}`,
      color: 'bg-purple-400',
    },
    {
      label: 'First Dragon',
      pct: team.macro.firstDragonPct,
      sub: `Avg ${team.macro.avgDragons}/g · ${formatClock(team.macro.avgFdSec)}`,
      color: 'bg-amber-400',
    },
    {
      label: 'First Rift Herald',
      pct: team.macro.firstHeraldPct,
      sub: 'Mid-game tower siege trigger',
      color: 'bg-fuchsia-400',
    },
    {
      label: 'First Turret',
      pct: team.macro.firstTowerPct,
      sub: `Avg ${team.macro.avgTowers}/g · ${formatClock(team.macro.avgFtSec)}`,
      color: 'bg-sky-400',
    },
    {
      label: 'First Blood',
      pct: team.macro.firstBloodPct,
      sub: `Avg timing ${formatClock(team.macro.avgFbSec)}`,
      color: 'bg-rose-400',
    },
    {
      label: 'First Baron',
      pct: team.macro.firstBaronPct,
      sub: `Avg ${team.macro.avgBarons} Barons/g`,
      color: 'bg-emerald-400',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Selector & Export Strip */}
      <div className="tactical-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
            {leagues.map((lg) => (
              <button
                key={lg}
                onClick={() => setLeagueFilter(lg)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                  leagueFilter === lg ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {lg}
              </button>
            ))}
          </div>

          <select
            value={team.id}
            onChange={(e) => onSelectTeam(e.target.value)}
            className="rounded-xl border border-sky-500/40 bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white outline-none cursor-pointer"
          >
            {filteredTeams.map((t) => (
              <option key={t.id} value={t.id} className="bg-slate-900">
                {t.name} ({t.league} · {t.games}G · {t.winRate}% WR)
              </option>
            ))}
          </select>

          {opponent && (
            <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-950/25 px-2.5 py-1.5">
              <span className="text-[11px] font-bold uppercase text-rose-300">VS</span>
              <select
                value={opponent.id}
                onChange={(e) => setOpponentId(e.target.value)}
                aria-label="Compare against opponent"
                className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
              >
                {teams
                  .filter((t) => t.id !== team.id)
                  .map((t) => (
                    <option key={t.id} value={t.id} className="bg-slate-900">
                      {t.name} ({t.league})
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyBrief}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied Coach Brief!' : 'Copy Coach Dossier'}
          </button>
          <button
            onClick={handleDownloadBrief}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
        </div>
      </div>

      {/* Team Hero Summary */}
      <div className="tactical-card-cyan rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-sky-500/20 px-2 py-0.5 font-mono-num text-[11px] font-bold text-sky-300">
              {team.league}
            </span>
            <span className="text-xs text-slate-400">
              {team.seriesCount} Series · {team.games} Valid Games · Latest {team.latestDate}
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-white">{team.name}</h2>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {team.archetypes.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-xs font-medium text-sky-200"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5">
            <div className="flex items-center gap-1 text-[10px] uppercase text-slate-400">
              <Trophy className="h-3 w-3 text-amber-400" /> Overall WR
            </div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-white">{team.winRate}%</div>
            <div className="font-mono-num text-[10px] text-slate-400">
              {team.wins}W – {team.games - team.wins}L
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5">
            <div className="flex items-center gap-1 text-[10px] uppercase text-slate-400">
              <Shield className="h-3 w-3 text-sky-400" /> Blue / Red
            </div>
            <div className="mt-0.5 font-mono-num text-lg font-bold">
              <span className="text-sky-300">{team.blueWinRate}%</span>
              <span className="text-slate-600 mx-1">/</span>
              <span className="text-rose-300">{team.redWinRate}%</span>
            </div>
            <div className="font-mono-num text-[10px] text-slate-400">
              {team.blueGames}B · {team.redGames}R
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5">
            <div className="flex items-center gap-1 text-[10px] uppercase text-slate-400">
              <Timer className="h-3 w-3 text-emerald-400" /> Avg Pace
            </div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-white">{team.avgDurationMin}m</div>
            <div className="font-mono-num text-[10px] text-slate-400">GPM {team.gpm}</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3.5 py-2.5">
            <div className="flex items-center gap-1 text-[10px] uppercase text-slate-400">
              <Swords className="h-3 w-3 text-rose-400" /> Combat Tempo
            </div>
            <div className="mt-0.5 font-mono-num text-xl font-bold text-white">{team.killsPerGame}</div>
            <div className="font-mono-num text-[10px] text-slate-400">
              K / {team.deathsPerGame} D · DPM {team.dpm}
            </div>
          </div>
        </div>
      </div>

      {/* Head-to-Head Coach Edge Card */}
      {matchup && opponent && (
        <div className="tactical-card rounded-2xl border border-sky-500/25 p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-sky-400" />
              <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white">
                Head-to-Head Coach Edge: <span className="text-sky-300">{matchup.teamAName}</span> vs{' '}
                <span className="text-rose-300">{matchup.teamBName}</span>
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                Pinch Target: {matchup.pinchTargetRole} · {matchup.pinchTargetName} (Grade {matchup.pinchTargetGrade} ·{' '}
                {matchup.pinchTargetProven} proven)
              </span>
              {onLaunchWarRoom && (
                <button
                  onClick={() => onLaunchWarRoom(team.id, opponent.id)}
                  className="flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-sky-400 transition cursor-pointer"
                >
                  Simulate in War Room
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: '1st Voidgrub Δ', val: matchup.firstGrubDelta },
              { label: '1st Dragon Δ', val: matchup.firstDragonDelta },
              { label: '1st Turret Δ', val: matchup.firstTowerDelta },
              { label: '1st Blood Δ', val: matchup.firstBloodDelta },
              { label: 'Blue Side WR Δ', val: matchup.blueWrDelta },
              { label: 'Topside Bias Δ', val: matchup.topsideBiasDelta },
            ].map((m) => (
              <div
                key={m.label}
                className="rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2 flex flex-col justify-between"
              >
                <span className="text-[10px] uppercase tracking-wider text-slate-400">{m.label}</span>
                <span
                  className={`mt-1 font-mono-num text-base font-bold ${
                    m.val > 1.5 ? 'text-emerald-300' : m.val < -1.5 ? 'text-rose-300' : 'text-slate-200'
                  }`}
                >
                  {m.val >= 0 ? `+${m.val}%` : `${m.val}%`}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {matchup.callouts.map((c) => (
              <span
                key={c}
                className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-[11px] text-slate-200"
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Middle Analytical Grid: Objective Priority + Real GRID Rift Map + Ban Profile */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Objective Priority & Lane Orientation */}
        <div className="tactical-card rounded-2xl p-4 lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white">
              Objective Priority & Tempo DNA
            </h3>
            <span className="text-[11px] text-slate-400">Dashed line = 50% baseline</span>
          </div>

          <div className="flex flex-col gap-3">
            {objectiveBars.map((item) => (
              <div key={item.label}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">{item.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-slate-400">{item.sub}</span>
                    <span
                      className={`font-mono-num font-bold ${
                        item.pct >= 54 ? 'text-emerald-300' : item.pct <= 44 ? 'text-rose-300' : 'text-white'
                      }`}
                    >
                      {item.pct}%
                    </span>
                  </div>
                </div>
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                  <div className="absolute bottom-0 left-1/2 top-0 z-10 w-[1px] bg-white/40" />
                  <div
                    className={`h-full rounded-full ${item.color} transition-all`}
                    style={{ width: `${Math.min(100, item.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Early Lane Bias Split */}
          <div className="mt-auto rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-purple-300">Topside Plates {team.macro.topsidePlateShare}%</span>
              <span className="text-slate-500">Early Lane Bias</span>
              <span className="font-semibold text-amber-300">
                Botside {Math.round((100 - team.macro.topsidePlateShare) * 10) / 10}%
              </span>
            </div>
            <div className="flex h-2.5 overflow-hidden rounded-full bg-amber-500/75">
              <div className="bg-purple-500 transition-all" style={{ width: `${team.macro.topsidePlateShare}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
              <span>Top Scuttle Share: <strong className="font-mono-num text-slate-200">{team.macro.topScuttleShare}%</strong></span>
              <span>Vision/min: <strong className="font-mono-num text-slate-200">{team.vspm}</strong></span>
            </div>
          </div>
        </div>

        {/* Real GRID Spatial Minimap */}
        <div className="lg:col-span-4">
          <SummonersRiftMap team={team} />
        </div>

        {/* Ban Magnet & Draft Habits */}
        <div className="tactical-card rounded-2xl p-4 lg:col-span-3 flex flex-col gap-4">
          <div>
            <div className="mb-2 flex items-center gap-1.5">
              <Target className="h-4 w-4 text-rose-400" />
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-rose-300">
                Most Banned vs {team.name}
              </h3>
            </div>
            <div className="flex flex-col gap-1.5">
              {team.topBansAgainstUs.slice(0, 5).map((b) => (
                <div
                  key={b.champ}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <ChampionAvatar name={b.champ} size="xs" />
                    <span className="font-medium text-white">{b.champ}</span>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-rose-300">{b.rate}%</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 font-display text-xs font-bold uppercase tracking-wider text-sky-300">
              {team.name}&apos;s Top Target Bans
            </h3>
            <div className="flex flex-col gap-1.5">
              {team.topBansByUs.slice(0, 5).map((b) => (
                <div
                  key={b.champ}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <ChampionAvatar name={b.champ} size="xs" />
                    <span className="font-medium text-white">{b.champ}</span>
                  </div>
                  <span className="font-mono-num text-[11px] font-bold text-sky-300">{b.rate}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5-Player Roster Fearless Pool Depth Matrix */}
      <div className="tactical-card rounded-2xl p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white">
              Active Roster Champion Pool & Fearless Depth Matrix
            </h3>
            <p className="text-xs text-slate-400">
              Grade S/A = Fearless-proof deep pool · Grade B/C = High pinch vulnerability in Games 3–5
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {team.roster.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-800 bg-slate-950/75 p-3 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-300">
                    {p.role}
                  </span>
                  <div className="mt-1 font-display text-base font-bold text-white">{p.name}</div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    {p.games}G · {p.winRate}% WR · {p.kda} KDA
                  </div>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 flex-col items-center justify-center rounded-lg border font-display text-sm font-bold ${
                    p.depthGrade === 'S'
                      ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                      : p.depthGrade === 'A'
                        ? 'border-sky-400/50 bg-sky-500/20 text-sky-300'
                        : p.depthGrade === 'B'
                          ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
                          : 'border-rose-400/50 bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {p.depthGrade}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-slate-900/90 px-2 py-1 font-mono-num text-[10px] text-slate-300">
                <span>{p.uniqueChamps} unique</span>
                <span>{p.provenChamps} proven</span>
                <span>Top3: {p.top3Share}%</span>
              </div>

              <div className="flex flex-col gap-1.5">
                {p.champs.slice(0, 6).map((c) => (
                  <div
                    key={c.name}
                    className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/60 px-2 py-1 text-xs"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <ChampionAvatar name={c.name} size="xs" />
                      <span className="truncate font-medium text-slate-100">{c.name}</span>
                    </div>
                    <div className="shrink-0 font-mono-num text-[10px]">
                      <span className="text-slate-400">{c.games}g</span>{' '}
                      <span className={c.wr >= 55 ? 'text-emerald-300 font-bold' : c.wr < 45 ? 'text-rose-300' : 'text-slate-200'}>
                        {c.wr}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

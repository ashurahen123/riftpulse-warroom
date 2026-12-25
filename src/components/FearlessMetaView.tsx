import React, { useMemo, useState } from 'react';
import { Flame, Globe2, Search, Sparkles } from 'lucide-react';
import type { ChampionMeta, LeagueSummary, Role } from '../types/warroom';
import { getChampionLeagueView, ROLES } from '../engine/fearlessEngine';
import { ChampionAvatar } from './ChampionAvatar';

interface FearlessMetaViewProps {
  leagues: LeagueSummary[];
  champions: ChampionMeta[];
}

export const FearlessMetaView: React.FC<FearlessMetaViewProps> = ({ leagues, champions }) => {
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [role, setRole] = useState<'ALL' | Role>('ALL');
  const [sortBy, setSortBy] = useState<'presence' | 'winRate' | 'fearlessLate'>('presence');
  const [query, setQuery] = useState('');
  const [selectedChampName, setSelectedChampName] = useState<string>(champions[0]?.name || '');

  const leagueGames = useMemo(
    () => leagues.find((l) => l.league === selectedLeague)?.games || 0,
    [leagues, selectedLeague]
  );

  const leagueChamps = useMemo(
    () => getChampionLeagueView(champions, selectedLeague, leagueGames),
    [champions, selectedLeague, leagueGames]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minWrPicks = selectedLeague === 'ALL' ? 12 : 4;
    const minLatePicks = selectedLeague === 'ALL' ? 10 : 3;
    return leagueChamps
      .filter((c) => {
        if (role !== 'ALL' && c.role !== role) return false;
        if (q && !c.name.toLowerCase().includes(q)) return false;
        if (sortBy === 'winRate' && c.picks < minWrPicks) return false;
        if (sortBy === 'fearlessLate' && c.picks < minLatePicks) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'winRate') return b.winRate - a.winRate;
        if (sortBy === 'fearlessLate') return b.fearlessLateShare - a.fearlessLateShare;
        return b.presencePct - a.presencePct;
      })
      .slice(0, 60);
  }, [leagueChamps, selectedLeague, role, sortBy, query]);

  const activeChamp = useMemo(
    () => leagueChamps.find((c) => c.name === selectedChampName) || filtered[0] || leagueChamps[0] || champions[0],
    [leagueChamps, selectedChampName, filtered, champions]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Interactive Cross-League Telemetry Filter Cards */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-display font-semibold uppercase tracking-wider text-slate-300">
            Click Any League to Slice Champion Presence &amp; Win Rates Live
          </span>
          {selectedLeague !== 'ALL' && (
            <button
              onClick={() => setSelectedLeague('ALL')}
              className="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
            >
              Showing {selectedLeague} Only · Reset to All Leagues
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {leagues.slice(0, 6).map((lg) => {
            const isSelected = selectedLeague === lg.league;
            return (
              <button
                key={lg.league}
                onClick={() => setSelectedLeague(isSelected ? 'ALL' : lg.league)}
                className={`tactical-card rounded-2xl p-3.5 text-left transition cursor-pointer ${
                  isSelected
                    ? 'border-sky-400 bg-sky-500/15 ring-2 ring-sky-400/50 shadow-[0_0_20px_rgba(0,174,255,0.22)]'
                    : 'hover:border-sky-500/50 hover:bg-slate-800/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-sm font-bold text-white">{lg.league}</span>
                  <Globe2 className={`h-3.5 w-3.5 ${isSelected ? 'text-sky-300' : 'text-sky-400/70'}`} />
                </div>
                <div className="mt-2 font-mono-num text-lg font-bold text-sky-300">{lg.games} Games</div>
                <div className="mt-1 flex items-center justify-between font-mono-num text-[10px] text-slate-400">
                  <span>Blue {lg.blueWinRate}%</span>
                  <span>{lg.avgDurationMin}m</span>
                  <span>{lg.avgKillsPerGame} K/G</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Champion Meta Table */}
        <div className="tactical-card rounded-2xl p-4 xl:col-span-8 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-950/75 p-1">
              {(['ALL', ...ROLES] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                    role === r ? 'bg-sky-500 text-slate-950' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl border border-slate-800 bg-slate-950/75 p-0.5 text-[11px]">
                <button
                  onClick={() => setSortBy('presence')}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                    sortBy === 'presence' ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  Top Priority
                </button>
                <button
                  onClick={() => setSortBy('winRate')}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                    sortBy === 'winRate' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  Highest WR
                </button>
                <button
                  onClick={() => setSortBy('fearlessLate')}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                    sortBy === 'fearlessLate' ? 'bg-amber-500/25 text-amber-300' : 'text-slate-400'
                  }`}
                >
                  G3–G5 Fearless Picks
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter champ..."
                  className="w-36 rounded-xl border border-slate-700 bg-slate-950/80 py-1.5 pl-8 pr-2 text-xs text-white outline-none focus:border-sky-400"
                />
              </div>
            </div>
          </div>

          <div className="max-h-[520px] overflow-x-auto overflow-y-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="sticky top-0 bg-[#0b1222] text-[10px] uppercase tracking-wider text-slate-400">
                <tr className="border-b border-slate-800">
                  <th className="py-2 pl-2">Champion</th>
                  <th className="py-2">Role</th>
                  <th className="py-2 text-right">Presence</th>
                  <th className="py-2 text-right">Picks / Bans</th>
                  <th className="py-2 text-right">Win Rate</th>
                  <th className="py-2 text-right">Blue / Red</th>
                  <th className="py-2 pr-2 text-right">G3–G5 Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.map((ch) => (
                  <tr
                    key={ch.name}
                    onClick={() => setSelectedChampName(ch.name)}
                    className={`cursor-pointer transition ${
                      activeChamp?.name === ch.name
                        ? 'bg-sky-500/15'
                        : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <td className="py-2 pl-2">
                      <div className="flex items-center gap-2">
                        <ChampionAvatar name={ch.name} size="xs" />
                        <span className="font-semibold text-white">{ch.name}</span>
                      </div>
                    </td>
                    <td className="py-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-sky-300">
                        {ch.role}
                      </span>
                    </td>
                    <td className="py-2 text-right font-mono-num font-bold text-white">{ch.presencePct}%</td>
                    <td className="py-2 text-right font-mono-num text-slate-400">
                      {ch.picks}P / {ch.bans}B
                    </td>
                    <td
                      className={`py-2 text-right font-mono-num font-bold ${
                        ch.winRate >= 53 ? 'text-emerald-300' : ch.winRate <= 47 ? 'text-rose-300' : 'text-slate-200'
                      }`}
                    >
                      {ch.winRate}%
                    </td>
                    <td className="py-2 text-right font-mono-num text-[11px]">
                      <span className="text-sky-300">{ch.blueWr}%</span> /{' '}
                      <span className="text-rose-300">{ch.redWr}%</span>
                    </td>
                    <td className="py-2 pr-2 text-right font-mono-num">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          ch.fearlessLateShare >= 38
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {ch.fearlessLateShare}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Champion Inspector Panel */}
        {activeChamp && (
          <div className="tactical-card-cyan rounded-2xl p-4 xl:col-span-4 flex flex-col gap-4">
            <div className="flex items-center gap-3 border-b border-sky-500/20 pb-3">
              <ChampionAvatar name={activeChamp.name} size="lg" />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-white">{activeChamp.name}</h3>
                  <span className="rounded bg-sky-500/25 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-200">
                    {activeChamp.role}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[10px] text-slate-300">
                    {activeChamp.damage}
                  </span>
                </div>
                <div className="mt-1 font-mono-num text-xs text-slate-300">
                  {activeChamp.presencePct}% P+B · {activeChamp.winRate}% WR ({activeChamp.picks}P / {activeChamp.bans}B)
                </div>
              </div>
            </div>

            {/* Game 1..5 Fearless Pick Distribution */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1 font-semibold text-amber-300">
                  <Flame className="h-3.5 w-3.5" /> Fearless Series Pick Curve (G1 → G5)
                </span>
                <span className="font-mono-num text-[11px] text-slate-400">
                  G3–G5: {activeChamp.fearlessLateShare}%
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {activeChamp.byGameNum.map((cnt, idx) => {
                  const maxG = Math.max(1, ...activeChamp.byGameNum);
                  const hPct = Math.max(8, Math.round((cnt / maxG) * 100));
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1">
                      <div className="flex h-20 w-full items-end rounded-lg bg-slate-950/75 p-1">
                        <div
                          className={`w-full rounded ${idx >= 2 ? 'bg-amber-400' : 'bg-sky-400'}`}
                          style={{ height: `${hPct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[10px] text-slate-300">G{idx + 1}</span>
                      <span className="font-mono-num text-[10px] text-slate-500">{cnt}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Best Synergies */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" /> Top Pro Synergies (Real GRID Pairs)
              </div>
              <div className="flex flex-col gap-1.5">
                {activeChamp.synergies.length === 0 ? (
                  <div className="text-xs text-slate-500">Insufficient paired sample (&lt;5 games)</div>
                ) : (
                  activeChamp.synergies.map((s) => (
                    <div
                      key={s.name}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <ChampionAvatar name={s.name} size="xs" />
                        <span className="font-medium text-white">{s.name}</span>
                      </div>
                      <span className="font-mono-num text-[11px] font-bold text-emerald-300">
                        {s.wr}% WR ({s.games}g)
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Hardest Counters */}
            <div>
              <div className="mb-1.5 text-xs font-semibold text-rose-300">
                Hardest Pro Matchup Counters
              </div>
              <div className="flex flex-col gap-1.5">
                {activeChamp.counteredBy.length === 0 ? (
                  <div className="text-xs text-slate-500">Insufficient matchup sample (&lt;5 games)</div>
                ) : (
                  activeChamp.counteredBy.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <ChampionAvatar name={c.name} size="xs" />
                        <span className="font-medium text-white">{c.name}</span>
                      </div>
                      <span className="font-mono-num text-[11px] font-bold text-rose-300">
                        {c.oppWr}% WR vs ({c.games}g)
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

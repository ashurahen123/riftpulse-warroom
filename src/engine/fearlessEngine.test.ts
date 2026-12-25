import { describe, expect, it } from 'vitest';
import {
  applyDraftAction,
  computeDraftRecommendations,
  computeDraftWinProbability,
  computeMatchupComparison,
  computeRolePinchAlerts,
  computeSeriesDepletionCurve,
  createBo5Series,
  DRAFT_SEQUENCE,
  evaluateCompBalance,
  generateScoutingMarkdown,
  generateSeriesDraftMarkdown,
  getChampionLeagueView,
  getFearlessLockedMap,
  getSignatureComfortPool,
  undoDraftAction,
} from './fearlessEngine';
import type { ChampionMeta, TeamProfile } from '../types/warroom';

const MOCK_CHAMPS: ChampionMeta[] = [
  {
    name: "K'Sante", role: 'TOP', damage: 'AD', engage: true,
    picks: 80, wins: 44, bans: 60, presencePct: 70, winRate: 55,
    bluePicks: 45, blueWr: 58, redPicks: 35, redWr: 51,
    byGameNum: [30, 22, 16, 8, 4], fearlessLateShare: 35, g12Picks: 52, g345Picks: 28,
    byLeague: {}, synergies: [{ name: 'Azir', games: 12, wr: 66.7 }], counteredBy: [{ name: 'Gwen', games: 10, oppWr: 60, myWr: 40 }],
  },
  {
    name: 'Gwen', role: 'TOP', damage: 'AP', engage: false,
    picks: 50, wins: 29, bans: 30, presencePct: 45, winRate: 58,
    bluePicks: 25, blueWr: 56, redPicks: 25, redWr: 60,
    byGameNum: [12, 14, 12, 8, 4], fearlessLateShare: 48, g12Picks: 26, g345Picks: 24,
    byLeague: {}, synergies: [], counteredBy: [],
  },
  {
    name: 'Vi', role: 'JGL', damage: 'AD', engage: true,
    picks: 70, wins: 37, bans: 45, presencePct: 62, winRate: 53,
    bluePicks: 40, blueWr: 55, redPicks: 30, redWr: 50,
    byGameNum: [35, 18, 10, 5, 2], fearlessLateShare: 24, g12Picks: 53, g345Picks: 17,
    byLeague: {}, synergies: [{ name: 'Ahri', games: 15, wr: 60 }], counteredBy: [],
  },
  {
    name: 'Azir', role: 'MID', damage: 'AP', engage: false,
    picks: 90, wins: 50, bans: 50, presencePct: 74, winRate: 55.6,
    bluePicks: 50, blueWr: 56, redPicks: 40, redWr: 55,
    byGameNum: [40, 25, 15, 7, 3], fearlessLateShare: 27.8, g12Picks: 65, g345Picks: 25,
    byLeague: {}, synergies: [{ name: "K'Sante", games: 12, wr: 66.7 }], counteredBy: [],
  },
  {
    name: 'Ahri', role: 'MID', damage: 'AP', engage: false,
    picks: 65, wins: 34, bans: 20, presencePct: 44, winRate: 52.3,
    bluePicks: 30, blueWr: 53, redPicks: 35, redWr: 51,
    byGameNum: [20, 18, 15, 8, 4], fearlessLateShare: 41.5, g12Picks: 38, g345Picks: 27,
    byLeague: {}, synergies: [{ name: 'Vi', games: 15, wr: 60 }], counteredBy: [],
  },
  {
    name: 'Ezreal', role: 'BOT', damage: 'AD', engage: false,
    picks: 60, wins: 31, bans: 15, presencePct: 38, winRate: 51.7,
    bluePicks: 30, blueWr: 50, redPicks: 30, redWr: 53,
    byGameNum: [20, 18, 12, 6, 4], fearlessLateShare: 36.7, g12Picks: 38, g345Picks: 22,
    byLeague: {}, synergies: [], counteredBy: [],
  },
  {
    name: 'Rell', role: 'SUP', damage: 'AP', engage: true,
    picks: 75, wins: 40, bans: 30, presencePct: 55, winRate: 53.3,
    bluePicks: 40, blueWr: 55, redPicks: 35, redWr: 51,
    byGameNum: [28, 22, 15, 7, 3], fearlessLateShare: 33.3, g12Picks: 50, g345Picks: 25,
    byLeague: {}, synergies: [], counteredBy: [],
  },
];

function makeTeam(id: string, name: string): TeamProfile {
  return {
    id,
    name,
    league: 'LCS',
    leagues: ['LCS'],
    latestDate: '2026-10-03',
    seriesCount: 10,
    games: 24,
    wins: 15,
    winRate: 62.5,
    blueGames: 12,
    blueWinRate: 66.7,
    redGames: 12,
    redWinRate: 58.3,
    avgDurationMin: 31.2,
    killsPerGame: 14.5,
    deathsPerGame: 10.2,
    dpm: 2400,
    gpm: 1920,
    vspm: 3.1,
    macro: {
      firstBloodPct: 58, firstGrubPct: 62, firstDragonPct: 54, firstHeraldPct: 55,
      firstTowerPct: 60, firstBaronPct: 58, avgGrubs: 3.4, avgDragons: 2.3, avgBarons: 1.1,
      avgTowers: 7.2, topsidePlateShare: 56, topScuttleShare: 54,
      avgFbSec: 260, avgFgSec: 410, avgFdSec: 390, avgFtSec: 840,
    },
    archetypes: ['Topside Grubs Prioritizer'],
    topBansByUs: [{ champ: 'Vi', count: 8, rate: 33.3 }],
    topBansAgainstUs: [{ champ: 'Azir', count: 9, rate: 37.5 }],
    roster: [
      { id: `${id}-top`, name: `${name}Top`, role: 'TOP', games: 24, winRate: 62, kda: 3.5, uniqueChamps: 4, provenChamps: 2, top3Share: 80, depthGrade: 'C', champs: [{ name: "K'Sante", games: 9, wins: 6, wr: 66.7, kda: 4.1 }, { name: 'Gwen', games: 5, wins: 3, wr: 60, kda: 3.2 }] },
      { id: `${id}-jgl`, name: `${name}Jgl`, role: 'JGL', games: 24, winRate: 62, kda: 4.1, uniqueChamps: 8, provenChamps: 5, top3Share: 52, depthGrade: 'A', champs: [{ name: 'Vi', games: 8, wins: 5, wr: 62.5, kda: 4.2 }] },
      { id: `${id}-mid`, name: `${name}Mid`, role: 'MID', games: 24, winRate: 62, kda: 4.8, uniqueChamps: 9, provenChamps: 6, top3Share: 50, depthGrade: 'A', champs: [{ name: 'Azir', games: 8, wins: 6, wr: 75, kda: 5.1 }, { name: 'Ahri', games: 5, wins: 3, wr: 60, kda: 4.5 }] },
      { id: `${id}-bot`, name: `${name}Bot`, role: 'BOT', games: 24, winRate: 62, kda: 5.0, uniqueChamps: 7, provenChamps: 4, top3Share: 58, depthGrade: 'B', champs: [{ name: 'Ezreal', games: 7, wins: 5, wr: 71.4, kda: 5.4 }] },
      { id: `${id}-sup`, name: `${name}Sup`, role: 'SUP', games: 24, winRate: 62, kda: 3.9, uniqueChamps: 8, provenChamps: 5, top3Share: 54, depthGrade: 'A', champs: [{ name: 'Rell', games: 8, wins: 6, wr: 75, kda: 4.0 }] },
    ],
    spatial: { gridSize: 12, blueEarlyKills: new Array(144).fill(0), redEarlyKills: new Array(144).fill(0) },
  };
}

describe('Fearless Draft Engine', () => {
  it('defines exact 20-step official tournament draft sequence', () => {
    expect(DRAFT_SEQUENCE).toHaveLength(20);
    expect(DRAFT_SEQUENCE.filter((s) => s.type === 'ban')).toHaveLength(10);
    expect(DRAFT_SEQUENCE.filter((s) => s.type === 'pick')).toHaveLength(10);
    expect(DRAFT_SEQUENCE[6]).toMatchObject({ side: 'blue', type: 'pick', label: 'B1' });
    expect(DRAFT_SEQUENCE[12]).toMatchObject({ side: 'red', type: 'ban', label: 'RB4' });
  });

  it('enforces Hard Fearless Draft lockouts across Games 1 -> 2 and blocks re-picking locked champs', () => {
    let series = createBo5Series('c9', 'tl');
    // Simulate G1 picks directly
    series[0].bluePicks = ["K'Sante", 'Vi', 'Azir', 'Ezreal', 'Rell'];
    series[0].redPicks = ['Gwen', null, 'Ahri', null, null];
    series[0].stepIndex = 20;

    const lockedG2 = getFearlessLockedMap(series, 1);
    expect(lockedG2.has("K'Sante")).toBe(true);
    expect(lockedG2.has('Gwen')).toBe(true);
    expect(lockedG2.get('Azir')?.gameNumber).toBe(1);

    // Attempting to ban/pick a G1-locked champion in G2 must be ignored
    const afterInvalid = applyDraftAction(series, 1, 'Azir');
    expect(afterInvalid[1].stepIndex).toBe(0);
  });

  it('supports apply and undo symmetrically within a game draft', () => {
    let series = createBo5Series('c9', 'tl');
    series = applyDraftAction(series, 0, 'Vi');
    expect(series[0].stepIndex).toBe(1);
    expect(series[0].blueBans[0]).toBe('Vi');

    series = undoDraftAction(series, 0);
    expect(series[0].stepIndex).toBe(0);
    expect(series[0].blueBans[0]).toBeNull();
  });

  it('detects CRITICAL role pinch when opponent loses comfort picks under Fearless rules', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const tl = makeTeam('tl', 'Team Liquid');
    const series = createBo5Series('c9', 'tl');
    // Lock K'Sante in Game 1 -> TL Top only has Gwen left!
    series[0].bluePicks = ["K'Sante", null, null, null, null];
    const champMap = new Map(MOCK_CHAMPS.map((c) => [c.name, c]));

    const alerts = computeRolePinchAlerts(tl, c9, series, 1, champMap);
    const topPinch = alerts.find((a) => a.role === 'TOP' && a.severity === 'CRITICAL');
    expect(topPinch).toBeDefined();
    expect(topPinch?.remainingProven).toEqual(['Gwen']);
  });

  it('recommends target bans and counter picks with data-backed reasons', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const tl = makeTeam('tl', 'Team Liquid');
    const series = createBo5Series('c9', 'tl');
    const recs = computeDraftRecommendations(c9, tl, series, 0, MOCK_CHAMPS);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].reasons.length).toBeGreaterThan(0);

    // Evaluate comp balance
    const champMap = new Map(MOCK_CHAMPS.map((c) => [c.name, c]));
    const evalRes = evaluateCompBalance(["K'Sante", 'Vi', 'Azir', 'Ezreal', 'Rell'], c9, champMap);
    expect(evalRes.damageProfile).toBe('Balanced');
    expect(evalRes.engageStatus).toBe('Strong Engage');
  });

  it('computes head-to-head macro deltas and identifies weakest opponent pinch target', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const opp = makeTeam('opp', 'FlyQuest');
    opp.macro.firstGrubPct = 48;
    opp.macro.firstDragonPct = 64;
    opp.blueWinRate = 55;

    const cmp = computeMatchupComparison(c9, opp);
    expect(cmp.firstGrubDelta).toBe(14);
    expect(cmp.firstDragonDelta).toBe(-10);
    expect(cmp.blueWrDelta).toBe(11.7);
    expect(cmp.pinchTargetRole).toBe('TOP');
    expect(cmp.pinchTargetName).toBe('FlyQuestTop');
    expect(cmp.callouts.length).toBeGreaterThanOrEqual(2);
  });

  it('exports Bo5 Fearless Draft plan markdown table with locked counts and pinch alerts', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const tl = makeTeam('tl', 'Team Liquid');
    const series = createBo5Series('c9', 'tl');
    series[0].blueBans = ['Vi', null, null, null, null];
    series[0].bluePicks = ["K'Sante", 'Azir', null, null, null];
    const teamMap = new Map([
      ['c9', c9],
      ['tl', tl],
    ]);
    const champMap = new Map(MOCK_CHAMPS.map((c) => [c.name, c]));
    const alerts = computeRolePinchAlerts(tl, c9, series, 1, champMap);

    const md = generateSeriesDraftMarkdown(series, teamMap, alerts);
    expect(md).toContain('# RiftPulse Bo5 Fearless Draft Series Plan — Cloud9 Kia vs Team Liquid');
    expect(md).toContain('| **G1** |');
    expect(md).toContain('| **G2** |');
    expect(md).toContain("K'Sante, Azir");
    expect(md).toContain('Active Fearless Role-Pinch Alerts');
  });

  it('projects Bo5 pool depletion curve across Games 1 to 5', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const curve = computeSeriesDepletionCurve(c9);
    expect(curve).toHaveLength(5);
    expect(curve[0].game).toBe('G1');
    expect(curve[4].remainingProven).toBeLessThan(curve[0].remainingProven);
  });

  it('includes head-to-head deltas in exported scouting markdown dossier', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const opp = makeTeam('opp', 'Team Liquid');
    const md = generateScoutingMarkdown(c9, opp);
    expect(md).toContain('# Pre-Match Macro Scouting Dossier — Cloud9 Kia');
    expect(md).toContain('## 4. Head-to-Head Matchup Edge vs Team Liquid');
    expect(md).toContain('Primary Fearless Pinch Target');
  });

  it('scales signature comfort pools for deep 140-game rosters so Game 4 pinch alerts trigger accurately', () => {
    const deepTeam = makeTeam('c9', 'Cloud9 Kia');
    deepTeam.roster[0].games = 140;
    deepTeam.roster[0].champs = [
      { name: "K'Sante", games: 20, wins: 14, wr: 70, kda: 4.0 },
      { name: 'Gwen', games: 15, wins: 10, wr: 66.7, kda: 3.5 },
      { name: 'Rumble', games: 10, wins: 6, wr: 60, kda: 3.2 },
      { name: 'Jax', games: 3, wins: 2, wr: 66.7, kda: 2.8 },
      { name: 'Ornn', games: 2, wins: 1, wr: 50, kda: 2.5 },
    ];
    const sig = getSignatureComfortPool(deepTeam.roster[0]);
    expect(sig.map((c) => c.name)).toEqual(["K'Sante", 'Gwen', 'Rumble']);

    const series = createBo5Series('c9', 'tl');
    series[0].bluePicks = ["K'Sante", null, null, null, null];
    series[1].bluePicks = ['Gwen', null, null, null, null];
    const champMap = new Map(MOCK_CHAMPS.map((c) => [c.name, c]));
    const alerts = computeRolePinchAlerts(deepTeam, makeTeam('tl', 'Team Liquid'), series, 2, champMap);
    const crit = alerts.find((a) => a.teamName === 'Cloud9 Kia' && a.role === 'TOP');
    expect(crit?.severity).toBe('CRITICAL');
    expect(crit?.remainingProven).toEqual(['Rumble']);
  });

  it('computes transparent draft win probability reacting to counter-picks and synergies', () => {
    const c9 = makeTeam('c9', 'Cloud9 Kia');
    const tl = makeTeam('tl', 'Team Liquid');
    const series = createBo5Series('c9', 'tl');
    const champMap = new Map(MOCK_CHAMPS.map((c) => [c.name, c]));

    // Blue picks K'Sante + Azir (66.7% synergy); Red picks Gwen (60% counter vs K'Sante)
    series[0].bluePicks = ["K'Sante", 'Azir', null, null, null];
    series[0].redPicks = ['Gwen', null, null, null, null];

    const prob = computeDraftWinProbability(c9, tl, series, 0, champMap);
    expect(prob.blueWinProb + prob.redWinProb).toBeCloseTo(100, 1);
    expect(prob.blueWinProb).toBeGreaterThanOrEqual(25);
    expect(prob.blueWinProb).toBeLessThanOrEqual(75);
    expect(prob.factors.find((f) => f.label === 'Synergy')?.delta).toBeGreaterThan(0);
    expect(prob.factors.find((f) => f.label === 'Counters')?.delta).toBeLessThan(0);
  });

  it('slices global champion meta accurately by pro league (LCK vs LCS)', () => {
    const withLeagues: ChampionMeta[] = [
      {
        ...MOCK_CHAMPS[0],
        byLeague: {
          LCK: { picks: 50, wins: 22, bans: 50 },
          LCS: { picks: 20, wins: 14, bans: 30 },
        },
      },
    ];
    const lcs = getChampionLeagueView(withLeagues, 'LCS', 100);
    expect(lcs).toHaveLength(1);
    expect(lcs[0].presencePct).toBe(50);
    expect(lcs[0].winRate).toBe(70);

    const lck = getChampionLeagueView(withLeagues, 'LCK', 200);
    expect(lck[0].presencePct).toBe(50);
    expect(lck[0].winRate).toBe(44);
  });
});

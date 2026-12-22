export type Role = 'TOP' | 'JGL' | 'MID' | 'BOT' | 'SUP';
export type Side = 'blue' | 'red';
export type DraftActionType = 'ban' | 'pick';

export interface PlayerChampStat {
  name: string;
  games: number;
  wins: number;
  wr: number;
  kda: number;
}

export interface RosterPlayer {
  id: string;
  name: string;
  role: Role;
  games: number;
  winRate: number;
  kda: number;
  uniqueChamps: number;
  provenChamps: number;
  top3Share: number;
  depthGrade: 'S' | 'A' | 'B' | 'C';
  champs: PlayerChampStat[];
}

export interface TeamBanStat {
  champ: string;
  count: number;
  rate: number;
}

export interface TeamMacroStats {
  firstBloodPct: number;
  firstGrubPct: number;
  firstDragonPct: number;
  firstHeraldPct: number;
  firstTowerPct: number;
  firstBaronPct: number;
  avgGrubs: number;
  avgDragons: number;
  avgBarons: number;
  avgTowers: number;
  topsidePlateShare: number;
  topScuttleShare: number;
  avgFbSec: number;
  avgFgSec: number;
  avgFdSec: number;
  avgFtSec: number;
}

export interface TeamProfile {
  id: string;
  name: string;
  league: string;
  leagues: string[];
  latestDate: string;
  seriesCount: number;
  games: number;
  wins: number;
  winRate: number;
  blueGames: number;
  blueWinRate: number;
  redGames: number;
  redWinRate: number;
  avgDurationMin: number;
  killsPerGame: number;
  deathsPerGame: number;
  dpm: number;
  gpm: number;
  vspm: number;
  macro: TeamMacroStats;
  archetypes: string[];
  topBansByUs: TeamBanStat[];
  topBansAgainstUs: TeamBanStat[];
  roster: RosterPlayer[];
  spatial: {
    gridSize: number;
    blueEarlyKills: number[];
    redEarlyKills: number[];
  };
}

export interface ChampionSynergy {
  name: string;
  games: number;
  wr: number;
}

export interface ChampionCounter {
  name: string;
  games: number;
  oppWr: number;
  myWr: number;
}

export interface ChampionMeta {
  name: string;
  role: Role;
  damage: 'AP' | 'AD' | 'MIX';
  engage: boolean;
  picks: number;
  wins: number;
  bans: number;
  presencePct: number;
  winRate: number;
  bluePicks: number;
  blueWr: number;
  redPicks: number;
  redWr: number;
  byGameNum: number[];
  fearlessLateShare: number;
  g12Picks: number;
  g345Picks: number;
  byLeague: Record<string, { picks: number; wins: number; bans: number }>;
  synergies: ChampionSynergy[];
  counteredBy: ChampionCounter[];
}

export interface LeagueSummary {
  league: string;
  series: number;
  games: number;
  blueWinRate: number;
  avgDurationMin: number;
  avgKillsPerGame: number;
}

export interface ReplayGame {
  gameNumber: number;
  durationSec: number;
  winnerId: string;
  blueTeamId: string;
  redTeamId: string;
  blueBans: string[];
  redBans: string[];
  bluePicks: string[];
  redPicks: string[];
}

export interface SeriesReplay {
  seriesId: string;
  event: string;
  league: string;
  stage: string;
  date: string;
  teams: { id: string; name: string }[];
  games: ReplayGame[];
}

export interface WarRoomDataset {
  mode: 'local-full-corpus' | 'aggregated-judge-demo';
  meta: {
    generatedAt: string;
    sourceCorpus: string;
    totalSeriesProcessed: number;
    totalValidGames: number;
    totalTeams: number;
    totalChampions: number;
    leagueAverages: {
      blueWinRate: number;
      avgDurationMin: number;
      firstGrubPct: number;
      firstDragonPct: number;
      firstTowerPct: number;
      firstBloodPct: number;
    };
  };
  leagues: LeagueSummary[];
  teams: TeamProfile[];
  champions: ChampionMeta[];
  replays: SeriesReplay[];
}

export interface DraftStep {
  index: number;
  phase: 1 | 2;
  side: Side;
  type: DraftActionType;
  slotIndex: number; // 0..4 within bans or picks for that side
  label: string;
}

export interface GameDraftState {
  gameNumber: number;
  blueTeamId: string;
  redTeamId: string;
  blueBans: (string | null)[];
  redBans: (string | null)[];
  bluePicks: (string | null)[];
  redPicks: (string | null)[];
  stepIndex: number; // 0..20 (20 = draft complete)
  winnerId: string | null;
}

export interface LockedChampionInfo {
  champ: string;
  gameNumber: number;
  teamId: string;
  side: Side;
}

export interface RolePinchAlert {
  side: Side;
  teamName: string;
  playerName: string;
  role: Role;
  remainingProven: string[];
  lockedCount: number;
  bannedCount: number;
  severity: 'CRITICAL' | 'WARNING' | 'SAFE';
  note: string;
}

export interface DraftRecommendation {
  champ: string;
  role: Role;
  score: number;
  playerName?: string;
  reasons: string[];
  badge: 'TARGET BAN' | 'PINCH BAN' | 'COMFORT LOCK' | 'COUNTER PICK' | 'SYNERGY' | 'FEARLESS SAVE';
  globalWr: number;
  presencePct: number;
}

export interface CompEvaluation {
  apCount: number;
  adCount: number;
  mixCount: number;
  engageCount: number;
  damageProfile: 'Balanced' | 'Heavy AD' | 'Heavy AP' | 'Incomplete';
  engageStatus: 'Strong Engage' | 'Light Engage' | 'No Hard Engage';
  avgComfortWr: number;
  projectedEdge: number; // -15..+15 heuristic edge
}

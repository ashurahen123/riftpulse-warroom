/**
 * RiftPulse — Official GRID LoL Streaming ETL Pipeline
 *
 * Reads official Sky's The Limit 2026 GRID LoL match feeds (.jsonl.zst) from
 * STL_DATA_DIR (default: ../stl-hackathon-2026-grid-starter) using Node 24's
 * native zlib.createZstdDecompress() without writing any decompressed feeds
 * to disk.
 *
 * License compliance:
 * - Never copies raw .zst, .jsonl, or meta/*.csv into this repository.
 * - Full local analytics cache is written to gitignored .cache/grid_lol_full.json
 * - Compact aggregated statistics only (team/player/champion averages + spatial density bins)
 *   are written to src/data/aggregated_warroom_snapshot.json for live judge demo rendering.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(
  process.env.STL_DATA_DIR || path.join(PROJECT_ROOT, '..', 'stl-hackathon-2026-grid-starter')
);

const CACHE_DIR = path.join(PROJECT_ROOT, '.cache');
const FULL_OUT = path.join(CACHE_DIR, 'grid_lol_full.json');
const SNAPSHOT_OUT = path.join(PROJECT_ROOT, 'src', 'data', 'aggregated_warroom_snapshot.json');

// Canonical League of Legends champion primary role map for accurate pro player role inference
const CHAMP_ROLE = {
  // TOP
  "Aatrox": "TOP", "Ambessa": "TOP", "Camille": "TOP", "Cho'Gath": "TOP", "Darius": "TOP",
  "Dr. Mundo": "TOP", "Fiora": "TOP", "Gangplank": "TOP", "Garen": "TOP", "Gnar": "TOP",
  "Gwen": "TOP", "Heimerdinger": "TOP", "Illaoi": "TOP", "Irelia": "TOP", "Jax": "TOP",
  "Jayce": "TOP", "K'Sante": "TOP", "Kayle": "TOP", "Kennen": "TOP", "Kled": "TOP",
  "Malphite": "TOP", "Mordekaiser": "TOP", "Nasus": "TOP", "Olaf": "TOP", "Ornn": "TOP",
  "Quinn": "TOP", "Renekton": "TOP", "Riven": "TOP", "Rumble": "TOP", "Sett": "TOP",
  "Shen": "TOP", "Singed": "TOP", "Sion": "TOP", "Tahm Kench": "TOP", "Teemo": "TOP",
  "Tryndamere": "TOP", "Urgot": "TOP", "Vayne": "TOP", "Vladimir": "TOP", "Volibear": "TOP",
  "Warwick": "TOP", "Yorick": "TOP", "Zac": "TOP", "Aurora": "TOP", "Gragas": "TOP",
  // JGL
  "Amumu": "JGL", "Bel'Veth": "JGL", "Brand": "JGL", "Briar": "JGL", "Diana": "JGL",
  "Ekko": "JGL", "Elise": "JGL", "Evelynn": "JGL", "Fiddlesticks": "JGL", "Graves": "JGL",
  "Hecarim": "JGL", "Ivern": "JGL", "Jarvan IV": "JGL", "Karthus": "JGL", "Kayn": "JGL",
  "Kha'Zix": "JGL", "Kindred": "JGL", "Lee Sin": "JGL", "Lillia": "JGL", "Maokai": "JGL",
  "Master Yi": "JGL", "Naafiri": "JGL", "Nidalee": "JGL", "Nocturne": "JGL", "Nunu & Willump": "JGL",
  "Pantheon": "JGL", "Poppy": "JGL", "Qiyana": "JGL", "Rammus": "JGL", "Rek'Sai": "JGL",
  "Rengar": "JGL", "Sejuani": "JGL", "Shaco": "JGL", "Shyvana": "JGL", "Skarner": "JGL",
  "Taliyah": "JGL", "Trundle": "JGL", "Udyr": "JGL", "Vi": "JGL", "Viego": "JGL",
  "Wukong": "JGL", "Xin Zhao": "JGL", "Zyra": "JGL", "Zed": "JGL", "Dr. Mundo": "TOP",
  // MID
  "Ahri": "MID", "Akali": "MID", "Akshan": "MID", "Anivia": "MID", "Annie": "MID",
  "Aurelion Sol": "MID", "Azir": "MID", "Cassiopeia": "MID", "Corki": "MID", "Fizz": "MID",
  "Galio": "MID", "Hwei": "MID", "Kassadin": "MID", "Katarina": "MID", "LeBlanc": "MID",
  "Lissandra": "MID", "Lux": "MID", "Malzahar": "MID", "Mel": "MID", "Neeko": "MID",
  "Orianna": "MID", "Ryze": "MID", "Smolder": "BOT", "Sylas": "MID", "Syndra": "MID",
  "Talon": "MID", "Tristana": "MID", "Twisted Fate": "MID", "Veigar": "MID", "Vel'Koz": "MID",
  "Vex": "MID", "Viktor": "MID", "Xerath": "MID", "Yasuo": "MID", "Yone": "MID",
  "Ziggs": "BOT", "Zoe": "MID", "Karma": "SUP", "Swain": "MID",
  // BOT
  "Aphelios": "BOT", "Ashe": "BOT", "Caitlyn": "BOT", "Draven": "BOT", "Ezreal": "BOT",
  "Jhin": "BOT", "Jinx": "BOT", "Kai'Sa": "BOT", "Kalista": "BOT", "Kog'Maw": "BOT",
  "Lucian": "BOT", "Miss Fortune": "BOT", "Nilah": "BOT", "Samira": "BOT", "Senna": "BOT",
  "Sivir": "BOT", "Twitch": "BOT", "Varus": "BOT", "Xayah": "BOT", "Yunara": "BOT", "Zeri": "BOT",
  // SUP
  "Alistar": "SUP", "Bard": "SUP", "Blitzcrank": "SUP", "Braum": "SUP", "Janna": "SUP",
  "Leona": "SUP", "Lulu": "SUP", "Milio": "SUP", "Morgana": "SUP", "Nami": "SUP",
  "Nautilus": "SUP", "Pyke": "SUP", "Rakan": "SUP", "Rell": "SUP", "Renata Glasc": "SUP",
  "Seraphine": "SUP", "Sona": "SUP", "Soraka": "SUP", "Taric": "SUP", "Thresh": "SUP",
  "Yuumi": "SUP", "Zilean": "SUP",
};

const CHAMP_DAMAGE = {
  // AP champions (default AD if unlisted)
  "Ahri": "AP", "Akali": "AP", "Anivia": "AP", "Annie": "AP", "Aurelion Sol": "AP",
  "Aurora": "AP", "Azir": "AP", "Bard": "AP", "Brand": "AP", "Cassiopeia": "AP",
  "Cho'Gath": "AP", "Diana": "AP", "Ekko": "AP", "Elise": "AP", "Evelynn": "AP",
  "Fiddlesticks": "AP", "Fizz": "AP", "Galio": "AP", "Gragas": "AP", "Gwen": "AP",
  "Heimerdinger": "AP", "Hwei": "AP", "Ivern": "AP", "Janna": "AP", "Karma": "AP",
  "Karthus": "AP", "Kassadin": "AP", "Katarina": "AP", "Kayle": "AP", "Kennen": "AP",
  "LeBlanc": "AP", "Lillia": "AP", "Lissandra": "AP", "Lulu": "AP", "Lux": "AP",
  "Malphite": "AP", "Malzahar": "AP", "Maokai": "AP", "Mel": "AP", "Milio": "AP",
  "Mordekaiser": "AP", "Morgana": "AP", "Nami": "AP", "Neeko": "AP", "Nidalee": "AP",
  "Nunu & Willump": "AP", "Orianna": "AP", "Ornn": "AP", "Renata Glasc": "AP",
  "Rumble": "AP", "Ryze": "AP", "Seraphine": "AP", "Singed": "AP", "Sona": "AP",
  "Soraka": "AP", "Swain": "AP", "Sylas": "AP", "Syndra": "AP", "Tahm Kench": "AP",
  "Taliyah": "AP", "Teemo": "AP", "Twisted Fate": "AP", "Veigar": "AP", "Vel'Koz": "AP",
  "Vex": "AP", "Viktor": "AP", "Vladimir": "AP", "Xerath": "AP", "Yuumi": "AP",
  "Zac": "AP", "Ziggs": "AP", "Zilean": "AP", "Zoe": "AP", "Zyra": "AP", "Corki": "MIX",
  "Kai'Sa": "MIX", "Kog'Maw": "MIX", "Varus": "MIX", "Jax": "MIX", "Yone": "MIX",
  "Volibear": "MIX", "Udyr": "MIX", "Shyvana": "MIX", "Smolder": "MIX",
};

const ENGAGE_CHAMPS = new Set([
  "Alistar", "Amumu", "Gnar", "Gragas", "Jarvan IV", "K'Sante", "Kennen", "Leona",
  "Lissandra", "Malphite", "Maokai", "Nautilus", "Neeko", "Nocturne", "Ornn", "Poppy",
  "Rakan", "Rell", "Sejuani", "Sion", "Skarner", "Vi", "Wukong", "Xin Zhao", "Zac", "Galio",
  "Ambessa", "Renekton", "Blitzcrank", "Thresh", "Pyke", "Bard", "Hecarim", "Diana",
]);

function parseCsv(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/).filter(Boolean);
  const headers = splitCsvLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitCsvLine(lines[i]);
    const obj = {};
    for (let j = 0; j < headers.length; j++) obj[headers[j]] = vals[j] ?? '';
    rows.push(obj);
  }
  return rows;
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function inferLeague(eventName) {
  if (!eventName) return 'OTHER';
  if (eventName.startsWith('LCK')) return 'LCK';
  if (eventName.startsWith('LEC')) return 'LEC';
  if (eventName.startsWith('LCS')) return 'LCS';
  if (eventName.startsWith('LTA North')) return 'LTA North';
  if (eventName.startsWith('LTA South')) return 'LTA South';
  if (eventName.startsWith('LTA Cross')) return 'LTA Cross';
  return eventName.split(' - ')[0] || 'OTHER';
}

function round1(v) {
  return Math.round(v * 10) / 10;
}
function round2(v) {
  return Math.round(v * 100) / 100;
}

/**
 * Stream a single GRID LoL .jsonl.zst series file.
 * Extracts:
 * - Final valid fullState per session (draftActions, team objectives, team macro stats, players)
 * - Early kill (< 14 min) spatial coordinates & objective timestamps
 */
async function processSeriesFile(seriesRow, validSessionsSet) {
  const filePath = path.join(DATA_DIR, seriesRow.file);
  if (!fs.existsSync(filePath)) return null;

  const rl = readline.createInterface({
    input: fs.createReadStream(filePath).pipe(zlib.createZstdDecompress()),
    crlfDelay: Infinity,
  });

  let sessionNum = 0;
  let lastFullBySession = new Map();
  // Per-session per-game early events: gameId -> { firstBloodSec, firstDragonSec, firstGrubSec, firstHeraldSec, firstTowerSec, firstBaronSec, earlyKills: [{teamId, side, x, y, sec}] }
  const gameEventsBySession = new Map();

  function getGameTracker(sess, gid) {
    let m = gameEventsBySession.get(sess);
    if (!m) {
      m = new Map();
      gameEventsBySession.set(sess, m);
    }
    let rec = m.get(gid);
    if (!rec) {
      rec = {
        firstBloodSec: null,
        firstBloodTeamId: null,
        firstDragonSec: null,
        firstDragonTeamId: null,
        firstGrubSec: null,
        firstGrubTeamId: null,
        firstHeraldSec: null,
        firstHeraldTeamId: null,
        firstTowerSec: null,
        firstTowerTeamId: null,
        firstBaronSec: null,
        firstBaronTeamId: null,
        earlyKills: [],
      };
      m.set(gid, rec);
    }
    return rec;
  }

  for await (const line of rl) {
    if (!line) continue;
    let env;
    try {
      env = JSON.parse(line);
    } catch {
      continue;
    }
    const seq = env.sequenceNumber;
    const events = env.events;
    if (!events || !events.length) continue;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const t = ev.type;
      if (t === 'grid-started-feed' || (seq === 1 && sessionNum === 0)) {
        if (t === 'grid-started-feed') sessionNum++;
        else if (sessionNum === 0) sessionNum = 1;
      }
      if (sessionNum === 0) sessionNum = 1;

      if (ev.includesFullState && ev.seriesState) {
        lastFullBySession.set(sessionNum, ev.seriesState);
      }

      // Fast filter on high-signal macro & spatial events
      if (
        t === 'player-killed-player' ||
        t === 'player-completed-slayDragon' ||
        t === 'player-completed-slayVoidGrub' ||
        t === 'player-completed-slayRiftHerald' ||
        t === 'player-completed-slayBaron' ||
        t === 'player-destroyed-tower'
      ) {
        const gState =
          ev.seriesState?.games?.[ev.seriesState.games.length - 1] ||
          ev.seriesStateDelta?.games?.[ev.seriesStateDelta.games.length - 1];
        const gid = gState?.id || 'unknown';
        const sec = gState?.clock?.currentSeconds;
        const actor = ev.actor?.state;
        const teamId = actor?.teamId ? String(actor.teamId) : null;
        if (!teamId || typeof sec !== 'number') continue;

        const tr = getGameTracker(sessionNum, gid);
        if (t === 'player-killed-player') {
          if (tr.firstBloodSec === null) {
            tr.firstBloodSec = sec;
            tr.firstBloodTeamId = teamId;
          }
          if (sec <= 840) {
            const pos = actor?.game?.position || actor?.position;
            if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
              tr.earlyKills.push({
                teamId,
                side: actor?.side || '',
                x: pos.x,
                y: pos.y,
                sec,
              });
            }
          }
        } else if (t === 'player-completed-slayDragon' && tr.firstDragonSec === null) {
          tr.firstDragonSec = sec;
          tr.firstDragonTeamId = teamId;
        } else if (t === 'player-completed-slayVoidGrub' && tr.firstGrubSec === null) {
          tr.firstGrubSec = sec;
          tr.firstGrubTeamId = teamId;
        } else if (t === 'player-completed-slayRiftHerald' && tr.firstHeraldSec === null) {
          tr.firstHeraldSec = sec;
          tr.firstHeraldTeamId = teamId;
        } else if (t === 'player-destroyed-tower' && tr.firstTowerSec === null) {
          tr.firstTowerSec = sec;
          tr.firstTowerTeamId = teamId;
        } else if (t === 'player-completed-slayBaron' && tr.firstBaronSec === null) {
          tr.firstBaronSec = sec;
          tr.firstBaronTeamId = teamId;
        }
      }
    }
  }

  // Pick valid sessions matching meta/games.csv
  const extractedGames = [];
  for (const [sess, state] of lastFullBySession.entries()) {
    if (state.valid === false) continue;
    const validKey = `${seriesRow.series_id}:${sess}`;
    if (validSessionsSet.size > 0 && !validSessionsSet.has(validKey)) continue;

    const games = state.games || [];
    const trackers = gameEventsBySession.get(sess) || new Map();

    for (let gi = 0; gi < games.length; gi++) {
      const gm = games[gi];
      if (!gm.finished || !gm.teams || gm.teams.length !== 2) continue;
      const tr = trackers.get(gm.id) || null;
      const durationSec = gm.clock?.currentSeconds || 0;
      const draftActions = (gm.draftActions || [])
        .slice()
        .sort((a, b) => (a.sequenceNumber || 0) - (b.sequenceNumber || 0))
        .map((da) => ({
          seq: da.sequenceNumber || 0,
          type: da.type, // 'ban' | 'pick'
          teamId: String(da.drafter?.id || ''),
          champ: da.draftable?.name || '',
        }))
        .filter((d) => d.champ);

      const teamsOut = gm.teams.map((tm) => {
        const objMap = {};
        for (const o of tm.objectives || []) {
          objMap[o.type] = { count: o.completionCount || 0, first: !!o.completedFirst };
        }
        const topPlates =
          (objMap.destroyTurretPlateTop1?.count || 0) + (objMap.destroyTurretPlateTop2?.count || 0);
        const midPlates =
          (objMap.destroyTurretPlateMid1?.count || 0) + (objMap.destroyTurretPlateMid2?.count || 0);
        const botPlates =
          (objMap.destroyTurretPlateBot1?.count || 0) + (objMap.destroyTurretPlateBot2?.count || 0);

        const players = (tm.players || []).map((pl) => ({
          id: String(pl.id),
          name: pl.name,
          champ: pl.character?.name || '',
          k: pl.kills || 0,
          d: pl.deaths || 0,
          a: pl.killAssistsGiven || 0,
          netWorth: pl.netWorth || 0,
          dmg: pl.damageDealt || 0,
          vision: pl.visionScore || 0,
        }));

        return {
          id: String(tm.id),
          name: tm.name,
          side: tm.side || 'blue',
          won: !!tm.won,
          kills: tm.kills || 0,
          deaths: tm.deaths || 0,
          netWorth: tm.netWorth || 0,
          moneyDiff: tm.moneyDifference || 0,
          dpm: tm.damagePerMinute || 0,
          gpm: tm.moneyPerMinute || 0,
          vspm: tm.visionScorePerMinute || 0,
          firstBlood: !!tm.firstKill || tr?.firstBloodTeamId === String(tm.id),
          voidGrubs: objMap.slayVoidGrub?.count || 0,
          firstGrub: !!objMap.slayVoidGrub?.first || tr?.firstGrubTeamId === String(tm.id),
          dragons: objMap.slayDragon?.count || 0,
          firstDragon: !!objMap.slayDragon?.first || tr?.firstDragonTeamId === String(tm.id),
          heralds: objMap.slayRiftHerald?.count || 0,
          firstHerald: !!objMap.slayRiftHerald?.first || tr?.firstHeraldTeamId === String(tm.id),
          barons: objMap.slayBaron?.count || 0,
          firstBaron: !!objMap.slayBaron?.first || tr?.firstBaronTeamId === String(tm.id),
          towers: objMap.destroyTower?.count || 0,
          firstTower: !!objMap.destroyTower?.first || tr?.firstTowerTeamId === String(tm.id),
          topPlates,
          midPlates,
          botPlates,
          topScuttles: objMap.slayRiftScuttlerTop?.count || 0,
          botScuttles: objMap.slayRiftScuttlerBot?.count || 0,
          players,
        };
      });

      extractedGames.push({
        seriesId: String(seriesRow.series_id),
        event: seriesRow.event,
        league: inferLeague(seriesRow.event),
        stage: seriesRow.stage,
        date: (seriesRow.scheduled_start || '').slice(0, 10),
        gameNumber: gm.sequenceNumber || gi + 1,
        gameId: gm.id,
        durationSec,
        draftActions,
        timings: tr
          ? {
              fb: tr.firstBloodSec,
              fd: tr.firstDragonSec,
              fg: tr.firstGrubSec,
              fh: tr.firstHeraldSec,
              ft: tr.firstTowerSec,
              fbaron: tr.firstBaronSec,
            }
          : {},
        earlyKills: tr ? tr.earlyKills : [],
        teams: teamsOut,
      });
    }
  }

  return extractedGames;
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let nextIdx = 0;
  let doneCount = 0;
  const startMs = Date.now();

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) return;
      results[idx] = await fn(items[idx]);
      doneCount++;
      if (doneCount % 100 === 0 || doneCount === items.length) {
        const elapsed = ((Date.now() - startMs) / 1000).toFixed(1);
        console.log(`[ETL] Processed ${doneCount}/${items.length} LoL series (${elapsed}s)`);
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

function buildAnalytics(allGames, seriesRows) {
  // 1. Infer canonical role for every player across all games
  const playerRoleVotes = new Map();
  const playerLatestTeam = new Map(); // playerId -> { date, teamId, teamName, name }

  for (const gm of allGames) {
    for (const tm of gm.teams) {
      for (const pl of tm.players) {
        if (!playerRoleVotes.has(pl.id)) {
          playerRoleVotes.set(pl.id, { TOP: 0, JGL: 0, MID: 0, BOT: 0, SUP: 0 });
        }
        const r = CHAMP_ROLE[pl.champ];
        if (r) playerRoleVotes.get(pl.id)[r]++;

        const prev = playerLatestTeam.get(pl.id);
        if (!prev || gm.date >= prev.date) {
          playerLatestTeam.set(pl.id, {
            date: gm.date,
            teamId: tm.id,
            teamName: tm.name,
            name: pl.name,
          });
        }
      }
    }
  }

  const playerRole = new Map();
  for (const [pid, votes] of playerRoleVotes.entries()) {
    let bestRole = 'MID';
    let bestCount = -1;
    for (const [role, cnt] of Object.entries(votes)) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestRole = role;
      }
    }
    playerRole.set(pid, bestRole);
  }

  // 2. Aggregate Team Macro Scouting Profiles, Player Pools, Spatial Density Bins (12x12), and Champion Meta
  const teamMap = new Map();
  const champMap = new Map();
  const leagueStats = new Map();
  const seriesById = new Map();

  function getTeam(id, name) {
    let t = teamMap.get(id);
    if (!t) {
      t = {
        id,
        name,
        leagues: new Set(),
        latestDate: '',
        games: 0,
        wins: 0,
        blueGames: 0,
        blueWins: 0,
        redGames: 0,
        redWins: 0,
        totalDuration: 0,
        totalKills: 0,
        totalDeaths: 0,
        totalDpm: 0,
        totalGpm: 0,
        totalVspm: 0,
        fbCount: 0,
        fgCount: 0,
        fdCount: 0,
        fhCount: 0,
        ftCount: 0,
        fbaronCount: 0,
        totalGrubs: 0,
        totalDragons: 0,
        totalBarons: 0,
        totalTowers: 0,
        topPlates: 0,
        midPlates: 0,
        botPlates: 0,
        topScuttles: 0,
        botScuttles: 0,
        fgTimes: [],
        fdTimes: [],
        ftTimes: [],
        fbTimes: [],
        seriesSet: new Set(),
        // 12x12 spatial density grids for early kills (<14m)
        blueKillBins: new Array(144).fill(0),
        redKillBins: new Array(144).fill(0),
        players: new Map(), // playerId -> stats
        bansByUs: new Map(),
        bansAgainstUs: new Map(),
        picksByGameNum: { 1: new Map(), 2: new Map(), 3: new Map(), 4: new Map(), 5: new Map() },
      };
      teamMap.set(id, t);
    }
    if (name && t.name !== name && name.length >= t.name.length) {
      // Keep canonical latest name later via latestDate
    }
    return t;
  }

  function getChamp(name) {
    let c = champMap.get(name);
    if (!c) {
      c = {
        name,
        role: CHAMP_ROLE[name] || 'MID',
        damage: CHAMP_DAMAGE[name] || 'AD',
        engage: ENGAGE_CHAMPS.has(name),
        picks: 0,
        wins: 0,
        bans: 0,
        bluePicks: 0,
        blueWins: 0,
        redPicks: 0,
        redWins: 0,
        byGameNum: [0, 0, 0, 0, 0], // G1..G5 pick counts
        byLeague: {},
        pairedWith: new Map(),
        playedAgainst: new Map(),
      };
      champMap.set(name, c);
    }
    return c;
  }

  for (const gm of allGames) {
    const lg = gm.league;
    if (!leagueStats.has(lg)) {
      leagueStats.set(lg, {
        league: lg,
        games: 0,
        blueWins: 0,
        totalDuration: 0,
        totalKills: 0,
        grubGames: 0,
        dragonGames: 0,
        seriesSet: new Set(),
      });
    }
    const ls = leagueStats.get(lg);
    ls.games++;
    ls.seriesSet.add(gm.seriesId);
    ls.totalDuration += gm.durationSec;

    if (!seriesById.has(gm.seriesId)) {
      seriesById.set(gm.seriesId, {
        seriesId: gm.seriesId,
        event: gm.event,
        league: gm.league,
        stage: gm.stage,
        date: gm.date,
        teams: gm.teams.map((x) => ({ id: x.id, name: x.name })),
        games: [],
      });
    }

    // Store compact game summary for series replay
    seriesById.get(gm.seriesId).games.push({
      gameNumber: gm.gameNumber,
      durationSec: gm.durationSec,
      winnerId: gm.teams.find((x) => x.won)?.id || '',
      blueTeamId: gm.teams.find((x) => x.side === 'blue')?.id || gm.teams[0].id,
      redTeamId: gm.teams.find((x) => x.side === 'red')?.id || gm.teams[1].id,
      draftActions: gm.draftActions,
      teams: gm.teams.map((tm) => ({
        id: tm.id,
        name: tm.name,
        side: tm.side,
        won: tm.won,
        kills: tm.kills,
        voidGrubs: tm.voidGrubs,
        dragons: tm.dragons,
        barons: tm.barons,
        towers: tm.towers,
        players: tm.players.map((p) => ({
          id: p.id,
          name: p.name,
          role: playerRole.get(p.id) || CHAMP_ROLE[p.champ] || 'MID',
          champ: p.champ,
          k: p.k,
          d: p.d,
          a: p.a,
        })),
      })),
    });

    // Draft bans tracking
    const teamIds = gm.teams.map((x) => x.id);
    for (const da of gm.draftActions) {
      if (da.type === 'ban') {
        const ch = getChamp(da.champ);
        ch.bans++;
        if (!ch.byLeague[lg]) ch.byLeague[lg] = { picks: 0, wins: 0, bans: 0 };
        ch.byLeague[lg].bans++;

        const actingTeam = gm.teams.find((x) => x.id === da.teamId);
        const otherTeam = gm.teams.find((x) => x.id !== da.teamId);
        if (actingTeam && otherTeam) {
          const tAct = getTeam(actingTeam.id, actingTeam.name);
          const tOth = getTeam(otherTeam.id, otherTeam.name);
          tAct.bansByUs.set(da.champ, (tAct.bansByUs.get(da.champ) || 0) + 1);
          tOth.bansAgainstUs.set(da.champ, (tOth.bansAgainstUs.get(da.champ) || 0) + 1);
        }
      }
    }

    // Spatial early kill bins
    for (const k of gm.earlyKills) {
      const tm = gm.teams.find((x) => x.id === k.teamId);
      if (!tm) continue;
      const tRec = getTeam(tm.id, tm.name);
      const bx = Math.max(0, Math.min(11, Math.floor((k.x / 15000) * 12)));
      const by = Math.max(0, Math.min(11, Math.floor(((k.y + 300) / 15000) * 12)));
      const idx = by * 12 + bx;
      if (tm.side === 'blue') tRec.blueKillBins[idx]++;
      else tRec.redKillBins[idx]++;
    }

    const gIdx = Math.min(4, Math.max(0, (gm.gameNumber || 1) - 1));

    for (let ti = 0; ti < 2; ti++) {
      const tm = gm.teams[ti];
      const opp = gm.teams[1 - ti];
      const t = getTeam(tm.id, tm.name);
      if (gm.date >= t.latestDate) {
        t.latestDate = gm.date;
        t.name = tm.name;
      }
      t.leagues.add(lg);
      t.seriesSet.add(gm.seriesId);
      t.games++;
      if (tm.won) t.wins++;
      if (tm.side === 'blue') {
        t.blueGames++;
        if (tm.won) {
          t.blueWins++;
          ls.blueWins++;
        }
      } else {
        t.redGames++;
        if (tm.won) t.redWins++;
      }

      t.totalDuration += gm.durationSec;
      t.totalKills += tm.kills;
      t.totalDeaths += tm.deaths;
      t.totalDpm += tm.dpm;
      t.totalGpm += tm.gpm;
      t.totalVspm += tm.vspm;
      ls.totalKills += tm.kills;

      if (tm.firstBlood) {
        t.fbCount++;
        if (gm.timings?.fb) t.fbTimes.push(gm.timings.fb);
      }
      if (tm.firstGrub) {
        t.fgCount++;
        if (gm.timings?.fg) t.fgTimes.push(gm.timings.fg);
      }
      if (tm.firstDragon) {
        t.fdCount++;
        if (gm.timings?.fd) t.fdTimes.push(gm.timings.fd);
      }
      if (tm.firstHerald) t.fhCount++;
      if (tm.firstTower) {
        t.ftCount++;
        if (gm.timings?.ft) t.ftTimes.push(gm.timings.ft);
      }
      if (tm.firstBaron) t.fbaronCount++;

      t.totalGrubs += tm.voidGrubs;
      t.totalDragons += tm.dragons;
      t.totalBarons += tm.barons;
      t.totalTowers += tm.towers;
      t.topPlates += tm.topPlates;
      t.midPlates += tm.midPlates;
      t.botPlates += tm.botPlates;
      t.topScuttles += tm.topScuttles;
      t.botScuttles += tm.botScuttles;

      // Players & champion synergies
      const teamChamps = tm.players.map((p) => p.champ).filter(Boolean);
      const oppChamps = opp.players.map((p) => p.champ).filter(Boolean);

      for (const pl of tm.players) {
        if (!pl.champ) continue;
        const ch = getChamp(pl.champ);
        ch.picks++;
        if (tm.won) ch.wins++;
        if (tm.side === 'blue') {
          ch.bluePicks++;
          if (tm.won) ch.blueWins++;
        } else {
          ch.redPicks++;
          if (tm.won) ch.redWins++;
        }
        ch.byGameNum[gIdx]++;
        if (!ch.byLeague[lg]) ch.byLeague[lg] = { picks: 0, wins: 0, bans: 0 };
        ch.byLeague[lg].picks++;
        if (tm.won) ch.byLeague[lg].wins++;

        // Synergy & matchup counters
        for (const ally of teamChamps) {
          if (ally === pl.champ) continue;
          const prev = ch.pairedWith.get(ally) || { g: 0, w: 0 };
          prev.g++;
          if (tm.won) prev.w++;
          ch.pairedWith.set(ally, prev);
        }
        for (const enemy of oppChamps) {
          const prev = ch.playedAgainst.get(enemy) || { g: 0, w: 0 };
          prev.g++;
          if (tm.won) prev.w++;
          ch.playedAgainst.set(enemy, prev);
        }

        // Team player pool
        let pr = t.players.get(pl.id);
        if (!pr) {
          pr = {
            id: pl.id,
            name: pl.name,
            role: playerRole.get(pl.id) || CHAMP_ROLE[pl.champ] || 'MID',
            games: 0,
            wins: 0,
            kills: 0,
            deaths: 0,
            assists: 0,
            dmg: 0,
            vision: 0,
            latestDate: gm.date,
            champs: new Map(),
          };
          t.players.set(pl.id, pr);
        }
        if (gm.date >= pr.latestDate) {
          pr.latestDate = gm.date;
          pr.name = pl.name;
        }
        pr.games++;
        if (tm.won) pr.wins++;
        pr.kills += pl.k;
        pr.deaths += pl.d;
        pr.assists += pl.a;
        pr.dmg += pl.dmg;
        pr.vision += pl.vision;

        const cp = pr.champs.get(pl.champ) || { name: pl.champ, games: 0, wins: 0, k: 0, d: 0, a: 0 };
        cp.games++;
        if (tm.won) cp.wins++;
        cp.k += pl.k;
        cp.d += pl.d;
        cp.a += pl.a;
        pr.champs.set(pl.champ, cp);
      }
    }
  }

  const totalValidGames = allGames.length;
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);

  // Format teams cleanly
  const roleOrder = { TOP: 0, JGL: 1, MID: 2, BOT: 3, SUP: 4 };
  const teamsFormatted = [];

  for (const t of teamMap.values()) {
    if (t.games < 3) continue;
    // Select primary 5-player roster (most recent / most games per role)
    const allPlayers = Array.from(t.players.values());
    const byRole = { TOP: [], JGL: [], MID: [], BOT: [], SUP: [] };
    for (const p of allPlayers) {
      if (byRole[p.role]) byRole[p.role].push(p);
    }
    const primaryRoster = [];
    for (const r of ['TOP', 'JGL', 'MID', 'BOT', 'SUP']) {
      // Score players by recency + games played so 2026 active starters surface first
      const cands = byRole[r].sort((a, b) => {
        const recA = a.latestDate >= '2026-01-01' ? 1000 : 0;
        const recB = b.latestDate >= '2026-01-01' ? 1000 : 0;
        return recB + b.games - (recA + a.games);
      });
      if (cands[0]) primaryRoster.push(cands[0]);
    }
    // Fallback if any role missing
    if (primaryRoster.length < 5) {
      for (const p of allPlayers.sort((a, b) => b.games - a.games)) {
        if (!primaryRoster.includes(p) && primaryRoster.length < 5) primaryRoster.push(p);
      }
    }
    primaryRoster.sort((a, b) => (roleOrder[a.role] ?? 9) - (roleOrder[b.role] ?? 9));

    const rosterOut = primaryRoster.map((p) => {
      const champList = Array.from(p.champs.values())
        .sort((a, b) => b.games - a.games || b.wins - a.wins)
        .slice(0, 14)
        .map((c) => ({
          name: c.name,
          games: c.games,
          wins: c.wins,
          wr: round1((c.wins / c.games) * 100),
          kda: round2((c.k + c.a) / Math.max(1, c.d)),
        }));
      const uniqueChamps = p.champs.size;
      const provenChamps = Array.from(p.champs.values()).filter((c) => c.games >= 2).length;
      const top3Share =
        p.games > 0
          ? round1(
              (champList.slice(0, 3).reduce((acc, c) => acc + c.games, 0) / p.games) * 100
            )
          : 0;
      const depthGrade =
        uniqueChamps >= 10 && top3Share <= 55
          ? 'S'
          : uniqueChamps >= 7 && top3Share <= 68
            ? 'A'
            : uniqueChamps >= 5
              ? 'B'
              : 'C';

      return {
        id: p.id,
        name: p.name,
        role: p.role,
        games: p.games,
        winRate: round1((p.wins / p.games) * 100),
        kda: round2((p.kills + p.assists) / Math.max(1, p.deaths)),
        uniqueChamps,
        provenChamps,
        top3Share,
        depthGrade,
        champs: champList,
      };
    });

    const g = t.games;
    const fgPct = round1((t.fgCount / g) * 100);
    const fdPct = round1((t.fdCount / g) * 100);
    const fhPct = round1((t.fhCount / g) * 100);
    const ftPct = round1((t.ftCount / g) * 100);
    const fbPct = round1((t.fbCount / g) * 100);
    const avgDurMin = round1(t.totalDuration / g / 60);
    const totalSidePlates = t.topPlates + t.botPlates;
    const topsidePlateShare = totalSidePlates > 0 ? round1((t.topPlates / totalSidePlates) * 100) : 50;

    // Generate authentic pro scouting archetype label
    const tags = [];
    if (fgPct >= 55 && topsidePlateShare >= 51) tags.push('Topside Grubs Prioritizer');
    else if (fdPct >= 55) tags.push('Botside Dragon Stacker');
    else tags.push('Balanced Split-Map Macro');

    if (avgDurMin <= 31.0) tags.push('Fast-Tempo Closer');
    else if (avgDurMin >= 33.5) tags.push('Late-Game Teamfighter');
    else tags.push('Mid-Game Skirmisher');

    if (ftPct >= 56) tags.push('High Siege Pressure');
    if (fbPct >= 55) tags.push('Aggressive Early Pathing');

    const topBansByUs = Array.from(t.bansByUs.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([champ, count]) => ({ champ, count, rate: round1((count / g) * 100) }));

    const topBansAgainstUs = Array.from(t.bansAgainstUs.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([champ, count]) => ({ champ, count, rate: round1((count / g) * 100) }));

    const leaguesArr = Array.from(t.leagues);
    const primaryLeague =
      leaguesArr.find((x) => x === 'LCS') ||
      leaguesArr.find((x) => x === 'LTA North') ||
      leaguesArr.find((x) => x === 'LCK') ||
      leaguesArr.find((x) => x === 'LEC') ||
      leaguesArr[0] ||
      'PRO';

    teamsFormatted.push({
      id: t.id,
      name: t.name,
      league: primaryLeague,
      leagues: leaguesArr,
      latestDate: t.latestDate,
      seriesCount: t.seriesSet.size,
      games: g,
      wins: t.wins,
      winRate: round1((t.wins / g) * 100),
      blueGames: t.blueGames,
      blueWinRate: t.blueGames ? round1((t.blueWins / t.blueGames) * 100) : 0,
      redGames: t.redGames,
      redWinRate: t.redGames ? round1((t.redWins / t.redGames) * 100) : 0,
      avgDurationMin: avgDurMin,
      killsPerGame: round1(t.totalKills / g),
      deathsPerGame: round1(t.totalDeaths / g),
      dpm: Math.round(t.totalDpm / g),
      gpm: Math.round(t.totalGpm / g),
      vspm: round2(t.totalVspm / g),
      macro: {
        firstBloodPct: fbPct,
        firstGrubPct: fgPct,
        firstDragonPct: fdPct,
        firstHeraldPct: fhPct,
        firstTowerPct: ftPct,
        firstBaronPct: round1((t.fbaronCount / g) * 100),
        avgGrubs: round2(t.totalGrubs / g),
        avgDragons: round2(t.totalDragons / g),
        avgBarons: round2(t.totalBarons / g),
        avgTowers: round2(t.totalTowers / g),
        topsidePlateShare,
        topScuttleShare:
          t.topScuttles + t.botScuttles > 0
            ? round1((t.topScuttles / (t.topScuttles + t.botScuttles)) * 100)
            : 50,
        avgFbSec: avg(t.fbTimes),
        avgFgSec: avg(t.fgTimes),
        avgFdSec: avg(t.fdTimes),
        avgFtSec: avg(t.ftTimes),
      },
      archetypes: tags,
      topBansByUs,
      topBansAgainstUs,
      roster: rosterOut,
      spatial: {
        gridSize: 12,
        blueEarlyKills: t.blueKillBins,
        redEarlyKills: t.redKillBins,
      },
    });
  }

  // Sort teams: Cloud9 Kia first, then by latestDate (2026 teams) & games played
  teamsFormatted.sort((a, b) => {
    if (a.id === '47351') return -1;
    if (b.id === '47351') return 1;
    return b.games - a.games;
  });

  // Format champions cleanly
  const championsFormatted = Array.from(champMap.values())
    .sort((a, b) => b.picks + b.bans - (a.picks + a.bans))
    .map((c) => {
      const topSynergies = Array.from(c.pairedWith.entries())
        .filter(([, s]) => s.g >= 5)
        .map(([name, s]) => ({ name, games: s.g, wr: round1((s.w / s.g) * 100) }))
        .sort((a, b) => b.wr - a.wr || b.games - a.games)
        .slice(0, 5);
      const topCounters = Array.from(c.playedAgainst.entries())
        .filter(([, s]) => s.g >= 5)
        .map(([name, s]) => ({
          name,
          games: s.g,
          // Opponent winrate vs this champ (high means `name` counters `c`)
          oppWr: round1(((s.g - s.w) / s.g) * 100),
          myWr: round1((s.w / s.g) * 100),
        }))
        .sort((a, b) => b.oppWr - a.oppWr)
        .slice(0, 5);

      const g12 = c.byGameNum[0] + c.byGameNum[1];
      const g345 = c.byGameNum[2] + c.byGameNum[3] + c.byGameNum[4];
      const fearlessShift = c.picks >= 6 ? round1((g345 / c.picks) * 100) : 0;

      return {
        name: c.name,
        role: c.role,
        damage: c.damage,
        engage: c.engage,
        picks: c.picks,
        wins: c.wins,
        bans: c.bans,
        presencePct: round1(((c.picks + c.bans) / Math.max(1, totalValidGames)) * 100),
        winRate: c.picks ? round1((c.wins / c.picks) * 100) : 0,
        bluePicks: c.bluePicks,
        blueWr: c.bluePicks ? round1((c.blueWins / c.bluePicks) * 100) : 0,
        redPicks: c.redPicks,
        redWr: c.redPicks ? round1((c.redWins / c.redPicks) * 100) : 0,
        byGameNum: c.byGameNum,
        fearlessLateShare: fearlessShift,
        g12Picks: g12,
        g345Picks: g345,
        byLeague: c.byLeague,
        synergies: topSynergies,
        counteredBy: topCounters,
      };
    });

  // Format leagues
  const leaguesFormatted = Array.from(leagueStats.values())
    .map((l) => ({
      league: l.league,
      series: l.seriesSet.size,
      games: l.games,
      blueWinRate: round1((l.blueWins / Math.max(1, l.games)) * 100),
      avgDurationMin: round1(l.totalDuration / Math.max(1, l.games) / 60),
      avgKillsPerGame: round1(l.totalKills / Math.max(1, l.games)),
    }))
    .sort((a, b) => b.games - a.games);

  // Curated Cloud9 Kia & major multi-game Fearless series summaries (compact aggregate draft histories for replay)
  const seriesFormatted = Array.from(seriesById.values())
    .filter((s) => s.games.length >= 2)
    .map((s) => ({
      ...s,
      games: s.games.sort((a, b) => a.gameNumber - b.gameNumber),
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const c9Replays = seriesFormatted
    .filter((s) => s.teams.some((t) => t.id === '47351') && s.games.length >= 3)
    .slice(0, 8);
  const topOtherReplays = seriesFormatted
    .filter((s) => !s.teams.some((t) => t.id === '47351') && s.games.length >= 4)
    .slice(0, 4);

  const metaSummary = {
    generatedAt: new Date().toISOString(),
    sourceCorpus: 'GRID Official LoL Esports Feed (2025–2026: LCK, LEC, LCS, LTA)',
    totalSeriesProcessed: seriesRows.length,
    totalValidGames,
    totalTeams: teamsFormatted.length,
    totalChampions: championsFormatted.length,
    leagueAverages: {
      blueWinRate: round1(
        (allGames.filter((g) => g.teams.some((tm) => tm.side === 'blue' && tm.won)).length /
          Math.max(1, totalValidGames)) *
          100
      ),
      avgDurationMin: round1(
        allGames.reduce((acc, g) => acc + g.durationSec, 0) / Math.max(1, totalValidGames) / 60
      ),
      firstGrubPct: 50,
      firstDragonPct: 50,
      firstTowerPct: 50,
      firstBloodPct: 50,
    },
  };

  return {
    full: {
      mode: 'local-full-corpus',
      meta: metaSummary,
      leagues: leaguesFormatted,
      teams: teamsFormatted,
      champions: championsFormatted,
      replays: seriesFormatted.slice(0, 80),
    },
    snapshot: {
      mode: 'aggregated-judge-demo',
      meta: metaSummary,
      leagues: leaguesFormatted,
      // Top 24 active pro teams (Cloud9 Kia + LCS/LTA/LEC/LCK powerhouses) — strictly aggregated averages
      teams: teamsFormatted.slice(0, 24),
      champions: championsFormatted,
      // Compact 12 Bo3/Bo5 pro Fearless series draft timelines (C9 + top Bo5s) for instant judge replay demo
      replays: [...c9Replays, ...topOtherReplays].map((s) => ({
        seriesId: s.seriesId,
        event: s.event,
        league: s.league,
        stage: s.stage,
        date: s.date,
        teams: s.teams,
        games: s.games.map((g) => ({
          gameNumber: g.gameNumber,
          durationSec: g.durationSec,
          winnerId: g.winnerId,
          blueTeamId: g.blueTeamId,
          redTeamId: g.redTeamId,
          blueBans: g.draftActions.filter((d) => d.type === 'ban' && d.teamId === g.blueTeamId).map((d) => d.champ),
          redBans: g.draftActions.filter((d) => d.type === 'ban' && d.teamId === g.redTeamId).map((d) => d.champ),
          bluePicks: g.draftActions.filter((d) => d.type === 'pick' && d.teamId === g.blueTeamId).map((d) => d.champ),
          redPicks: g.draftActions.filter((d) => d.type === 'pick' && d.teamId === g.redTeamId).map((d) => d.champ),
        })),
      })),
    },
  };
}

async function main() {
  const seriesCsv = path.join(DATA_DIR, 'lol', 'series.csv');
  const gamesCsv = path.join(DATA_DIR, 'meta', 'games.csv');
  if (!fs.existsSync(seriesCsv)) {
    console.error(`[ERROR] Official GRID dataset not found at: ${DATA_DIR}`);
    console.error('Set STL_DATA_DIR or clone stl-hackathon-2026-grid-starter beside this repo.');
    process.exit(1);
  }

  console.log(`[ETL] Reading official GRID LoL corpus from: ${DATA_DIR}`);
  const seriesRows = parseCsv(seriesCsv);

  // Build valid sessions lookup from meta/games.csv
  const validSessions = new Set();
  if (fs.existsSync(gamesCsv)) {
    const metaGames = parseCsv(gamesCsv);
    for (const mg of metaGames) {
      if (mg.title === 'lol' && mg.session_valid === 'True') {
        validSessions.add(`${mg.series_id}:${mg.session}`);
      }
    }
    console.log(`[ETL] Valid LoL sessions from meta/games.csv: ${validSessions.size}`);
  }

  const perSeries = await runPool(seriesRows, 8, (row) => processSeriesFile(row, validSessions));
  const allGames = [];
  for (const list of perSeries) {
    if (list && list.length) allGames.push(...list);
  }

  console.log(`[ETL] Extracted ${allGames.length} valid finished pro LoL games across ${seriesRows.length} series.`);

  const { full, snapshot } = buildAnalytics(allGames, seriesRows);

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(SNAPSHOT_OUT), { recursive: true });

  fs.writeFileSync(FULL_OUT, JSON.stringify(full), 'utf8');
  fs.writeFileSync(SNAPSHOT_OUT, JSON.stringify(snapshot), 'utf8');

  const fullKb = (fs.statSync(FULL_OUT).size / 1024).toFixed(1);
  const snapKb = (fs.statSync(SNAPSHOT_OUT).size / 1024).toFixed(1);
  console.log(`[ETL] Wrote gitignored local corpus cache: ${FULL_OUT} (${fullKb} KB)`);
  console.log(`[ETL] Wrote aggregated judge demo snapshot: ${SNAPSHOT_OUT} (${snapKb} KB)`);
  console.log(`[ETL] Top 5 teams:`, snapshot.teams.slice(0, 5).map((t) => `${t.name} (${t.games}g, ${t.winRate}% WR)`));
}

main().catch((err) => {
  console.error('[ETL] Fatal error:', err);
  process.exit(1);
});

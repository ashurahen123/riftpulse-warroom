import type {
  ChampionMeta,
  CompEvaluation,
  DraftRecommendation,
  DraftStep,
  GameDraftState,
  LockedChampionInfo,
  Role,
  RolePinchAlert,
  Side,
  TeamProfile,
} from '../types/warroom';

export const ROLES: Role[] = ['TOP', 'JGL', 'MID', 'BOT', 'SUP'];

/**
 * Standard 20-step League of Legends Pro Tournament Draft order:
 * Phase 1 Bans (6):  B1, R1, B2, R2, B3, R3
 * Phase 1 Picks (6): B1, R1, R2, B2, B3, R3
 * Phase 2 Bans (4):  R4, B4, R5, B5
 * Phase 2 Picks (4): R4, B4, B5, R5
 */
export const DRAFT_SEQUENCE: DraftStep[] = [
  { index: 0, phase: 1, side: 'blue', type: 'ban', slotIndex: 0, label: 'BB1' },
  { index: 1, phase: 1, side: 'red', type: 'ban', slotIndex: 0, label: 'RB1' },
  { index: 2, phase: 1, side: 'blue', type: 'ban', slotIndex: 1, label: 'BB2' },
  { index: 3, phase: 1, side: 'red', type: 'ban', slotIndex: 1, label: 'RB2' },
  { index: 4, phase: 1, side: 'blue', type: 'ban', slotIndex: 2, label: 'BB3' },
  { index: 5, phase: 1, side: 'red', type: 'ban', slotIndex: 2, label: 'RB3' },
  { index: 6, phase: 1, side: 'blue', type: 'pick', slotIndex: 0, label: 'B1' },
  { index: 7, phase: 1, side: 'red', type: 'pick', slotIndex: 0, label: 'R1' },
  { index: 8, phase: 1, side: 'red', type: 'pick', slotIndex: 1, label: 'R2' },
  { index: 9, phase: 1, side: 'blue', type: 'pick', slotIndex: 1, label: 'B2' },
  { index: 10, phase: 1, side: 'blue', type: 'pick', slotIndex: 2, label: 'B3' },
  { index: 11, phase: 1, side: 'red', type: 'pick', slotIndex: 2, label: 'R3' },
  { index: 12, phase: 2, side: 'red', type: 'ban', slotIndex: 3, label: 'RB4' },
  { index: 13, phase: 2, side: 'blue', type: 'ban', slotIndex: 3, label: 'BB4' },
  { index: 14, phase: 2, side: 'red', type: 'ban', slotIndex: 4, label: 'RB5' },
  { index: 15, phase: 2, side: 'blue', type: 'ban', slotIndex: 4, label: 'BB5' },
  { index: 16, phase: 2, side: 'red', type: 'pick', slotIndex: 3, label: 'R4' },
  { index: 17, phase: 2, side: 'blue', type: 'pick', slotIndex: 3, label: 'B4' },
  { index: 18, phase: 2, side: 'blue', type: 'pick', slotIndex: 4, label: 'B5' },
  { index: 19, phase: 2, side: 'red', type: 'pick', slotIndex: 4, label: 'R5' },
];

export function createEmptyGameDraft(
  gameNumber: number,
  blueTeamId: string,
  redTeamId: string
): GameDraftState {
  return {
    gameNumber,
    blueTeamId,
    redTeamId,
    blueBans: [null, null, null, null, null],
    redBans: [null, null, null, null, null],
    bluePicks: [null, null, null, null, null],
    redPicks: [null, null, null, null, null],
    stepIndex: 0,
    winnerId: null,
  };
}

export function createBo5Series(teamAId: string, teamBId: string): GameDraftState[] {
  return [1, 2, 3, 4, 5].map((gn) => {
    // Alternate sides by default (can be toggled per game by coach)
    const blueId = gn % 2 === 1 ? teamAId : teamBId;
    const redId = gn % 2 === 1 ? teamBId : teamAId;
    return createEmptyGameDraft(gn, blueId, redId);
  });
}

/**
 * Hard Fearless Draft Rule:
 * Any champion picked by EITHER team in Games 1..(currentGameIndex - 1) is permanently locked
 * out for the rest of the Best-of-5 series.
 */
export function getFearlessLockedMap(
  series: GameDraftState[],
  currentGameIndex: number
): Map<string, LockedChampionInfo> {
  const locked = new Map<string, LockedChampionInfo>();
  for (let i = 0; i < currentGameIndex && i < series.length; i++) {
    const gm = series[i];
    for (const champ of gm.bluePicks) {
      if (champ && !locked.has(champ)) {
        locked.set(champ, {
          champ,
          gameNumber: gm.gameNumber,
          teamId: gm.blueTeamId,
          side: 'blue',
        });
      }
    }
    for (const champ of gm.redPicks) {
      if (champ && !locked.has(champ)) {
        locked.set(champ, {
          champ,
          gameNumber: gm.gameNumber,
          teamId: gm.redTeamId,
          side: 'red',
        });
      }
    }
  }
  return locked;
}

export function getUnavailableInCurrentGame(
  series: GameDraftState[],
  currentGameIndex: number
): Set<string> {
  const locked = getFearlessLockedMap(series, currentGameIndex);
  const unavailable = new Set<string>(locked.keys());
  const gm = series[currentGameIndex];
  if (!gm) return unavailable;
  for (const c of [...gm.blueBans, ...gm.redBans, ...gm.bluePicks, ...gm.redPicks]) {
    if (c) unavailable.add(c);
  }
  return unavailable;
}

export function applyDraftAction(
  series: GameDraftState[],
  currentGameIndex: number,
  champName: string
): GameDraftState[] {
  const gm = series[currentGameIndex];
  if (!gm || gm.stepIndex >= DRAFT_SEQUENCE.length) return series;
  const unavailable = getUnavailableInCurrentGame(series, currentGameIndex);
  if (unavailable.has(champName)) return series;

  const step = DRAFT_SEQUENCE[gm.stepIndex];
  const updated: GameDraftState = {
    ...gm,
    blueBans: [...gm.blueBans],
    redBans: [...gm.redBans],
    bluePicks: [...gm.bluePicks],
    redPicks: [...gm.redPicks],
    stepIndex: gm.stepIndex + 1,
  };

  if (step.side === 'blue' && step.type === 'ban') updated.blueBans[step.slotIndex] = champName;
  else if (step.side === 'red' && step.type === 'ban') updated.redBans[step.slotIndex] = champName;
  else if (step.side === 'blue' && step.type === 'pick') updated.bluePicks[step.slotIndex] = champName;
  else if (step.side === 'red' && step.type === 'pick') updated.redPicks[step.slotIndex] = champName;

  return series.map((item, idx) => (idx === currentGameIndex ? updated : item));
}

export function undoDraftAction(
  series: GameDraftState[],
  currentGameIndex: number
): GameDraftState[] {
  const gm = series[currentGameIndex];
  if (!gm || gm.stepIndex <= 0) return series;
  const prevStep = DRAFT_SEQUENCE[gm.stepIndex - 1];
  const updated: GameDraftState = {
    ...gm,
    blueBans: [...gm.blueBans],
    redBans: [...gm.redBans],
    bluePicks: [...gm.bluePicks],
    redPicks: [...gm.redPicks],
    stepIndex: gm.stepIndex - 1,
  };
  if (prevStep.side === 'blue' && prevStep.type === 'ban') updated.blueBans[prevStep.slotIndex] = null;
  else if (prevStep.side === 'red' && prevStep.type === 'ban') updated.redBans[prevStep.slotIndex] = null;
  else if (prevStep.side === 'blue' && prevStep.type === 'pick') updated.bluePicks[prevStep.slotIndex] = null;
  else if (prevStep.side === 'red' && prevStep.type === 'pick') updated.redPicks[prevStep.slotIndex] = null;

  return series.map((item, idx) => (idx === currentGameIndex ? updated : item));
}

export function inferFilledRoles(
  picks: (string | null)[],
  champMap: Map<string, ChampionMeta>
): Set<Role> {
  const filled = new Set<Role>();
  for (const c of picks) {
    if (!c) continue;
    const meta = champMap.get(c);
    if (meta) filled.add(meta.role);
  }
  return filled;
}

/**
 * Computes real-time Role Pinch Alerts for both teams based on remaining proven picks.
 */
export function computeRolePinchAlerts(
  blueTeam: TeamProfile,
  redTeam: TeamProfile,
  series: GameDraftState[],
  currentGameIndex: number,
  champMap: Map<string, ChampionMeta>
): RolePinchAlert[] {
  const locked = getFearlessLockedMap(series, currentGameIndex);
  const gm = series[currentGameIndex];
  const currentBanned = new Set<string>(
    [...(gm?.blueBans || []), ...(gm?.redBans || [])].filter(Boolean) as string[]
  );
  const currentPicked = new Set<string>(
    [...(gm?.bluePicks || []), ...(gm?.redPicks || [])].filter(Boolean) as string[]
  );

  const blueFilled = inferFilledRoles(gm?.bluePicks || [], champMap);
  const redFilled = inferFilledRoles(gm?.redPicks || [], champMap);

  const alerts: RolePinchAlert[] = [];

  const analyzeSide = (team: TeamProfile, side: Side, filledRoles: Set<Role>) => {
    for (const player of team.roster) {
      if (filledRoles.has(player.role)) continue;
      // Proven picks = played >= 2 games (or top 4 played champs if small sample)
      const proven = player.champs.filter((c) => c.games >= 2);
      const basePool = proven.length >= 2 ? proven : player.champs.slice(0, 4);

      const remaining = basePool
        .filter((c) => !locked.has(c.name) && !currentBanned.has(c.name) && !currentPicked.has(c.name))
        .map((c) => c.name);
      const lockedCount = basePool.filter((c) => locked.has(c.name)).length;
      const bannedCount = basePool.filter((c) => currentBanned.has(c.name)).length;

      let severity: 'CRITICAL' | 'WARNING' | 'SAFE' = 'SAFE';
      let note = `${remaining.length} proven comfort picks still open`;
      if (remaining.length <= 1) {
        severity = 'CRITICAL';
        note =
          remaining.length === 0
            ? `0 proven picks left! Forced onto pocket/untested pick.`
            : `Last proven pick: ${remaining[0]} — prime pinch target!`;
      } else if (remaining.length === 2) {
        severity = 'WARNING';
        note = `Only 2 comfort picks open (${remaining.join(', ')}) — Phase 2 ban pinch ready.`;
      }

      if (severity !== 'SAFE') {
        alerts.push({
          side,
          teamName: team.name,
          playerName: player.name,
          role: player.role,
          remainingProven: remaining,
          lockedCount,
          bannedCount,
          severity,
          note,
        });
      }
    }
  };

  analyzeSide(blueTeam, 'blue', blueFilled);
  analyzeSide(redTeam, 'red', redFilled);

  return alerts.sort((a, b) => {
    const rank = { CRITICAL: 0, WARNING: 1, SAFE: 2 };
    return rank[a.severity] - rank[b.severity];
  });
}

/**
 * Computes ranked coach recommendations for the CURRENT active step (BAN or PICK)
 * using real GRID winrates, player comfort pools, synergies, counters, comp balance & Fearless value.
 */
export function computeDraftRecommendations(
  blueTeam: TeamProfile,
  redTeam: TeamProfile,
  series: GameDraftState[],
  currentGameIndex: number,
  champions: ChampionMeta[]
): DraftRecommendation[] {
  const gm = series[currentGameIndex];
  if (!gm || gm.stepIndex >= DRAFT_SEQUENCE.length) return [];

  const step = DRAFT_SEQUENCE[gm.stepIndex];
  const actingTeam = step.side === 'blue' ? blueTeam : redTeam;
  const enemyTeam = step.side === 'blue' ? redTeam : blueTeam;
  const unavailable = getUnavailableInCurrentGame(series, currentGameIndex);
  const champMap = new Map(champions.map((c) => [c.name, c]));

  const actingPicks = (step.side === 'blue' ? gm.bluePicks : gm.redPicks).filter(Boolean) as string[];
  const enemyPicks = (step.side === 'blue' ? gm.redPicks : gm.bluePicks).filter(Boolean) as string[];
  const actingFilled = inferFilledRoles(actingPicks, champMap);
  const enemyFilled = inferFilledRoles(enemyPicks, champMap);

  const recs: DraftRecommendation[] = [];

  if (step.type === 'ban') {
    // Score enemy champions to deny!
    const locked = getFearlessLockedMap(series, currentGameIndex);
    const enemyBanAgainst = new Map(enemyTeam.topBansAgainstUs.map((b) => [b.champ, b.rate]));

    for (const champ of champions) {
      if (unavailable.has(champ.name)) continue;
      if (enemyFilled.has(champ.role)) continue; // Don't waste ban on a role enemy already picked

      let score = champ.presencePct * 0.45 + (champ.winRate - 48) * 0.4;
      const reasons: string[] = [];
      let badge: DraftRecommendation['badge'] = 'TARGET BAN';
      let matchedPlayer: string | undefined;

      // Enemy player mastery check
      const enemyPlayer = enemyTeam.roster.find((p) => p.role === champ.role);
      if (enemyPlayer) {
        const mastery = enemyPlayer.champs.find((c) => c.name === champ.name);
        if (mastery) {
          score += mastery.games * 4.2 + (mastery.wr - 45) * 0.55;
          matchedPlayer = enemyPlayer.name;
          reasons.push(`${enemyPlayer.name}: ${mastery.games}g (${mastery.wr}% WR)`);

          // Role Pinch Multiplier!
          const provenOpen = enemyPlayer.champs
            .filter((c) => c.games >= 2)
            .filter((c) => !locked.has(c.name) && !unavailable.has(c.name));
          if (provenOpen.length <= 2) {
            score += 24;
            badge = 'PINCH BAN';
            reasons.unshift(`PINCH: 1 of ${provenOpen.length} proven ${enemyPlayer.role} picks left`);
          }
        }
      }

      const magnet = enemyBanAgainst.get(champ.name) || 0;
      if (magnet >= 18) {
        score += magnet * 0.45;
        reasons.push(`Banned vs ${enemyTeam.name} in ${magnet}% of games`);
      }

      // Check if it hard-counters our already-picked champions
      for (const ally of actingPicks) {
        const allyMeta = champMap.get(ally);
        const ctr = allyMeta?.counteredBy.find((x) => x.name === champ.name);
        if (ctr && ctr.oppWr >= 56) {
          score += (ctr.oppWr - 50) * 1.1;
          reasons.push(`Counters our ${ally} (${ctr.oppWr}% WR vs)`);
        }
      }

      if (reasons.length === 0 && champ.presencePct >= 25) {
        reasons.push(`High pro priority (${champ.presencePct}% P+B, ${champ.winRate}% WR)`);
      }

      if (reasons.length > 0) {
        recs.push({
          champ: champ.name,
          role: champ.role,
          score: Math.round(score),
          playerName: matchedPlayer,
          reasons: reasons.slice(0, 2),
          badge,
          globalWr: champ.winRate,
          presencePct: champ.presencePct,
        });
      }
    }
  } else {
    // PICK recommendation engine
    const currentAp = actingPicks.filter((c) => champMap.get(c)?.damage === 'AP').length;
    const currentAd = actingPicks.filter((c) => champMap.get(c)?.damage === 'AD').length;
    const currentEngage = actingPicks.filter((c) => champMap.get(c)?.engage).length;

    for (const champ of champions) {
      if (unavailable.has(champ.name)) continue;
      if (actingFilled.has(champ.role)) continue;

      const sideWr = step.side === 'blue' ? champ.blueWr : champ.redWr;
      let score = champ.presencePct * 0.35 + (sideWr || champ.winRate) * 0.35;
      const reasons: string[] = [];
      let badge: DraftRecommendation['badge'] = 'COMFORT LOCK';
      let matchedPlayer: string | undefined;

      // 1. Our roster player comfort
      const ourPlayer = actingTeam.roster.find((p) => p.role === champ.role);
      if (ourPlayer) {
        const mastery = ourPlayer.champs.find((c) => c.name === champ.name);
        if (mastery) {
          score += mastery.games * 3.8 + (mastery.wr - 46) * 0.65;
          matchedPlayer = ourPlayer.name;
          reasons.push(`${ourPlayer.name} comfort: ${mastery.games}g · ${mastery.wr}% WR`);
        }
      }

      // 2. Synergy with our drafted champions
      for (const ally of actingPicks) {
        const allyMeta = champMap.get(ally);
        const syn = allyMeta?.synergies.find((s) => s.name === champ.name);
        if (syn && syn.wr >= 54) {
          score += (syn.wr - 48) * 1.1;
          badge = 'SYNERGY';
          reasons.push(`Pairs w/ ${ally} (${syn.wr}% WR over ${syn.games}g)`);
        }
      }

      // 3. Counter against enemy drafted champions
      for (const enemy of enemyPicks) {
        const enemyMeta = champMap.get(enemy);
        const ctr = enemyMeta?.counteredBy.find((x) => x.name === champ.name);
        if (ctr && ctr.oppWr >= 55) {
          score += (ctr.oppWr - 48) * 1.3;
          badge = 'COUNTER PICK';
          reasons.push(`Counters ${enemy} (${ctr.oppWr}% WR in ${ctr.games}g)`);
        }
      }

      // 4. Comp balance heuristics
      if (actingPicks.length >= 2) {
        if (currentAp === 0 && champ.damage === 'AP') {
          score += 10;
          reasons.push('Fixes zero-AP damage profile');
        } else if (currentAd === 0 && champ.damage === 'AD') {
          score += 10;
          reasons.push('Balances physical damage threat');
        }
        if (currentEngage === 0 && champ.engage) {
          score += 11;
          reasons.push('Adds primary teamfight engage');
        }
      }

      // 5. Fearless Series Game-Depth bonus
      if (gm.gameNumber >= 3 && champ.fearlessLateShare >= 38) {
        score += 8;
        if (badge === 'COMFORT LOCK') badge = 'FEARLESS SAVE';
        reasons.push(`G3–G5 Fearless specialist (${champ.fearlessLateShare}% late-series picks)`);
      }

      if (reasons.length === 0 && champ.presencePct >= 20) {
        reasons.push(`Pro meta anchor (${champ.presencePct}% P+B · ${champ.winRate}% WR)`);
      }

      if (reasons.length > 0) {
        recs.push({
          champ: champ.name,
          role: champ.role,
          score: Math.round(score),
          playerName: matchedPlayer,
          reasons: reasons.slice(0, 2),
          badge,
          globalWr: champ.winRate,
          presencePct: champ.presencePct,
        });
      }
    }
  }

  return recs.sort((a, b) => b.score - a.score).slice(0, 6);
}

export function evaluateCompBalance(
  picks: (string | null)[],
  team: TeamProfile,
  champMap: Map<string, ChampionMeta>
): CompEvaluation {
  const active = picks.filter(Boolean) as string[];
  let apCount = 0;
  let adCount = 0;
  let mixCount = 0;
  let engageCount = 0;
  let comfortWrSum = 0;
  let comfortCnt = 0;

  for (const name of active) {
    const meta = champMap.get(name);
    if (!meta) continue;
    if (meta.damage === 'AP') apCount++;
    else if (meta.damage === 'AD') adCount++;
    else mixCount++;
    if (meta.engage) engageCount++;

    const pl = team.roster.find((p) => p.role === meta.role);
    const stat = pl?.champs.find((c) => c.name === name);
    if (stat) {
      comfortWrSum += stat.wr;
      comfortCnt++;
    } else {
      comfortWrSum += meta.winRate;
      comfortCnt++;
    }
  }

  const damageProfile: CompEvaluation['damageProfile'] =
    active.length < 3
      ? 'Incomplete'
      : apCount === 0 && mixCount === 0
        ? 'Heavy AD'
        : adCount === 0 && mixCount === 0
          ? 'Heavy AP'
          : 'Balanced';

  const engageStatus: CompEvaluation['engageStatus'] =
    engageCount >= 2 ? 'Strong Engage' : engageCount === 1 ? 'Light Engage' : 'No Hard Engage';

  const avgComfortWr = comfortCnt ? Math.round((comfortWrSum / comfortCnt) * 10) / 10 : 50;
  let edge = (avgComfortWr - 50) * 0.5;
  if (damageProfile === 'Balanced') edge += 2.5;
  else if (damageProfile !== 'Incomplete') edge -= 3;
  if (engageCount >= 2) edge += 2;
  else if (active.length >= 4 && engageCount === 0) edge -= 3.5;

  return {
    apCount,
    adCount,
    mixCount,
    engageCount,
    damageProfile,
    engageStatus,
    avgComfortWr,
    projectedEdge: Math.max(-15, Math.min(15, Math.round(edge * 10) / 10)),
  };
}

/**
 * Computes projected Fearless Pool Stress across Games 1..5 for a team.
 * Shows how many proven picks (>=2 pro games) remain open if 1.6 picks/role are burned per game.
 */
export function computeSeriesDepletionCurve(team: TeamProfile) {
  return [1, 2, 3, 4, 5].map((gameNum) => {
    const burnedPerRole = (gameNum - 1) * 1.45;
    let totalRemaining = 0;
    let criticalRoles = 0;
    for (const p of team.roster) {
      const rem = Math.max(0, Math.round((p.provenChamps - burnedPerRole) * 10) / 10);
      totalRemaining += rem;
      if (rem <= 1.5) criticalRoles++;
    }
    return {
      game: `G${gameNum}`,
      remainingProven: Math.round(totalRemaining),
      criticalRoles,
    };
  });
}

export function generateScoutingMarkdown(team: TeamProfile, opponent?: TeamProfile): string {
  const lines: string[] = [
    `# Pre-Match Macro Scouting Dossier — ${team.name}`,
    `> Source: Official GRID 2025–2026 Pro LoL Data (${team.league} · ${team.games} valid games · ${team.winRate}% WR)`,
    '',
    `## 1. Macro Identity & Objective DNA`,
    `- **Archetypes**: ${team.archetypes.join(' · ')}`,
    `- **Side Split**: Blue ${team.blueWinRate}% WR (${team.blueGames}g) | Red ${team.redWinRate}% WR (${team.redGames}g)`,
    `- **Pace**: Avg Duration **${team.avgDurationMin} min** | ${team.killsPerGame} kills / ${team.deathsPerGame} deaths per game`,
    `- **Objective Control**: First Voidgrub **${team.macro.firstGrubPct}%** · First Dragon **${team.macro.firstDragonPct}%** · First Herald **${team.macro.firstHeraldPct}%** · First Tower **${team.macro.firstTowerPct}%** · First Blood **${team.macro.firstBloodPct}%**`,
    `- **Early Lane Bias**: Topside Plate Share **${team.macro.topsidePlateShare}%** | Top Scuttle Share **${team.macro.topScuttleShare}%**`,
    '',
    `## 2. Draft Tendencies & Target Bans`,
    `- **Most Banned Against ${team.name}**: ${team.topBansAgainstUs.slice(0, 5).map((b) => `${b.champ} (${b.rate}%)`).join(', ') || 'N/A'}`,
    `- **${team.name}'s Own Top Bans**: ${team.topBansByUs.slice(0, 5).map((b) => `${b.champ} (${b.rate}%)`).join(', ') || 'N/A'}`,
    '',
    `## 3. Roster Champion Pools & Fearless Depth`,
    ...team.roster.map(
      (p) =>
        `- **${p.role} · ${p.name}** [Depth ${p.depthGrade} · ${p.uniqueChamps} unique / ${p.provenChamps} proven · Top-3 share ${p.top3Share}%]: ${p.champs
          .slice(0, 4)
          .map((c) => `${c.name} (${c.games}g ${c.wr}%)`)
          .join(', ')}`
    ),
  ];

  if (opponent) {
    const h2h = computeMatchupComparison(team, opponent);
    lines.push(
      '',
      `## 4. Head-to-Head Matchup Edge vs ${opponent.name}`,
      `- **First Voidgrub Delta**: ${h2h.firstGrubDelta >= 0 ? '+' : ''}${h2h.firstGrubDelta}% (${team.macro.firstGrubPct}% vs ${opponent.macro.firstGrubPct}%)`,
      `- **First Dragon Delta**: ${h2h.firstDragonDelta >= 0 ? '+' : ''}${h2h.firstDragonDelta}% (${team.macro.firstDragonPct}% vs ${opponent.macro.firstDragonPct}%)`,
      `- **First Turret Delta**: ${h2h.firstTowerDelta >= 0 ? '+' : ''}${h2h.firstTowerDelta}% (${team.macro.firstTowerPct}% vs ${opponent.macro.firstTowerPct}%)`,
      `- **Topside Plate Bias Delta**: ${h2h.topsideBiasDelta >= 0 ? '+' : ''}${h2h.topsideBiasDelta}%`,
      `- **Primary Fearless Pinch Target**: **${h2h.pinchTargetName}** (${h2h.pinchTargetRole} · Depth ${h2h.pinchTargetGrade} · ${h2h.pinchTargetProven} proven picks)`,
      ...h2h.callouts.map((c) => `- ${c}`)
    );
  }

  return lines.join('\n');
}

export interface MatchupComparison {
  teamAName: string;
  teamBName: string;
  firstGrubDelta: number;
  firstDragonDelta: number;
  firstTowerDelta: number;
  firstBloodDelta: number;
  blueWrDelta: number;
  redWrDelta: number;
  topsideBiasDelta: number;
  pinchTargetName: string;
  pinchTargetRole: Role;
  pinchTargetGrade: string;
  pinchTargetProven: number;
  callouts: string[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function computeMatchupComparison(
  teamA: TeamProfile,
  teamB: TeamProfile
): MatchupComparison {
  const firstGrubDelta = round1(teamA.macro.firstGrubPct - teamB.macro.firstGrubPct);
  const firstDragonDelta = round1(teamA.macro.firstDragonPct - teamB.macro.firstDragonPct);
  const firstTowerDelta = round1(teamA.macro.firstTowerPct - teamB.macro.firstTowerPct);
  const firstBloodDelta = round1(teamA.macro.firstBloodPct - teamB.macro.firstBloodPct);
  const blueWrDelta = round1(teamA.blueWinRate - teamB.blueWinRate);
  const redWrDelta = round1(teamA.redWinRate - teamB.redWinRate);
  const topsideBiasDelta = round1(teamA.macro.topsidePlateShare - teamB.macro.topsidePlateShare);

  const weakestOpp =
    teamB.roster
      .slice()
      .sort((a, b) => a.provenChamps - b.provenChamps || b.top3Share - a.top3Share)[0] ||
    teamB.roster[0];

  const callouts: string[] = [];
  if (firstGrubDelta >= 5) {
    callouts.push(`Contest 6:00 Voidgrubs aggressively — ${teamA.name} leads by +${firstGrubDelta}%.`);
  } else if (firstGrubDelta <= -5) {
    callouts.push(`Respect ${teamB.name}'s topside grub setups (${teamB.macro.firstGrubPct}%) or trade early Dragon.`);
  }
  if (firstDragonDelta >= 5) {
    callouts.push(`Stack early Dragons — ${teamA.name} holds a +${firstDragonDelta}% First Dragon advantage.`);
  } else if (firstDragonDelta <= -5) {
    callouts.push(`Prep botside wave priority at 5:00 — ${teamB.name} takes First Dragon ${teamB.macro.firstDragonPct}% of games.`);
  }
  if (weakestOpp) {
    callouts.push(
      `Game 3–5 Fearless Target: pinch ${teamB.name}'s ${weakestOpp.role} (${weakestOpp.name}, ${weakestOpp.provenChamps} proven picks, Grade ${weakestOpp.depthGrade}).`
    );
  }

  return {
    teamAName: teamA.name,
    teamBName: teamB.name,
    firstGrubDelta,
    firstDragonDelta,
    firstTowerDelta,
    firstBloodDelta,
    blueWrDelta,
    redWrDelta,
    topsideBiasDelta,
    pinchTargetName: weakestOpp?.name || 'N/A',
    pinchTargetRole: weakestOpp?.role || 'TOP',
    pinchTargetGrade: weakestOpp?.depthGrade || 'B',
    pinchTargetProven: weakestOpp?.provenChamps ?? 0,
    callouts,
  };
}

export function generateSeriesDraftMarkdown(
  series: GameDraftState[],
  teamMap: Map<string, TeamProfile>,
  alerts: RolePinchAlert[]
): string {
  const g1 = series[0];
  const nameA = (g1 && teamMap.get(g1.blueTeamId)?.name) || 'Team A';
  const nameB = (g1 && teamMap.get(g1.redTeamId)?.name) || 'Team B';

  const lines: string[] = [
    `# RiftPulse Bo5 Fearless Draft Series Plan — ${nameA} vs ${nameB}`,
    `> Exported from RiftPulse War Room (Hard Fearless Draft · Official GRID 2025–2026 Telemetry)`,
    '',
    `| Game | Blue Team | Red Team | Blue Bans | Red Bans | Blue Picks | Red Picks | Locked Prior |`,
    `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |`,
  ];

  series.forEach((gm, idx) => {
    const bName = teamMap.get(gm.blueTeamId)?.name || gm.blueTeamId;
    const rName = teamMap.get(gm.redTeamId)?.name || gm.redTeamId;
    const lockedCount = getFearlessLockedMap(series, idx).size;
    const fmt = (arr: (string | null)[]) => arr.filter(Boolean).join(', ') || '—';
    lines.push(
      `| **G${gm.gameNumber}** | ${bName} | ${rName} | ${fmt(gm.blueBans)} | ${fmt(gm.redBans)} | ${fmt(gm.bluePicks)} | ${fmt(gm.redPicks)} | ${lockedCount} |`
    );
  });

  if (alerts.length > 0) {
    lines.push('', `## Active Fearless Role-Pinch Alerts`);
    for (const a of alerts) {
      lines.push(
        `- **[${a.severity}] ${a.teamName} · ${a.role} (${a.playerName})**: ${a.note}`
      );
    }
  }

  return lines.join('\n');
}

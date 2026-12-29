// ============================================================================
// EU5 International Organizations (IOs)
// - Holy Roman Empire (Emperor, 7 Electors voting, Imperial Authority, Reforms)
// - Catholic Church (Pope, Curia Influence, Tithe, Blessings, Indulgences, Crusades)
// - Personal Unions, Trade Leagues (Hansa), Defensive Leagues & Coalitions
// ============================================================================

import type { GameState, InternationalOrganization } from '../../shared/types';
import type { IOActionType, SimCommand } from '../../shared/protocol';
import { calculateOpinion } from './diplomacy';
import {
  clamp,
  getOwnedLocations,
  makeId,
  pushNotification,
  type SystemCommandResult,
} from './utils';

// ----------------------------------------------------------------------------
// HRE Elector Voting & Imperial Authority
// ----------------------------------------------------------------------------

function updateHRE(state: GameState, hre: InternationalOrganization): void {
  // HRE dissolved historically in 1806 — never emit medieval imperial notifications in modern eras
  if (state.date.year >= 1806) {
    hre.authority = 0;
    return;
  }
  // Keep alive members only
  hre.memberIds = hre.memberIds.filter(
    (id) => Boolean(state.countries[id]) && getOwnedLocations(state, id).length > 0,
  );
  if (hre.electorIds) {
    hre.electorIds = hre.electorIds.filter((id) => hre.memberIds.includes(id));
  }

  // Elector voting logic
  const eligible = hre.memberIds.filter((id) => {
    const c = state.countries[id];
    return c && (c.religionId === 'catholic' || c.religionId === 'protestant');
  });

  const votes: Record<string, string> = {};
  const tally: Record<string, number> = {};

  for (const electorId of hre.electorIds ?? []) {
    let bestCand = hre.leaderId ?? eligible[0] ?? electorId;
    let bestScore = -9999;

    for (const candId of eligible) {
      const cand = state.countries[candId];
      if (!cand) continue;
      let score = calculateOpinion(state, electorId, candId);
      score += cand.prestige * 0.4;
      score += cand.legitimacy * 0.25;
      score += getOwnedLocations(state, candId).length * 4;
      if (candId === hre.leaderId) score += 25; // Incumbency advantage
      if (candId === electorId) score += 35; // Electors like backing themselves if strong
      if (score > bestScore) {
        bestScore = score;
        bestCand = candId;
      }
    }

    votes[electorId] = bestCand;
    tally[bestCand] = (tally[bestCand] ?? 0) + 1;
  }
  hre.electorVotes = votes;

  // Check if Emperor needs re-election (lost land or ruler aged past 72)
  const currentEmperor = hre.leaderId ? state.countries[hre.leaderId] : null;
  const emperorGone = !currentEmperor || getOwnedLocations(state, currentEmperor.id).length === 0;
  if (emperorGone && Object.keys(tally).length > 0) {
    let winner = Object.keys(tally)[0]!;
    for (const [cand, count] of Object.entries(tally)) {
      if (count > (tally[winner] ?? 0)) winner = cand;
    }
    hre.leaderId = winner;
    const emp = state.countries[winner];
    if (emp) {
      emp.rank = 'empire';
      emp.prestige = clamp(emp.prestige + 15, -100, 100);
      pushNotification(state, {
        title: `New Holy Roman Emperor: ${emp.name}`,
        body: `The Imperial Electors have crowned ${emp.ruler.name} of ${emp.name}!`,
        severity: 'info',
        countryId: winner,
      });
    }
  }

  // Monthly Imperial Authority growth
  const internalWars = Object.values(state.wars).filter(
    (w) => hre.memberIds.includes(w.attackerLeaderId) && hre.memberIds.includes(w.defenderLeaderId),
  ).length;
  const memberBonus = Math.min(0.25, hre.memberIds.length * 0.015);
  const reformBonus = hre.reforms.filter((r) => r.enacted).length * 0.04;
  const delta = 0.12 + memberBonus + reformBonus - internalWars * 0.12;
  hre.authority = clamp(hre.authority + delta, 0, 100);
}

// ----------------------------------------------------------------------------
// Catholic Church / Papacy
// ----------------------------------------------------------------------------

function updateCatholicChurch(state: GameState, church: InternationalOrganization): void {
  // Ensure all Catholic nations are tracked
  for (const country of Object.values(state.countries)) {
    if (country.religionId === 'catholic' && !church.memberIds.includes(country.id)) {
      church.memberIds.push(country.id);
      if (!country.ioIds.includes(church.id)) country.ioIds.push(church.id);
    }
  }
  church.memberIds = church.memberIds.filter(
    (id) => state.countries[id]?.religionId === 'catholic',
  );

  // Curia influence & Tithe treasury
  const schismActive = state.situations.western_schism?.active;
  const reformationActive = state.situations.reformation?.active;
  const delta = 0.35 - (schismActive ? 0.25 : 0) - (reformationActive ? 0.2 : 0);
  church.authority = clamp(church.authority + delta, 0, 100);
  church.treasury = (church.treasury ?? 200) + church.memberIds.length * 1.2;

  // Transfer small tithe to Papal States leader if present
  if (church.leaderId && state.countries[church.leaderId]) {
    state.countries[church.leaderId]!.treasury += church.memberIds.length * 0.4;
  }
}

// ----------------------------------------------------------------------------
// Trade Leagues, Defensive Leagues, Personal Unions & Coalitions
// ----------------------------------------------------------------------------

function updateOtherIO(state: GameState, io: InternationalOrganization): void {
  io.memberIds = io.memberIds.filter(
    (id) => Boolean(state.countries[id]) && getOwnedLocations(state, id).length > 0,
  );

  if (io.type === 'coalition' && io.targetCountryId) {
    const target = state.countries[io.targetCountryId];
    if (!target) {
      delete state.ios[io.id];
      return;
    }
    // Drop members whose antagonism cooled below 25
    io.memberIds = io.memberIds.filter((mId) => {
      const m = state.countries[mId];
      return m && (m.antagonismAgainst[io.targetCountryId!] ?? 0) >= 25;
    });
    if (io.memberIds.length < 2) {
      for (const m of Object.values(state.countries)) {
        m.ioIds = m.ioIds.filter((id) => id !== io.id);
      }
      delete state.ios[io.id];
    }
  } else if (io.type === 'trade_league') {
    io.authority = clamp(io.authority + 0.1, 0, 100);
  }
}

export function tickIOsMonthly(state: GameState): void {
  for (const io of Object.values(state.ios)) {
    if (io.type === 'hre') {
      updateHRE(state, io);
    } else if (io.type === 'catholic_church') {
      updateCatholicChurch(state, io);
    } else {
      updateOtherIO(state, io);
    }
  }
}

// ----------------------------------------------------------------------------
// IO Player Actions
// ----------------------------------------------------------------------------

export function performIOAction(
  state: GameState,
  countryId: string,
  ioId: string,
  action: IOActionType,
  targetId?: string,
): SystemCommandResult {
  const io = state.ios[ioId];
  const country = state.countries[countryId];
  if (!io || !country) {
    return { ok: false, message: 'International Organization not found.' };
  }

  switch (action) {
    case 'hre_pass_reform': {
      if (io.type !== 'hre' || io.leaderId !== countryId) {
        return { ok: false, message: 'Only the Holy Roman Emperor can pass Imperial Reforms.' };
      }
      const nextReform = io.reforms.find((r) => !r.enacted);
      if (!nextReform) {
        return { ok: false, message: 'All Imperial Reforms have already been enacted!' };
      }
      if (io.authority < nextReform.cost) {
        return {
          ok: false,
          message: `Need ${nextReform.cost} Imperial Authority (currently ${Math.floor(io.authority)}).`,
        };
      }
      io.authority -= nextReform.cost;
      nextReform.enacted = true;

      country.prestige = clamp(country.prestige + 15, -100, 100);
      country.modifiers.push({
        id: makeId(state, 'mod'),
        name: `Imperial Reform: ${nextReform.name}`,
        source: io.name,
        effects: { taxEfficiency: 0.05, diplomaticRep: 1, crownPower: 0.04 },
      });

      pushNotification(state, {
        title: `Imperial Reform Enacted: ${nextReform.name}`,
        body: `${country.name} passed ${nextReform.name} in the Diet of the Holy Roman Empire.`,
        severity: 'good',
        countryId,
      });
      return { ok: true, message: `Enacted ${nextReform.name}!`, soundHint: 'advance' };
    }

    case 'hre_improve_authority': {
      if (io.type !== 'hre') {
        return { ok: false, message: 'Only available in the Holy Roman Empire.' };
      }
      if (country.treasury < 75) {
        return { ok: false, message: 'Need 75 ducats to summon an Imperial Diet.' };
      }
      country.treasury -= 75;
      io.authority = clamp(io.authority + 10, 0, 100);
      return { ok: true, message: 'Summoned an Imperial Diet (+10 Imperial Authority).', soundHint: 'coin' };
    }

    case 'papacy_blessing': {
      if (io.type !== 'catholic_church' || country.religionId !== 'catholic') {
        return { ok: false, message: 'Only Catholic realms may petition for a Papal Blessing.' };
      }
      if (country.treasury < 45) {
        return { ok: false, message: 'Need 45 ducats for Papal Blessing offering.' };
      }
      country.treasury -= 45;
      country.legitimacy = clamp(country.legitimacy + 6, 0, 100);
      country.modifiers.push({
        id: makeId(state, 'mod'),
        name: 'Papal Blessing',
        source: 'Catholic Church',
        expiresYear: state.date.year + 10,
        effects: { morale: 0.08, diplomaticRep: 1 },
      });
      return { ok: true, message: 'Received Papal Blessing (+8% Morale, +6 Legitimacy)!', soundHint: 'peace' };
    }

    case 'papacy_indulgence': {
      if (io.type !== 'catholic_church' || country.religionId !== 'catholic') {
        return { ok: false, message: 'Only Catholic realms may purchase Indulgences.' };
      }
      if (country.treasury < 60) {
        return { ok: false, message: 'Need 60 ducats to buy Papal Indulgences.' };
      }
      country.treasury -= 60;
      country.stability = clamp(country.stability + 12, -100, 100);
      country.estates.clergy.satisfaction = clamp(country.estates.clergy.satisfaction + 10, 0, 100);
      io.treasury = (io.treasury ?? 0) + 60;
      return { ok: true, message: 'Purchased Indulgences (+12 Stability, +10 Clergy loyalty).', soundHint: 'coin' };
    }

    case 'papacy_crusade': {
      if (state.date.year >= 1700) {
        return { ok: false, message: 'Papal Crusades belong to earlier centuries.' };
      }
      if (io.type !== 'catholic_church' || country.religionId !== 'catholic') {
        return { ok: false, message: 'Only Catholic realms may call a Crusade.' };
      }
      if (io.authority < 25) {
        return { ok: false, message: 'Need at least 25 Curia Influence to proclaim a Crusade.' };
      }
      const target =
        (targetId && state.countries[targetId]) ||
        state.countries['ottomans'] ||
        state.countries['mamluks'] ||
        Object.values(state.countries).find((c) => state.religions[c.religionId]?.group !== 'christian');
      if (!target) {
        return { ok: false, message: 'No eligible Crusade target found.' };
      }

      io.authority = clamp(io.authority - 25, 0, 100);
      for (const mId of io.memberIds) {
        const m = state.countries[mId];
        if (!m) continue;
        m.casusBellis.push({
          id: makeId(state, 'cb'),
          type: 'holy_war',
          targetCountryId: target.id,
          label: `Crusade against ${target.name}`,
          expiresYear: state.date.year + 12,
          antagonismFactor: 0.5,
        });
      }
      country.modifiers.push({
        id: makeId(state, 'mod'),
        name: 'Crusading Zeal',
        source: 'Catholic Church',
        expiresYear: state.date.year + 10,
        effects: { morale: 0.12, manpowerModifier: 0.15 },
      });

      pushNotification(state, {
        title: `Crusade Proclaimed against ${target.name}!`,
        body: `All Catholic realms have been granted a Holy War Casus Belli against ${target.name}.`,
        severity: 'warning',
        countryId: target.id,
      });
      return { ok: true, message: `Proclaimed Crusade against ${target.name}!`, soundHint: 'war' };
    }

    case 'league_join': {
      if (io.memberIds.includes(countryId)) {
        return { ok: false, message: `Already a member of ${io.name}.` };
      }
      if (io.type === 'hre' || io.type === 'catholic_church') {
        return { ok: false, message: `Cannot freely join ${io.name}.` };
      }
      io.memberIds.push(countryId);
      if (!country.ioIds.includes(ioId)) country.ioIds.push(ioId);
      if (io.type === 'trade_league') {
        country.modifiers.push({
          id: makeId(state, 'mod'),
          name: `${io.name} Charter`,
          source: io.name,
          effects: { tradeEfficiency: 0.1 },
        });
      }
      return { ok: true, message: `Joined ${io.name}!`, soundHint: 'peace' };
    }

    case 'league_leave': {
      if (!io.memberIds.includes(countryId)) {
        return { ok: false, message: `Not a member of ${io.name}.` };
      }
      io.memberIds = io.memberIds.filter((id) => id !== countryId);
      country.ioIds = country.ioIds.filter((id) => id !== ioId);
      country.modifiers = country.modifiers.filter((m) => m.source !== io.name);
      return { ok: true, message: `Left ${io.name}.`, soundHint: 'click' };
    }
  }
}

export function handleIOCommand(
  state: GameState,
  countryId: string,
  cmd: SimCommand,
): SystemCommandResult | null {
  if (cmd.type === 'IO_ACTION') {
    return performIOAction(state, countryId, cmd.ioId, cmd.action, cmd.targetId);
  }
  return null;
}

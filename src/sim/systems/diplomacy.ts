// ============================================================================
// EU5 Diplomacy, Wars, Antagonism (AE), Coalitions & Peace Treaties
// ============================================================================

import type {
  CasusBelliType,
  GameState,
  GovernmentType,
  GreatPowerRank,
  InternationalOrganization,
  PeaceTreatyEvaluation,
  PeaceTreatyProposal,
  RebelFaction,
  SubjectState,
  War,
} from '../../shared/types';
import type {
  DiplomacyActionType,
  EspionageActionType,
  SimCommand,
} from '../../shared/protocol';
import {
  areAtWar,
  buildLocationsByCountry,
  clamp,
  dateToMonthIndex,
  getArmyStrength,
  getCountryModifierSum,
  getCountryWars,
  getOwnedLocations,
  isBorderingCountries,
  makeId,
  nextRandom,
  pushNotification,
  type SoundHint,
  type SystemCommandResult,
} from './utils';

// ----------------------------------------------------------------------------
// Opinion & Diplomatic Queries
// ----------------------------------------------------------------------------

export function calculateOpinion(
  state: GameState,
  fromId: string,
  toId: string,
): number {
  if (fromId === toId) return 200;
  const from = state.countries[fromId];
  const to = state.countries[toId];
  if (!from || !to) return 0;

  let opinion = from.relations[toId] ?? 0;

  // Religion
  const relFrom = state.religions[from.religionId];
  const relTo = state.religions[to.religionId];
  if (from.religionId === to.religionId) {
    opinion += 15;
  } else if (relFrom && relTo && relFrom.group === relTo.group) {
    opinion -= 10;
  } else {
    opinion -= 25;
  }

  // Culture
  if (from.primaryCultureId === to.primaryCultureId) {
    opinion += 12;
  } else {
    const cFrom = state.cultures[from.primaryCultureId];
    const cTo = state.cultures[to.primaryCultureId];
    if (cFrom && cTo && cFrom.group === cTo.group) {
      opinion += 6;
    }
  }

  // Diplomatic ties
  if (from.allies.includes(toId)) opinion += 40;
  if (from.royalMarriages.includes(toId)) opinion += 25;
  if (from.rivals.includes(toId) || to.rivals.includes(fromId)) opinion -= 75;
  if (from.embargoes.includes(toId) || to.embargoes.includes(fromId)) opinion -= 20;
  if (from.subjects.includes(toId) || from.overlordId === toId) opinion += 35;
  if (areAtWar(state, fromId, toId)) opinion -= 100;

  // Border friction if bordering and not allied/subject
  if (
    !from.allies.includes(toId) &&
    !from.subjects.includes(toId) &&
    from.overlordId !== toId &&
    isBorderingCountries(state, fromId, toId)
  ) {
    opinion -= 15;
  }

  // Antagonism (EU5 Aggressive Expansion)
  const ae = from.antagonismAgainst[toId] ?? 0;
  opinion -= Math.round(ae * 1.5);

  // Diplomatic reputation of target
  opinion += Math.round(getCountryModifierSum(state, toId, 'diplomaticRep') * 6);

  return clamp(Math.round(opinion), -200, 200);
}

export function hasActiveTruce(
  state: GameState,
  countryA: string,
  countryB: string,
): boolean {
  const c = state.countries[countryA];
  if (!c) return false;
  const expiry = c.truces[countryB];
  if (!expiry) return false;
  return expiry > dateToMonthIndex(state.date.year, state.date.month);
}

function adjustBaseRelations(
  state: GameState,
  aId: string,
  bId: string,
  delta: number,
  mutual = true,
): void {
  const a = state.countries[aId];
  const b = state.countries[bId];
  if (a) a.relations[bId] = clamp((a.relations[bId] ?? 0) + delta, -200, 200);
  if (mutual && b) b.relations[aId] = clamp((b.relations[aId] ?? 0) + delta, -200, 200);
}

// ----------------------------------------------------------------------------
// Diplomatic Actions
// ----------------------------------------------------------------------------

export function performDiplomacyAction(
  state: GameState,
  actorId: string,
  targetId: string,
  action: DiplomacyActionType,
): SystemCommandResult {
  if (actorId === targetId) {
    return { ok: false, message: 'Cannot target your own nation.' };
  }
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) {
    return { ok: false, message: 'Target nation not found.' };
  }

  if (actor.diplomats < 1 && action !== 'break_alliance' && action !== 'embargo') {
    return { ok: false, message: 'No available diplomats this month.' };
  }

  const opinion = calculateOpinion(state, targetId, actorId);

  switch (action) {
    case 'improve_relations': {
      actor.diplomats = Math.max(0, actor.diplomats - 1);
      const bonus = 1 + getCountryModifierSum(state, actorId, 'improveRelations');
      const gain = Math.round(20 * bonus);
      adjustBaseRelations(state, targetId, actorId, gain, false);
      adjustBaseRelations(state, actorId, targetId, Math.round(gain * 0.5), false);
      return {
        ok: true,
        message: `Diplomats improved ${target.name}'s opinion by +${gain}.`,
        soundHint: 'click',
      };
    }

    case 'ally': {
      if (actor.allies.includes(targetId)) {
        return { ok: false, message: `Already allied with ${target.name}.` };
      }
      if (areAtWar(state, actorId, targetId)) {
        return { ok: false, message: 'Cannot ally while at war.' };
      }
      if (actor.rivals.includes(targetId) || target.rivals.includes(actorId)) {
        return { ok: false, message: 'Rivals will never accept an alliance.' };
      }
      if (actor.allies.length >= 5) {
        return { ok: false, message: 'Maximum of 5 alliances reached.' };
      }
      const threshold = actor.royalMarriages.includes(targetId) ? 5 : 25;
      if (opinion < threshold) {
        return {
          ok: false,
          message: `${target.name} declines (Opinion ${opinion}, need at least ${threshold}).`,
        };
      }
      actor.diplomats = Math.max(0, actor.diplomats - 1);
      actor.allies.push(targetId);
      if (!target.allies.includes(actorId)) target.allies.push(actorId);
      adjustBaseRelations(state, actorId, targetId, 20, true);

      if (actorId === state.playerCountryId || targetId === state.playerCountryId) {
        pushNotification(state, {
          title: 'New Alliance Formed',
          body: `${actor.name} and ${target.name} have pledged mutual defense.`,
          severity: 'good',
          countryId: targetId,
        });
      }
      return { ok: true, message: `Formed alliance with ${target.name}!`, soundHint: 'peace' };
    }

    case 'break_alliance': {
      if (!actor.allies.includes(targetId)) {
        return { ok: false, message: `Not currently allied with ${target.name}.` };
      }
      actor.allies = actor.allies.filter((id) => id !== targetId);
      target.allies = target.allies.filter((id) => id !== actorId);
      adjustBaseRelations(state, actorId, targetId, -40, true);
      const truceUntil = dateToMonthIndex(state.date.year + 3, state.date.month);
      actor.truces[targetId] = truceUntil;
      target.truces[actorId] = truceUntil;
      return { ok: true, message: `Dissolved alliance with ${target.name}.`, soundHint: 'click' };
    }

    case 'royal_marriage': {
      const isMonarchyGov = (gov?: GovernmentType): boolean =>
        gov === undefined ||
        gov === 'feudal_monarchy' ||
        gov === 'absolute_monarchy' ||
        gov === 'constitutional_monarchy' ||
        gov === 'steppe_horde';
      const isRoyalEra =
        state.date.year < 1900 &&
        isMonarchyGov(actor.governmentType) &&
        isMonarchyGov(target.governmentType);

      if (actor.royalMarriages.includes(targetId)) {
        return {
          ok: false,
          message: isRoyalEra
            ? `Already have royal ties with ${target.name}.`
            : `Already have a Strategic Partnership with ${target.name}.`,
        };
      }
      if (isRoyalEra) {
        const rA = state.religions[actor.religionId];
        const rB = state.religions[target.religionId];
        if (rA && rB && rA.group !== rB.group) {
          return { ok: false, message: 'Royal marriages require the same religious group.' };
        }
      }
      if (opinion < -10) {
        return {
          ok: false,
          message: isRoyalEra
            ? `${target.name} refuses royal marriage (Opinion ${opinion}).`
            : `${target.name} declines a Strategic Partnership (Opinion ${opinion}).`,
        };
      }
      actor.diplomats = Math.max(0, actor.diplomats - 1);
      actor.royalMarriages.push(targetId);
      if (!target.royalMarriages.includes(actorId)) target.royalMarriages.push(actorId);
      actor.legitimacy = clamp(actor.legitimacy + 2, 0, 100);
      if (!isRoyalEra && actor.approvalRating !== undefined) {
        actor.approvalRating = clamp(actor.approvalRating + 2, 0, 100);
      }
      adjustBaseRelations(state, actorId, targetId, 20, true);
      if (actorId === state.playerCountryId || targetId === state.playerCountryId) {
        pushNotification(state, {
          title: isRoyalEra ? 'Royal Marriage Celebrated' : 'Strategic Partnership Signed',
          body: isRoyalEra
            ? `${actor.name} and ${target.name} cemented a dynastic union (+20 Relations).`
            : `${actor.name} and ${target.name} signed a bilateral Strategic Partnership (+20 Relations).`,
          severity: 'good',
          countryId: targetId,
        });
      }
      return {
        ok: true,
        message: isRoyalEra
          ? `Arranged royal marriage with ${target.name}.`
          : `Signed Strategic Partnership with ${target.name}.`,
        soundHint: 'peace',
      };
    }

    case 'rival': {
      if (actor.rivals.includes(targetId)) {
        actor.rivals = actor.rivals.filter((id) => id !== targetId);
        return { ok: true, message: `Removed ${target.name} as a rival.`, soundHint: 'click' };
      }
      if (actor.rivals.length >= 3) {
        return { ok: false, message: 'Maximum of 3 rivals allowed.' };
      }
      if (actor.allies.includes(targetId)) {
        return { ok: false, message: 'Break your alliance before declaring a rival.' };
      }
      actor.rivals.push(targetId);
      adjustBaseRelations(state, actorId, targetId, -50, true);
      return { ok: true, message: `Declared ${target.name} a rival!`, soundHint: 'war' };
    }

    case 'embargo': {
      if (actor.embargoes.includes(targetId)) {
        actor.embargoes = actor.embargoes.filter((id) => id !== targetId);
        return { ok: true, message: `Lifted trade embargo on ${target.name}.`, soundHint: 'click' };
      }
      actor.embargoes.push(targetId);
      adjustBaseRelations(state, targetId, actorId, -20, false);
      return { ok: true, message: `Embargoed merchants of ${target.name}.`, soundHint: 'click' };
    }

    case 'offer_vassalize': {
      if (target.overlordId) {
        return { ok: false, message: `${target.name} is already a subject.` };
      }
      if (!actor.allies.includes(targetId)) {
        return { ok: false, message: 'Must be allied first to offer peaceful vassalization.' };
      }
      const actorLocs = getOwnedLocations(state, actorId).length;
      const targetLocs = getOwnedLocations(state, targetId).length;
      if (opinion < 75 || actorLocs < Math.max(4, targetLocs * 2.5)) {
        return {
          ok: false,
          message: `${target.name} refuses vassalization (need Opinion >= 75 and far larger realm).`,
        };
      }
      actor.diplomats = Math.max(0, actor.diplomats - 1);
      target.overlordId = actorId;
      if (!actor.subjects.includes(targetId)) actor.subjects.push(targetId);
      return { ok: true, message: `${target.name} swore fealty as our vassal!`, soundHint: 'peace' };
    }

    case 'fabricate_cb': {
      return fabricateCasusBelli(state, actorId, targetId, 'conquest');
    }

    case 'insult': {
      actor.diplomats = Math.max(0, actor.diplomats - 1);
      actor.prestige = clamp(actor.prestige + 4, -100, 100);
      adjustBaseRelations(state, targetId, actorId, -35, false);
      target.casusBellis.push({
        id: makeId(state, 'cb'),
        type: 'humiliate',
        targetCountryId: actorId,
        label: `Diplomatic Insult against ${actor.name}`,
        expiresYear: state.date.year + 5,
        antagonismFactor: 0.5,
      });
      return { ok: true, message: `Sent a stinging diplomatic insult to ${target.name}!`, soundHint: 'click' };
    }

    case 'military_access': {
      if (actor.militaryAccess.includes(targetId)) {
        actor.militaryAccess = actor.militaryAccess.filter((id) => id !== targetId);
        return { ok: true, message: `Cancelled military access in ${target.name}.`, soundHint: 'click' };
      }
      if (opinion < -20) {
        return { ok: false, message: `${target.name} denies military access (Opinion ${opinion}).` };
      }
      actor.diplomats = Math.max(0, actor.diplomats - 1);
      actor.militaryAccess.push(targetId);
      return { ok: true, message: `Secured military access through ${target.name}.`, soundHint: 'click' };
    }
  }
}

// ----------------------------------------------------------------------------
// Unmistakable Casus Belli Fabrication, Espionage, Subjects & Rebels
// ----------------------------------------------------------------------------

export function fabricateCasusBelli(
  state: GameState,
  actorId: string,
  targetId: string,
  cbType: CasusBelliType = 'conquest',
  warGoalLocationId?: string,
): SystemCommandResult {
  if (actorId === targetId) {
    return { ok: false, message: 'Cannot fabricate a Casus Belli against yourself.' };
  }
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) {
    return { ok: false, message: 'Target nation not found.' };
  }

  const targetLocs = getOwnedLocations(state, targetId);
  if (targetLocs.length === 0) {
    return { ok: false, message: `${target.name} holds no land to claim.` };
  }

  const spy = actor.spyNetworks[targetId] ?? 0;
  const cost = spy >= 20 ? 0 : 20;
  if (cost > 0 && actor.treasury < cost) {
    return {
      ok: false,
      message: `Need 20 spy network or ${cost} ducats to fabricate a Casus Belli on ${target.name}.`,
    };
  }

  const explicitLoc =
    warGoalLocationId && state.locations[warGoalLocationId]?.ownerId === targetId
      ? state.locations[warGoalLocationId]
      : undefined;
  const borderingLoc = targetLocs.find((loc) =>
    loc.adjacentIds.some((adj) => state.locations[adj]?.ownerId === actorId),
  );
  const claimLoc = explicitLoc ?? borderingLoc ?? targetLocs[0]!;

  if (actor.diplomats >= 1) {
    actor.diplomats -= 1;
  }
  if (spy >= 20) {
    actor.spyNetworks[targetId] = spy - 20;
  } else {
    actor.treasury -= cost;
  }

  const aeMult =
    cbType === 'reconquest'
      ? 0.25
      : cbType === 'holy_war' || cbType === 'liberation'
        ? 0.65
        : cbType === 'humiliate'
          ? 0.5
          : 0.75;
  const wsMult = cbType === 'imperial' || cbType === 'colonial' ? 0.75 : 0.9;
  const label =
    cbType === 'conquest'
      ? `Conquest of ${claimLoc.name}`
      : cbType === 'border_clash'
        ? `Border Clash over ${claimLoc.name}`
        : cbType === 'humiliate'
          ? `Humiliate ${target.name}`
          : `${cbType.replace(/_/g, ' ')} against ${target.name}`;

  actor.casusBellis.push({
    id: makeId(state, 'cb'),
    type: cbType,
    targetCountryId: targetId,
    targetId,
    targetLocationId: claimLoc.id,
    warGoalLocationId: claimLoc.id,
    label,
    expiresYear: state.date.year + 15,
    antagonismFactor: aeMult,
    antagonismMult: aeMult,
    warScoreCostMult: wsMult,
  });
  adjustBaseRelations(state, targetId, actorId, -15, false);

  if (actorId === state.playerCountryId) {
    pushNotification(state, {
      title: `Casus Belli Fabricated`,
      body: `Forged "${label}" against ${target.name}. You may now Declare War without a stability penalty!`,
      severity: 'good',
      countryId: targetId,
      locationId: claimLoc.id,
    });
  }

  return {
    ok: true,
    message: `Fabricated ${label} against ${target.name}.`,
    soundHint: 'click',
  };
}

export function performEspionageAction(
  state: GameState,
  actorId: string,
  targetId: string,
  action: EspionageActionType,
): SystemCommandResult {
  if (actorId === targetId) return { ok: false, message: 'Cannot spy on your own realm.' };
  const actor = state.countries[actorId];
  const target = state.countries[targetId];
  if (!actor || !target) return { ok: false, message: 'Target nation not found.' };

  const spy = actor.spyNetworks[targetId] ?? 0;

  switch (action) {
    case 'build_spy_network': {
      const cost = 15;
      if (actor.treasury < cost) {
        return { ok: false, message: `Need ${cost} ducats to fund agents in ${target.name}.` };
      }
      actor.treasury -= cost;
      const next = clamp(spy + 25, 0, 100);
      actor.spyNetworks[targetId] = next;
      if (actorId === state.playerCountryId) {
        pushNotification(state, {
          title: 'Spy Network Expanded',
          body: `Espionage network in ${target.name} grew to ${next}/100.`,
          severity: 'info',
          countryId: targetId,
        });
      }
      return { ok: true, message: `Spy network in ${target.name}: ${next}/100.`, soundHint: 'click' };
    }

    case 'sabotage': {
      if (spy < 30) {
        return {
          ok: false,
          message: `Need 30 Spy Network in ${target.name} to Sabotage (currently ${Math.floor(spy)}).`,
        };
      }
      actor.spyNetworks[targetId] = spy - 30;
      target.stability = clamp(target.stability - 12, -100, 100);
      target.modifiers.push({
        id: makeId(state, 'sab'),
        name: 'Sabotaged Administration',
        source: `Espionage (${actor.name})`,
        expiresYear: state.date.year + 3,
        effects: { taxEfficiency: -0.15, morale: -0.08 },
      });
      adjustBaseRelations(state, targetId, actorId, -25, false);
      if (actorId === state.playerCountryId) {
        pushNotification(state, {
          title: `Sabotage in ${target.name}`,
          body: `Our agents disrupted ${target.name}'s treasury and garrisons (-12 Stability, -15% Tax for 3 years).`,
          severity: 'good',
          countryId: targetId,
        });
      }
      return { ok: true, message: `Sabotaged ${target.name}!`, soundHint: 'event' };
    }

    case 'support_rebels': {
      if (spy < 35) {
        return {
          ok: false,
          message: `Need 35 Spy Network in ${target.name} to Support Rebels (currently ${Math.floor(spy)}).`,
        };
      }
      if (actor.treasury < 40) {
        return { ok: false, message: 'Need 40 ducats to arm dissidents.' };
      }
      actor.spyNetworks[targetId] = spy - 35;
      actor.treasury -= 40;
      if (!state.rebelFactions) state.rebelFactions = [];
      const existing = state.rebelFactions.find((f) => f.countryId === targetId);
      if (existing) {
        existing.progress = clamp(existing.progress + 35, 0, 100);
      } else {
        const tLocs = getOwnedLocations(state, targetId);
        state.rebelFactions.push({
          id: makeId(state, 'reb'),
          countryId: targetId,
          name: `${target.adjective} Separatists`,
          type: 'separatist',
          progress: 45,
          strength: Math.max(1500, tLocs.length * 450),
          targetLocationIds: tLocs.slice(0, 3).map((l) => l.id),
        });
      }
      adjustBaseRelations(state, targetId, actorId, -30, false);
      return { ok: true, message: `Funded rebels inside ${target.name}!`, soundHint: 'event' };
    }

    case 'steal_maps': {
      if (spy < 25) {
        return {
          ok: false,
          message: `Need 25 Spy Network in ${target.name} to Steal Maps (currently ${Math.floor(spy)}).`,
        };
      }
      actor.spyNetworks[targetId] = spy - 25;
      for (const loc of Object.values(state.locations)) {
        if (loc.ownerId === targetId || loc.isColonizable) {
          loc.isTerraIncognita = false;
        }
      }
      actor.researchProgress = clamp(actor.researchProgress + 10, 0, 99);
      return {
        ok: true,
        message: `Stole nautical charts & maps from ${target.name} (+10% Research Progress)!`,
        soundHint: 'advance',
      };
    }
  }
}

export function ensureSubjectState(
  state: GameState,
  overlordId: string,
  subjectId: string,
): SubjectState | null {
  const overlord = state.countries[overlordId];
  const subject = state.countries[subjectId];
  if (!overlord || !subject) return null;
  if (!overlord.subjectStates) overlord.subjectStates = {};
  if (!overlord.subjectStates[subjectId]) {
    overlord.subjectStates[subjectId] = {
      subjectCountryId: subjectId,
      overlordCountryId: overlordId,
      type: 'vassal',
      libertyDesire: 20,
      annexProgress: 0,
      isAnnexing: false,
    };
  }
  return overlord.subjectStates[subjectId]!;
}

export function annexSubject(
  state: GameState,
  overlordId: string,
  subjectCountryId: string,
  cancel = false,
): SystemCommandResult {
  const overlord = state.countries[overlordId];
  const subject = state.countries[subjectCountryId];
  if (!overlord || !subject) return { ok: false, message: 'Subject nation not found.' };
  if (!overlord.subjects.includes(subjectCountryId) && subject.overlordId !== overlordId) {
    return { ok: false, message: `${subject.name} is not your subject.` };
  }

  const subState = ensureSubjectState(state, overlordId, subjectCountryId)!;
  if (cancel) {
    subState.isAnnexing = false;
    return { ok: true, message: `Halted diplomatic annexation of ${subject.name}.`, soundHint: 'click' };
  }

  if (subState.libertyDesire >= 50) {
    return {
      ok: false,
      message: `${subject.name} is too rebellious to annex (Liberty Desire ${Math.round(subState.libertyDesire)}% >= 50%).`,
    };
  }

  subState.isAnnexing = true;
  if (overlordId === state.playerCountryId) {
    pushNotification(state, {
      title: `Annexation Begun: ${subject.name}`,
      body: `Diplomats are integrating ${subject.name} into ${overlord.name} (+8%/month while Liberty Desire < 50%).`,
      severity: 'info',
      countryId: subjectCountryId,
    });
  }
  return { ok: true, message: `Began integrating ${subject.name}!`, soundHint: 'click' };
}

export function suppressRebels(
  state: GameState,
  countryId: string,
  factionId: string,
  method: 'harsh' | 'concede',
): SystemCommandResult {
  const country = state.countries[countryId];
  if (!country || !state.rebelFactions) {
    return { ok: false, message: 'Rebel faction not found.' };
  }
  const idx = state.rebelFactions.findIndex(
    (f) => f.id === factionId && f.countryId === countryId,
  );
  if (idx === -1) return { ok: false, message: 'Rebel faction not found.' };
  const faction = state.rebelFactions[idx]!;

  if (method === 'harsh') {
    if (country.treasury < 35) {
      return { ok: false, message: 'Need 35 ducats for Harsh Treatment.' };
    }
    country.treasury -= 35;
    country.manpower = Math.max(0, country.manpower - 350);
    faction.progress = Math.max(0, faction.progress - 45);
    if (faction.progress <= 0) {
      state.rebelFactions.splice(idx, 1);
      return { ok: true, message: `Crushed ${faction.name}!`, soundHint: 'battle' };
    }
    return {
      ok: true,
      message: `Suppressed ${faction.name} (Progress reduced to ${Math.round(faction.progress)}%).`,
      soundHint: 'click',
    };
  }

  // Concede demands
  country.prestige = clamp(country.prestige - 8, -100, 100);
  country.crownPower = clamp(country.crownPower - 5, 0, 100);
  for (const locId of faction.targetLocationIds) {
    const loc = state.locations[locId];
    if (loc && loc.ownerId === countryId) {
      loc.control = Math.max(15, loc.control - 12);
    }
  }
  state.rebelFactions.splice(idx, 1);
  return {
    ok: true,
    message: `Conceded local autonomy to appease ${faction.name}.`,
    soundHint: 'peace',
  };
}

export function recalculateGreatPowerRanks(state: GameState): void {
  const ownedCounts: Record<string, number> = {};
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea && loc.ownerId) {
      ownedCounts[loc.ownerId] = (ownedCounts[loc.ownerId] ?? 0) + 1;
    }
  }
  const spaceCounts: Record<string, number> = {};
  if (state.spaceBodies) {
    for (const body of Object.values(state.spaceBodies)) {
      if (body.ownerId) {
        spaceCounts[body.ownerId] = (spaceCounts[body.ownerId] ?? 0) + 1;
      }
    }
  }
  const fieldStr: Record<string, number> = {};
  for (const army of Object.values(state.armies)) {
    fieldStr[army.ownerId] = (fieldStr[army.ownerId] ?? 0) + getArmyStrength(army);
  }

  const scored: Array<{ countryId: string; score: number }> = [];
  for (const country of Object.values(state.countries)) {
    const locs = ownedCounts[country.id] ?? 0;
    const sp = spaceCounts[country.id] ?? 0;
    if (locs === 0 && sp === 0) {
      country.greatPowerScore = 0;
      country.greatPowerRank = undefined;
      continue;
    }
    const score = Math.round(
      locs * 14 +
        country.totalPopulation / 4500 +
        Math.max(0, country.treasury) / 80 +
        (fieldStr[country.id] ?? 0) / 400 +
        country.researchedAdvanceIds.length * 14 +
        country.embracedInstitutionIds.length * 28 +
        country.subjects.length * 25 +
        sp * 140 +
        Math.min(200, (country.nuclearStockpile ?? 0) * 0.25) +
        (country.carrierCount ?? 0) * 18 +
        Math.max(0, country.prestige) * 0.6,
    );
    country.greatPowerScore = score;
    country.greatPowerRank = undefined;
    scored.push({ countryId: country.id, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const top8: GreatPowerRank[] = scored.slice(0, 8).map((entry, idx) => {
    const rank = idx + 1;
    const isHegemon =
      rank === 1 && scored.length > 1 && entry.score >= (scored[1]?.score ?? 0) * 1.4;
    const c = state.countries[entry.countryId];
    if (c) c.greatPowerRank = rank;
    return {
      rank,
      countryId: entry.countryId,
      score: entry.score,
      isHegemon,
    };
  });
  state.greatPowerRanks = top8;
}

// ----------------------------------------------------------------------------
// War Declaration & Ally Call-to-Arms
// ----------------------------------------------------------------------------

export function declareWar(
  state: GameState,
  attackerId: string,
  targetId: string,
  cbType: CasusBelliType,
  warGoalLocationId?: string,
  callAllies = true,
  cbId?: string,
): SystemCommandResult {
  const attacker = state.countries[attackerId];
  const defender = state.countries[targetId];
  if (!attacker || !defender) return { ok: false, message: 'Invalid war participants.' };
  if (attackerId === targetId) return { ok: false, message: 'Cannot declare war on yourself.' };
  if (areAtWar(state, attackerId, targetId)) {
    return { ok: false, message: `Already at war with ${defender.name}.` };
  }
  if (attacker.allies.includes(targetId)) {
    return {
      ok: false,
      message: `Cannot declare war on ally ${defender.name} — Break Alliance first.`,
    };
  }
  if (hasActiveTruce(state, attackerId, targetId)) {
    const expiryMonth = attacker.truces[targetId] ?? 0;
    const expiryYear = Math.floor(expiryMonth / 12);
    return {
      ok: false,
      message: `Active truce prevents declaring war on ${defender.name} until ${expiryYear}.`,
    };
  }
  if (attacker.overlordId === targetId) {
    // Allow independence war by clearing overlord
    attacker.overlordId = null;
    defender.subjects = defender.subjects.filter((id) => id !== attackerId);
  }

  // Check if attacker holds a matching CB (preferring explicit cbId)
  const matchingCb =
    (cbId
      ? attacker.casusBellis.find(
          (cb) => cb.id === cbId && (cb.targetCountryId === targetId || cb.targetId === targetId),
        )
      : undefined) ??
    attacker.casusBellis.find(
      (cb) => (cb.targetCountryId === targetId || cb.targetId === targetId) && cb.type === cbType,
    );

  const isNoCb = !matchingCb;
  if (isNoCb) {
    // No-CB war penalty (EU5 authentic, explicit!)
    attacker.stability = clamp(attacker.stability - 18, -100, 100);
    addAntagonismPulse(state, attackerId, targetId, 14);
  }

  // Pick war goal location
  const defenderLocs = getOwnedLocations(state, targetId);
  const goalLocId =
    warGoalLocationId ??
    matchingCb?.warGoalLocationId ??
    matchingCb?.targetLocationId ??
    defenderLocs.find((l) => l.adjacentIds.some((a) => state.locations[a]?.ownerId === attackerId))?.id ??
    defender.capitalLocationId;

  const attackers = new Set<string>([attackerId]);
  const defenders = new Set<string>([targetId]);

  // Overlord defends subjects
  if (defender.overlordId && state.countries[defender.overlordId]) {
    defenders.add(defender.overlordId);
  }
  // Subjects join overlords
  for (const s of attacker.subjects) if (state.countries[s]) attackers.add(s);
  for (const s of defender.subjects) if (state.countries[s]) defenders.add(s);

  // HRE Emperor defends HRE members attacked by outsiders!
  for (const io of Object.values(state.ios)) {
    if (
      io.type === 'hre' &&
      io.leaderId &&
      io.memberIds.includes(targetId) &&
      !io.memberIds.includes(attackerId) &&
      io.leaderId !== attackerId
    ) {
      defenders.add(io.leaderId);
    }
    if (
      io.type === 'coalition' &&
      io.targetCountryId === attackerId &&
      io.memberIds.includes(targetId)
    ) {
      for (const m of io.memberIds) if (state.countries[m]) defenders.add(m);
    }
    if (io.type === 'defensive_league' && io.memberIds.includes(targetId)) {
      for (const m of io.memberIds) {
        if (state.countries[m] && m !== attackerId) defenders.add(m);
      }
    }
  }

  // Defensive call-to-arms for defender's allies
  for (const allyId of defender.allies) {
    if (allyId === attackerId || attackers.has(allyId)) continue;
    const ally = state.countries[allyId];
    if (!ally) continue;
    if (ally.warExhaustion < 12 && calculateOpinion(state, allyId, targetId) > -20) {
      defenders.add(allyId);
    }
  }

  // Offensive call-to-arms for attacker's allies
  if (callAllies) {
    for (const allyId of attacker.allies) {
      if (allyId === targetId || defenders.has(allyId)) continue;
      const ally = state.countries[allyId];
      if (!ally) continue;
      if (
        ally.warExhaustion < 8 &&
        !hasActiveTruce(state, allyId, targetId) &&
        calculateOpinion(state, allyId, attackerId) >= 20
      ) {
        attackers.add(allyId);
      }
    }
  }

  // Break alliances/marriages/access between opposing sides
  for (const aId of attackers) {
    const a = state.countries[aId];
    if (!a) continue;
    for (const dId of defenders) {
      const d = state.countries[dId];
      if (!d) continue;
      a.allies = a.allies.filter((id) => id !== dId);
      d.allies = d.allies.filter((id) => id !== aId);
      a.royalMarriages = a.royalMarriages.filter((id) => id !== dId);
      d.royalMarriages = d.royalMarriages.filter((id) => id !== aId);
      adjustBaseRelations(state, aId, dId, -50, true);
    }
  }

  const goalName = state.locations[goalLocId]?.name ?? defender.name;
  const warId = makeId(state, 'war');
  const war: War = {
    id: warId,
    name: `${attacker.adjective}–${defender.adjective} War for ${goalName}`,
    casusBelliType: cbType,
    warGoalLocationId: goalLocId,
    startDate: { ...state.date },
    attackerLeaderId: attackerId,
    defenderLeaderId: targetId,
    attackers: Array.from(attackers),
    defenders: Array.from(defenders),
    warScore: 0,
    battleScore: 0,
    occupationScore: 0,
    tickingScore: 0,
    attackerCasualties: 0,
    defenderCasualties: 0,
  };
  state.wars[warId] = war;

  if (attackers.has(state.playerCountryId) || defenders.has(state.playerCountryId)) {
    pushNotification(state, {
      title: `War Declared: ${war.name}`,
      body: `${attacker.name} declared war on ${defender.name} (${matchingCb ? matchingCb.label : `No-CB ${cbType.replace(/_/g, ' ')}, -18 Stability`}).`,
      severity: 'danger',
      countryId: targetId,
      locationId: goalLocId,
    });
  }

  return { ok: true, message: `Declared ${war.name}!`, soundHint: 'war' };
}

// ----------------------------------------------------------------------------
// Peace Treaties, Antagonism & Coalitions
// ----------------------------------------------------------------------------

export function evaluatePeaceTreaty(
  state: GameState,
  proposal: PeaceTreatyProposal,
): PeaceTreatyEvaluation {
  const war = state.wars[proposal.warId];
  const proposer = state.countries[proposal.proposerId];
  const target = state.countries[proposal.targetId];
  if (!war || !proposer || !target) {
    return {
      warScoreCost: 999,
      antagonismAdded: 0,
      willAccept: false,
      acceptanceReasons: ['War or nations no longer exist.'],
    };
  }

  const proposerIsAttacker = war.attackers.includes(proposal.proposerId);
  const effectiveWarScore = proposerIsAttacker ? war.warScore : -war.warScore;

  const wsCostMod = 1 + getCountryModifierSum(state, proposal.proposerId, 'warScoreCost');
  const cbAeFactor =
    war.casusBelliType === 'reconquest'
      ? 0.25
      : war.casusBelliType === 'holy_war'
        ? 0.65
        : war.casusBelliType === 'conquest'
          ? 0.75
          : 1.0;

  let cost = 0;
  let ae = 0;

  for (const locId of proposal.cedeLocationIds) {
    const loc = state.locations[locId];
    if (!loc || loc.isSea) continue;
    const isCore = loc.coreIds.includes(proposal.proposerId);
    const locCost = Math.max(5, Math.round((7 + loc.development * 0.55) * (isCore ? 0.65 : 1) * wsCostMod));
    cost += locCost;
    ae += (4 + loc.development * 0.35) * (isCore ? 0.35 : cbAeFactor);
  }

  if (proposal.ducats > 0) {
    cost += Math.min(25, Math.ceil(proposal.ducats / 25));
  }
  if (proposal.warReparations) cost += 10;
  if (proposal.humiliate) cost += 10;
  if (proposal.forceVassalize) {
    const targetLocCount = Math.max(1, getOwnedLocations(state, proposal.targetId).length);
    cost += Math.min(90, Math.round(targetLocCount * 11 * wsCostMod));
    ae += Math.min(45, targetLocCount * 5 * cbAeFactor);
  }
  cost += proposal.releaseCountryIds.length * 18;

  const reasons: string[] = [];
  let acceptScore = effectiveWarScore - cost;

  reasons.push(`War Score (${Math.round(effectiveWarScore)}) vs Demand Cost (${cost})`);

  if (target.warExhaustion >= 4) {
    const bonus = Math.round(target.warExhaustion * 2);
    acceptScore += bonus;
    reasons.push(`${target.name} war exhaustion (+${bonus})`);
  }

  const targetCap = state.locations[target.capitalLocationId];
  if (targetCap && targetCap.controllerId && (war.attackers.includes(targetCap.controllerId) === proposerIsAttacker)) {
    acceptScore += 18;
    reasons.push('Enemy capital occupied (+18)');
  }

  // White peace is easier once war has dragged on
  const monthsAtWar =
    dateToMonthIndex(state.date.year, state.date.month) -
    dateToMonthIndex(war.startDate.year, war.startDate.month);
  if (cost === 0 && monthsAtWar >= 12) {
    acceptScore += 15;
    reasons.push('Length of war encourages White Peace (+15)');
  } else if (monthsAtWar < 4 && cost > 0 && effectiveWarScore < 80) {
    acceptScore -= 12;
    reasons.push('War has just begun (-12)');
  }

  if (cost > 100) {
    acceptScore -= 100;
    reasons.push('Total peace demand exceeds 100% War Score limit');
  }

  const willAccept = cost <= 100 && (effectiveWarScore >= 95 || acceptScore >= 0);

  return {
    warScoreCost: Math.round(cost),
    antagonismAdded: Math.round(ae),
    willAccept,
    acceptanceReasons: reasons,
  };
}

export function proposePeace(
  state: GameState,
  countryId: string,
  proposal: PeaceTreatyProposal,
): SystemCommandResult {
  const war = state.wars[proposal.warId];
  if (!war) return { ok: false, message: 'War not found.' };
  if (proposal.proposerId !== countryId) {
    proposal = { ...proposal, proposerId: countryId };
  }

  const evaluation = evaluatePeaceTreaty(state, proposal);
  if (!evaluation.willAccept) {
    return {
      ok: false,
      message: `Peace offer rejected (${evaluation.acceptanceReasons.join('; ')}).`,
    };
  }

  const proposer = state.countries[proposal.proposerId]!;
  const target = state.countries[proposal.targetId]!;

  // 1. Cede locations
  for (const locId of proposal.cedeLocationIds) {
    const loc = state.locations[locId];
    if (!loc || loc.isSea || loc.ownerId !== target.id) continue;
    const wasCapital = loc.isCapital;
    loc.ownerId = proposer.id;
    loc.controllerId = proposer.id;
    loc.isCapital = false;
    if (!loc.coreIds.includes(proposer.id)) {
      loc.control = Math.min(loc.control, 25);
    }
    if (wasCapital) {
      const remaining = getOwnedLocations(state, target.id);
      if (remaining[0]) {
        remaining[0].isCapital = true;
        target.capitalLocationId = remaining[0].id;
      }
    }
  }

  // 2. Ducats
  if (proposal.ducats > 0) {
    const paid = Math.min(Math.max(0, target.treasury + target.loanSize * 2), proposal.ducats);
    target.treasury -= paid;
    proposer.treasury += paid;
  }

  // 3. War reparations (10-year modifier)
  if (proposal.warReparations) {
    proposer.modifiers.push({
      id: makeId(state, 'mod'),
      name: `War Reparations from ${target.name}`,
      source: 'Peace Treaty',
      expiresYear: state.date.year + 10,
      effects: { taxEfficiency: 0.08 },
    });
    target.modifiers.push({
      id: makeId(state, 'mod'),
      name: `Paying War Reparations to ${proposer.name}`,
      source: 'Peace Treaty',
      expiresYear: state.date.year + 10,
      effects: { taxEfficiency: -0.1 },
    });
  }

  // 4. Humiliate
  if (proposal.humiliate) {
    proposer.prestige = clamp(proposer.prestige + 25, -100, 100);
    target.prestige = clamp(target.prestige - 30, -100, 100);
  }

  // 5. Force Vassalize
  if (proposal.forceVassalize && target.id !== proposer.id) {
    target.overlordId = proposer.id;
    if (!proposer.subjects.includes(target.id)) proposer.subjects.push(target.id);
  }

  // 6. Release nations (returns any locations with that country's core back to them)
  for (const relId of proposal.releaseCountryIds) {
    const rel = state.countries[relId];
    if (!rel) continue;
    for (const loc of Object.values(state.locations)) {
      if (loc.ownerId === target.id && loc.coreIds.includes(relId)) {
        loc.ownerId = relId;
        loc.controllerId = relId;
      }
    }
  }

  // 7. Antagonism pulse & Coalition formation
  if (evaluation.antagonismAdded > 0) {
    addAntagonismPulse(state, proposer.id, target.id, evaluation.antagonismAdded);
  }

  // 8. Truces between all war participants (5 to 12 years based on warScoreCost)
  const truceYears = clamp(5 + Math.round(evaluation.warScoreCost / 15), 5, 12);
  const truceExpiry = dateToMonthIndex(state.date.year + truceYears, state.date.month);
  for (const aId of war.attackers) {
    const a = state.countries[aId];
    if (!a) continue;
    for (const dId of war.defenders) {
      const d = state.countries[dId];
      if (!d) continue;
      a.truces[dId] = truceExpiry;
      d.truces[aId] = truceExpiry;
    }
  }

  // 9. Restore remaining occupied locations belonging to war participants
  const allSides = new Set([...war.attackers, ...war.defenders]);
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;
    if (allSides.has(loc.ownerId) && loc.controllerId && allSides.has(loc.controllerId)) {
      loc.controllerId = loc.ownerId;
    }
  }

  // 10. Clean up battles & sieges belonging to this war
  for (const bId of Object.keys(state.battles)) {
    const b = state.battles[bId];
    if (b && b.warId === war.id) {
      for (const aId of [...b.attackerArmyIds, ...b.defenderArmyIds]) {
        const a = state.armies[aId];
        if (a) a.inBattleId = null;
      }
      delete state.battles[bId];
    }
  }
  for (const sId of Object.keys(state.sieges)) {
    const s = state.sieges[sId];
    if (s && s.warId === war.id) {
      for (const aId of s.armyIds) {
        const a = state.armies[aId];
        if (a) a.siegingLocationId = null;
      }
      delete state.sieges[sId];
    }
  }

  const warName = war.name;
  delete state.wars[war.id];

  if (allSides.has(state.playerCountryId)) {
    pushNotification(state, {
      title: `Peace Signed: ${warName}`,
      body: `${proposer.name} & ${target.name} concluded peace (${proposal.cedeLocationIds.length} locations ceded, ${proposal.ducats} ducats).`,
      severity: 'good',
      countryId: target.id,
    });
  }

  return {
    ok: true,
    message: `Peace treaty signed! Truce lasts ${truceYears} years.`,
    soundHint: 'peace',
  };
}

function addAntagonismPulse(
  state: GameState,
  aggressorId: string,
  victimId: string,
  baseAmount: number,
): void {
  const aggressor = state.countries[aggressorId];
  const victim = state.countries[victimId];
  if (!aggressor || !victim) return;

  aggressor.antagonism = clamp(aggressor.antagonism + baseAmount * 0.65, 0, 100);
  const victimCap = state.locations[victim.capitalLocationId];
  const coalCandidates: string[] = [];

  for (const other of Object.values(state.countries)) {
    if (other.id === aggressorId || aggressor.subjects.includes(other.id)) continue;
    const otherCap = state.locations[other.capitalLocationId];
    let distFactor = 0.45;
    if (victimCap && otherCap) {
      const dx = victimCap.centroid[0] - otherCap.centroid[0];
      const dz = victimCap.centroid[1] - otherCap.centroid[1];
      const d = Math.sqrt(dx * dx + dz * dz);
      distFactor = clamp(1.3 - d / 50, 0.15, 1.25);
    }
    const relFactor = other.religionId === victim.religionId ? 1.25 : 0.7;
    const allyDiscount = aggressor.allies.includes(other.id) ? 0.4 : 1.0;
    const delta = baseAmount * distFactor * relFactor * allyDiscount;
    if (delta >= 1) {
      other.antagonismAgainst[aggressorId] = clamp(
        (other.antagonismAgainst[aggressorId] ?? 0) + delta,
        0,
        100,
      );
      if (other.antagonismAgainst[aggressorId]! >= 50 && calculateOpinion(state, other.id, aggressorId) < 0) {
        coalCandidates.push(other.id);
      }
    }
  }

  // Form or expand Coalition IO when >= 3 outraged nations exist
  if (coalCandidates.length >= 3) {
    const existing = Object.values(state.ios).find(
      (io) => io.type === 'coalition' && io.targetCountryId === aggressorId,
    );
    if (existing) {
      for (const cId of coalCandidates) {
        if (!existing.memberIds.includes(cId)) existing.memberIds.push(cId);
      }
    } else {
      const ioId = `coalition_${aggressorId}`;
      const io: InternationalOrganization = {
        id: ioId,
        type: 'coalition',
        name: `Coalition against ${aggressor.name}`,
        description: `Nations united to curb the aggression of ${aggressor.name}.`,
        leaderId: coalCandidates[0]!,
        memberIds: coalCandidates,
        authority: 60,
        reforms: [],
        targetCountryId: aggressorId,
      };
      state.ios[ioId] = io;
      for (const m of coalCandidates) {
        const c = state.countries[m];
        if (c && !c.ioIds.includes(ioId)) c.ioIds.push(ioId);
      }
      if (aggressorId === state.playerCountryId || coalCandidates.includes(state.playerCountryId)) {
        pushNotification(state, {
          title: `Coalition Formed Against ${aggressor.name}!`,
          body: `${coalCandidates.length} realms have banded together due to high Antagonism.`,
          severity: 'danger',
          countryId: aggressorId,
        });
      }
    }
  }
}

// ----------------------------------------------------------------------------
// Monthly Diplomacy & War Score Tick
// ----------------------------------------------------------------------------

export function tickDiplomacyMonthly(state: GameState): SoundHint | undefined {
  const nowMonth = dateToMonthIndex(state.date.year, state.date.month);

  // Pre-index locations & warring countries once in O(L + W) for 175+ country performance!
  const locsByCountry = buildLocationsByCountry(state);
  const warringSet = new Set<string>();
  for (const war of Object.values(state.wars)) {
    for (const id of war.attackers) warringSet.add(id);
    for (const id of war.defenders) warringSet.add(id);
  }

  // 1. Country diplomatic upkeep: diplomats, antagonism decay, war exhaustion, truces, CBs
  for (const country of Object.values(state.countries)) {
    country.diplomats = country.maxDiplomats;

    const aeDecay = 0.25 * (1 + getCountryModifierSum(state, country.id, 'antagonismDecay'));
    country.antagonism = Math.max(0, country.antagonism - aeDecay);
    for (const [otherId, ae] of Object.entries(country.antagonismAgainst)) {
      const next = Math.max(0, ae - aeDecay);
      if (next <= 0.1) {
        delete country.antagonismAgainst[otherId];
      } else {
        country.antagonismAgainst[otherId] = next;
      }
    }

    // Expire truces
    for (const [otherId, exp] of Object.entries(country.truces)) {
      if (exp <= nowMonth) {
        delete country.truces[otherId];
      }
    }

    // Expire old CBs
    country.casusBellis = country.casusBellis.filter((cb) => cb.expiresYear >= state.date.year);

    // Expire timed modifiers
    country.modifiers = country.modifiers.filter(
      (m) => m.expiresYear === undefined || m.expiresYear >= state.date.year,
    );

    // Gentle drift of base relations back toward 0 (neutral baseline)
    for (const [otherId, rel] of Object.entries(country.relations)) {
      if (Math.abs(rel) < 0.5) {
        country.relations[otherId] = 0;
      } else {
        country.relations[otherId] = rel > 0 ? rel - 0.15 : rel + 0.15;
      }
    }

    // War exhaustion
    if (warringSet.has(country.id)) {
      country.warExhaustion = clamp(country.warExhaustion + 0.08, 0, 20);
    } else {
      country.warExhaustion = clamp(country.warExhaustion - 0.18, 0, 20);
    }
  }

  // 2. Recalculate War Scores (battles + occupations + ticking war goal)
  for (const war of Object.values(state.wars)) {
    let atkTotalLocs = 0;
    let atkOccupiedByDef = 0;
    let defTotalLocs = 0;
    let defOccupiedByAtk = 0;

    for (const loc of Object.values(state.locations)) {
      if (loc.isSea || !loc.ownerId) continue;
      if (war.attackers.includes(loc.ownerId)) {
        atkTotalLocs++;
        if (loc.controllerId && war.defenders.includes(loc.controllerId)) {
          atkOccupiedByDef += loc.isCapital ? 3 : 1;
        }
      } else if (war.defenders.includes(loc.ownerId)) {
        defTotalLocs++;
        if (loc.controllerId && war.attackers.includes(loc.controllerId)) {
          defOccupiedByAtk += loc.isCapital ? 3 : 1;
        }
      }
    }

    const atkOccPct = defTotalLocs > 0 ? (defOccupiedByAtk / Math.max(1, defTotalLocs + 2)) * 65 : 0;
    const defOccPct = atkTotalLocs > 0 ? (atkOccupiedByDef / Math.max(1, atkTotalLocs + 2)) * 65 : 0;
    war.occupationScore = clamp(Math.round(atkOccPct - defOccPct), -65, 65);

    // Ticking war goal score (-25..+25)
    if (war.warGoalLocationId) {
      const goal = state.locations[war.warGoalLocationId];
      if (goal && goal.controllerId) {
        if (war.attackers.includes(goal.controllerId)) {
          war.tickingScore = clamp(war.tickingScore + 0.75, -25, 25);
        } else if (war.defenders.includes(goal.controllerId)) {
          war.tickingScore = clamp(war.tickingScore - 0.75, -25, 25);
        }
      }
    }

    // Full occupation check
    if (defTotalLocs > 0 && defOccupiedByAtk >= defTotalLocs + 2) {
      war.warScore = 100;
    } else if (atkTotalLocs > 0 && atkOccupiedByDef >= atkTotalLocs + 2) {
      war.warScore = -100;
    } else {
      war.warScore = clamp(
        Math.round(war.battleScore + war.occupationScore + war.tickingScore),
        -100,
        100,
      );
    }
  }

  // 3. Subject Liberty Desire & Diplomatic Annexation Progress
  for (const overlord of Object.values(state.countries)) {
    if (overlord.subjects.length === 0) continue;
    const overlordLocs = Math.max(1, (locsByCountry.get(overlord.id) ?? []).length);

    for (const subId of [...overlord.subjects]) {
      const sub = state.countries[subId];
      if (!sub || sub.overlordId !== overlord.id) {
        overlord.subjects = overlord.subjects.filter((id) => id !== subId);
        continue;
      }
      const st = ensureSubjectState(state, overlord.id, subId)!;
      const subLocs = (locsByCountry.get(subId) ?? []).length;
      const opinion = calculateOpinion(state, subId, overlord.id);
      const targetLD = clamp(
        25 + (subLocs / overlordLocs) * 45 - opinion * 0.2 - Math.max(0, overlord.prestige) * 0.1,
        0,
        100,
      );
      st.libertyDesire = clamp(st.libertyDesire + (targetLD - st.libertyDesire) * 0.15, 0, 100);

      if (st.isAnnexing && st.libertyDesire < 50) {
        st.annexProgress = clamp(st.annexProgress + 8, 0, 100);
        if (st.annexProgress >= 100) {
          // Complete annexation!
          for (const loc of Object.values(state.locations)) {
            if (loc.ownerId === subId) {
              loc.ownerId = overlord.id;
              loc.controllerId = overlord.id;
              loc.isCapital = false;
              if (!loc.coreIds.includes(overlord.id)) loc.coreIds.push(overlord.id);
            }
          }
          for (const army of Object.values(state.armies)) {
            if (army.ownerId === subId) army.ownerId = overlord.id;
          }
          for (const navy of Object.values(state.navies)) {
            if (navy.ownerId === subId) navy.ownerId = overlord.id;
          }
          sub.overlordId = null;
          overlord.subjects = overlord.subjects.filter((id) => id !== subId);
          if (overlord.subjectStates) delete overlord.subjectStates[subId];
          overlord.prestige = clamp(overlord.prestige + 12, -100, 100);

          if (overlord.id === state.playerCountryId) {
            pushNotification(state, {
              title: `Subject Integrated: ${sub.name}!`,
              body: `${sub.name} has been peacefully annexed into ${overlord.name}.`,
              severity: 'good',
              countryId: overlord.id,
            });
          }
        }
      }
    }
  }

  // 4. Rebel Factions & Uprisings
  if (!state.rebelFactions) state.rebelFactions = [];
  for (const country of Object.values(state.countries)) {
    const hasUnrest =
      country.stability < -18 ||
      country.warExhaustion > 9 ||
      Object.values(country.estates).some((e) => e.id !== 'crown' && e.satisfaction < 25);

    if (hasUnrest && nextRandom(state) < 0.08) {
      const existing = state.rebelFactions.find((f) => f.countryId === country.id);
      if (!existing) {
        const owned = locsByCountry.get(country.id) ?? [];
        if (owned.length > 0) {
          const unhappyEstate = Object.values(country.estates).find(
            (e) => e.id !== 'crown' && e.satisfaction < 25,
          );
          const type: RebelFaction['type'] =
            unhappyEstate?.id === 'nobles'
              ? 'noble'
              : unhappyEstate?.id === 'clergy'
                ? 'religious'
                : country.warExhaustion > 9
                  ? 'peasant'
                  : 'separatist';
          state.rebelFactions.push({
            id: makeId(state, 'reb'),
            countryId: country.id,
            name: `${country.adjective} ${type.charAt(0).toUpperCase() + type.slice(1)} Rebels`,
            type,
            progress: 20,
            strength: Math.max(1200, Math.round(country.totalPopulation * 0.015)),
            targetLocationIds: owned.slice(0, 3).map((l) => l.id),
          });
        }
      }
    }
  }

  const survivingRebels: RebelFaction[] = [];
  for (const faction of state.rebelFactions) {
    const c = state.countries[faction.countryId];
    if (!c) continue;
    const growth =
      faction.type === 'rogue_ai'
        ? 12
        : c.stability < 0 || c.warExhaustion > 6
          ? 7
          : -3;
    faction.progress = clamp(faction.progress + growth, 0, 100);
    if (faction.progress <= 0) continue;

    if (faction.progress >= 100) {
      // Uprising! Devastates target tiles and hurts stability/control
      c.stability = clamp(c.stability - 8, -100, 100);
      for (const locId of faction.targetLocationIds) {
        const loc = state.locations[locId];
        if (loc && loc.ownerId === c.id) {
          loc.devastation = clamp(loc.devastation + 18, 0, 100);
          loc.control = Math.max(10, loc.control - 20);
        }
      }
      faction.progress = 20;
      if (c.id === state.playerCountryId) {
        pushNotification(state, {
          title: `Rebel Uprising: ${faction.name}!`,
          body: `${faction.name} revolted across your provinces! Use Suppress Rebels or stabilize the realm.`,
          severity: 'danger',
          countryId: c.id,
          locationId: faction.targetLocationIds[0],
        });
      }
    }
    survivingRebels.push(faction);
  }
  state.rebelFactions = survivingRebels;

  // 5. Recalculate Global Great Power Ranks
  recalculateGreatPowerRanks(state);

  return undefined;
}

export function handleDiplomacyCommand(
  state: GameState,
  countryId: string,
  cmd: SimCommand,
): SystemCommandResult | null {
  switch (cmd.type) {
    case 'DIPLOMACY_ACTION':
      return performDiplomacyAction(state, countryId, cmd.targetCountryId, cmd.action);
    case 'FABRICATE_CB':
      return fabricateCasusBelli(
        state,
        countryId,
        cmd.targetCountryId,
        cmd.cbType ?? 'conquest',
        cmd.warGoalLocationId,
      );
    case 'DECLARE_WAR':
      return declareWar(
        state,
        countryId,
        cmd.targetCountryId,
        cmd.cbType,
        cmd.warGoalLocationId,
        cmd.callAllies ?? true,
        cmd.cbId,
      );
    case 'PROPOSE_PEACE':
      return proposePeace(state, countryId, cmd.proposal);
    case 'ESPIONAGE_ACTION':
      return performEspionageAction(state, countryId, cmd.targetCountryId, cmd.action);
    case 'ANNEX_SUBJECT':
      return annexSubject(state, countryId, cmd.subjectCountryId, cmd.cancel ?? false);
    case 'SUPPRESS_REBELS':
      return suppressRebels(state, countryId, cmd.factionId, cmd.method);
    default:
      return null;
  }
}

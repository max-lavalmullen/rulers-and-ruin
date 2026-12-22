// ============================================================================
// EU5 Government: Estates, Crown Power, Laws, Parliament,
// 12 Societal Values, Cabinet Missions & Royal Succession
// ============================================================================

import {
  ESTATE_LIST,
  POP_CLASSES,
  SOCIETAL_VALUES,
} from '../../shared/constants';
import type {
  Country,
  EstateId,
  GameState,
  ParliamentAgenda,
  SocietalValueId,
} from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';
import { addNotification, clamp } from './clock';
import { tickControlMonthly } from './control';
import { tickEconomyMonthly } from './economy';
import { computeCountryModifiers } from './modifiers';

export type GovSoundHint = 'coin' | 'click' | 'event';

interface ParliamentTemplate {
  id: string;
  title: string;
  description: string;
  rewardEffect: string;
  apply: (state: GameState, country: Country) => void;
}

const PARLIAMENT_TEMPLATES: ParliamentTemplate[] = [
  {
    id: 'war_taxes',
    title: 'Royal Subsidy & War Chest',
    description: 'Petition the Estates for an extraordinary treasury grant to fund the realm.',
    rewardEffect: '+Treasury (10 months income) & +5 Crown Power drift',
    apply: (state, country) => {
      const grant = Math.max(60, Math.round(country.monthlyBalance.totalIncome * 10));
      country.treasury = Number((country.treasury + grant).toFixed(2));
      country.crownPower = clamp(country.crownPower + 3, 0, 100);
      addNotification(state, {
        title: 'Parliament Passed: Royal Subsidy',
        body: `The Estates approved ${grant} ducats for the royal treasury!`,
        severity: 'good',
        countryId: country.id,
      });
    },
  },
  {
    id: 'crown_charter',
    title: 'Charter of Realm Stability',
    description: 'Reaffirm ancient liberties alongside royal justice to calm the realm.',
    rewardEffect: '+15 Stability, +10 Legitimacy, +8 Estate Satisfaction',
    apply: (state, country) => {
      country.stability = clamp(country.stability + 15, -100, 100);
      country.legitimacy = clamp(country.legitimacy + 10, 0, 100);
      for (const id of ESTATE_LIST) {
        const est = country.estates[id];
        if (est) est.satisfaction = clamp(est.satisfaction + 8, 0, 100);
      }
      addNotification(state, {
        title: 'Parliament Passed: Charter of Stability',
        body: 'Realm stability and estate harmony blossomed across the kingdom.',
        severity: 'good',
        countryId: country.id,
      });
    },
  },
  {
    id: 'roads_and_bridges',
    title: 'Roads & Markets Act',
    description: 'Authorize provincial tolls to pave royal highways and enrich local towns.',
    rewardEffect: '+1 Road Level in Capital region & +10 Prosperity across realm',
    apply: (state, country) => {
      const cap = state.locations[country.capitalLocationId];
      if (cap && cap.roadLevel < 3) cap.roadLevel += 1;
      for (const loc of Object.values(state.locations)) {
        if (!loc.isSea && loc.ownerId === country.id) {
          loc.prosperity = clamp(loc.prosperity + 8, 0, 100);
        }
      }
      addNotification(state, {
        title: 'Parliament Passed: Roads & Markets Act',
        body: 'New cobbles and thriving fairs raise prosperity across the realm!',
        severity: 'good',
        countryId: country.id,
      });
    },
  },
  {
    id: 'levy_ordinance',
    title: 'Militia & Arsenal Ordinance',
    description: 'Standardize armories and levy muster rolls across all provinces.',
    rewardEffect: '+25% Max Manpower surge & +10 Army Tradition',
    apply: (state, country) => {
      country.manpower = Math.min(
        country.maxManpower,
        Math.round(country.manpower + country.maxManpower * 0.25),
      );
      country.armyTradition = clamp(country.armyTradition + 10, 0, 100);
      addNotification(state, {
        title: 'Parliament Passed: Militia Ordinance',
        body: 'Fresh recruits and sharpened halberds bolster the realm’s defenses.',
        severity: 'good',
        countryId: country.id,
      });
    },
  },
];

const RULER_FIRST_NAMES = [
  'Henry',
  'Charles',
  'Louis',
  'Philip',
  'Edward',
  'Alfonso',
  'Ferdinand',
  'Isabella',
  'Margaret',
  'Eleanor',
  'Frederick',
  'Sigismund',
  'Casimir',
  'Jadwiga',
  'Ivan',
  'Vasily',
  'Murad',
  'Mehmed',
  'Bayezid',
  'John',
  'Constantine',
  'Matteo',
  'Lorenzo',
  'Beatrice',
  'Gustav',
  'Christian',
];

const RULER_TRAITS = [
  'Just',
  'Architect',
  'Silver-Tongued',
  'Scholar',
  'Brave',
  'Meticulous',
  'Charitable',
  'Merchant Prince',
  'Tactician',
  'Pious',
];

/**
 * Recomputes Estate Power, Crown Power, Estate Satisfaction, Societal Value
 * Targets & Drift, Cabinet Mission progression, and Parliament sessions.
 */
export function tickGovernmentMonthly(
  state: GameState,
  rng: () => number,
  applyMonthlyTick = true,
): void {
  // Pre-compute pop weights per country & estate
  const popWeightByCountry = new Map<string, Record<EstateId, number>>();
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;
    let map = popWeightByCountry.get(loc.ownerId);
    if (!map) {
      map = { crown: 0, nobles: 0, clergy: 0, burghers: 0, commoners: 0 };
      popWeightByCountry.set(loc.ownerId, map);
    }
    for (const p of loc.pops) {
      const meta = POP_CLASSES[p.popClass];
      const estId = meta?.estateId ?? 'commoners';
      map[estId] += (p.size / 1000) * (meta?.taxWeight ?? 1.0);
    }
  }

  // Track which countries are currently at war
  const atWarCountries = new Set<string>();
  for (const war of Object.values(state.wars)) {
    for (const cid of war.attackers) atWarCountries.add(cid);
    for (const cid of war.defenders) atWarCountries.add(cid);
  }

  for (const country of Object.values(state.countries)) {
    const mods = computeCountryModifiers(state, country);

    // 1. Societal Values target calculation & monthly drift
    const lawPrivilegePull: Partial<Record<SocietalValueId, number>> = {};
    for (const cat of state.lawCategories) {
      const optId = country.laws[cat.id];
      const opt = cat.options.find((o) => o.id === optId);
      if (opt?.societalDrift) {
        for (const [svId, delta] of Object.entries(opt.societalDrift)) {
          const k = svId as SocietalValueId;
          lawPrivilegePull[k] = (lawPrivilegePull[k] ?? 0) + (delta ?? 0);
        }
      }
    }
    for (const estId of ESTATE_LIST) {
      const est = country.estates[estId];
      if (!est) continue;
      for (const privId of est.privileges) {
        const def = state.privileges[privId];
        if (def?.societalDrift) {
          for (const [svId, delta] of Object.entries(def.societalDrift)) {
            const k = svId as SocietalValueId;
            lawPrivilegePull[k] = (lawPrivilegePull[k] ?? 0) + (delta ?? 0);
          }
        }
      }
    }

    for (const meta of SOCIETAL_VALUES) {
      let sv = country.societalValues[meta.id];
      if (!sv) {
        sv = { value: 0, target: 0 };
        country.societalValues[meta.id] = sv;
      }
      const pull = lawPrivilegePull[meta.id];
      if (pull !== undefined && pull !== 0) {
        sv.target = clamp(pull, -100, 100);
      }
      if (applyMonthlyTick) {
        const diff = sv.target - sv.value;
        if (Math.abs(diff) <= 0.25) {
          sv.value = sv.target;
        } else {
          const step = clamp(diff * 0.045, -1.25, 1.25);
          const minStep = diff > 0 ? 0.25 : -0.25;
          sv.value = Number(
            clamp(sv.value + (Math.abs(step) < 0.25 ? minStep : step), -100, 100).toFixed(2),
          );
        }
      }
    }

    // 2. Estate Power & Crown Power Normalization
    const weights = popWeightByCountry.get(country.id) ?? {
      crown: 1,
      nobles: 2,
      clergy: 1.5,
      burghers: 2,
      commoners: 5,
    };

    const totalEstatePopWeight = Math.max(
      1,
      weights.nobles + weights.clergy + weights.burghers + weights.commoners,
    );

    const rawPower: Record<EstateId, number> = {
      crown:
        28 +
        country.ruler.admin * 0.16 +
        mods.crownPowerBonus +
        (country.legitimacy - 50) * 0.12,
      nobles: 12 + (weights.nobles / totalEstatePopWeight) * 42,
      clergy: 10 + (weights.clergy / totalEstatePopWeight) * 34,
      burghers: 10 + (weights.burghers / totalEstatePopWeight) * 38,
      commoners: 12 + (weights.commoners / totalEstatePopWeight) * 32,
    };

    for (const estId of ESTATE_LIST) {
      const est = country.estates[estId];
      if (!est) continue;
      if (estId !== 'crown') {
        rawPower[estId] += Math.min(18, Math.sqrt(Math.max(0, est.wealth)) * 0.16);
      }
      for (const privId of est.privileges) {
        const def = state.privileges[privId];
        if (!def) continue;
        rawPower[estId] += def.powerDelta;
        rawPower.crown += def.crownPowerDelta;
      }
    }

    let totalRaw = 0;
    for (const estId of ESTATE_LIST) {
      rawPower[estId] = Math.max(3, rawPower[estId]);
      totalRaw += rawPower[estId];
    }

    for (const estId of ESTATE_LIST) {
      const est = country.estates[estId];
      if (!est) continue;
      est.power = Number(((rawPower[estId] / totalRaw) * 100).toFixed(1));
    }
    country.crownPower = country.estates.crown?.power ?? 25;

    // 3. Estate Satisfaction Convergence & Low-Satisfaction Penalties
    const lawSatBonus: Partial<Record<EstateId, number>> = {};
    for (const cat of state.lawCategories) {
      const optId = country.laws[cat.id];
      const opt = cat.options.find((o) => o.id === optId);
      if (opt?.estateSatisfaction) {
        for (const [eid, val] of Object.entries(opt.estateSatisfaction)) {
          const k = eid as EstateId;
          lawSatBonus[k] = (lawSatBonus[k] ?? 0) + (val ?? 0);
        }
      }
    }

    let nonCrownSatSum = 0;
    let nonCrownCount = 0;

    for (const estId of ESTATE_LIST) {
      const est = country.estates[estId];
      if (!est) continue;

      if (estId === 'crown') {
        est.targetSatisfaction = Number(
          clamp(55 + country.legitimacy * 0.3 + country.stability * 0.15, 10, 100).toFixed(1),
        );
        est.satisfaction = applyMonthlyTick
          ? Number(clamp(est.satisfaction + (est.targetSatisfaction - est.satisfaction) * 0.18, 0, 100).toFixed(1))
          : est.targetSatisfaction;
        continue;
      }

      let privSat = 0;
      for (const privId of est.privileges) {
        privSat += state.privileges[privId]?.satisfactionDelta ?? 0;
      }

      const taxPenalty = (est.taxRate - 0.2) * 85;
      const target = clamp(
        58 -
          taxPenalty +
          privSat +
          (lawSatBonus[estId] ?? 0) +
          mods.estateSatisfactionBonus +
          country.stability * 0.12 +
          (country.legitimacy - 50) * 0.14 -
          country.warExhaustion * 0.8,
        5,
        100,
      );
      est.targetSatisfaction = Number(target.toFixed(1));

      if (applyMonthlyTick) {
        const diff = est.targetSatisfaction - est.satisfaction;
        est.satisfaction = Number(clamp(est.satisfaction + diff * 0.14, 0, 100).toFixed(1));

        // Low satisfaction consequences (unrest & stability drain)
        if (est.satisfaction < 25) {
          country.stability = clamp(country.stability - 0.35, -100, 100);
          if (est.satisfaction < 18 && rng() < 0.08 && country.id === state.playerCountryId) {
            country.stability = clamp(country.stability - 4, -100, 100);
            addNotification(state, {
              title: `${estId.charAt(0).toUpperCase() + estId.slice(1)} Unrest!`,
              body: `Discontented ${estId} protested high taxes (-4 Stability). Lower their tax rate or grant a privilege!`,
              severity: 'danger',
              countryId: country.id,
            });
          }
        }
      }

      nonCrownSatSum += est.satisfaction;
      nonCrownCount += 1;
    }

    if (!applyMonthlyTick) continue;

    // 4. Cabinet Monthly Execution
    for (const slot of country.cabinet) {
      if (!slot.mission) {
        slot.progress = 0;
        continue;
      }

      switch (slot.mission) {
        case 'increase_control': {
          const loc = slot.targetLocationId ? state.locations[slot.targetLocationId] : undefined;
          if (!loc || loc.ownerId !== country.id) {
            slot.mission = null;
            slot.targetLocationId = null;
            slot.progress = 0;
          } else {
            slot.progress = Math.round(loc.control);
          }
          break;
        }
        case 'integrate_province': {
          const loc = slot.targetLocationId ? state.locations[slot.targetLocationId] : undefined;
          if (!loc || loc.ownerId !== country.id) {
            slot.mission = null;
            slot.targetLocationId = null;
            slot.progress = 0;
          } else if (loc.coreIds.includes(country.id)) {
            slot.progress = 100;
            slot.mission = null;
            slot.targetLocationId = null;
          } else {
            slot.progress = Math.min(100, slot.progress + 2.4 + slot.skill * 0.055);
            if (slot.progress >= 100) {
              if (!loc.integratedBy.includes(country.id)) {
                loc.integratedBy.push(country.id);
              }
              if (!loc.coreIds.includes(country.id)) {
                loc.coreIds.push(country.id);
              }
              slot.progress = 0;
              slot.mission = null;
              slot.targetLocationId = null;
              if (country.id === state.playerCountryId) {
                addNotification(state, {
                  title: `${loc.name} Integrated!`,
                  body: `${slot.ministerName} finished integrating ${loc.name}, unlocking full core Control.`,
                  severity: 'good',
                  locationId: loc.id,
                  countryId: country.id,
                });
              }
            }
          }
          break;
        }
        case 'promote_culture': {
          const loc = slot.targetLocationId ? state.locations[slot.targetLocationId] : undefined;
          if (!loc || loc.ownerId !== country.id) {
            slot.mission = null;
            slot.targetLocationId = null;
            slot.progress = 0;
          } else {
            const primaryCount = loc.pops
              .filter((p) => p.cultureId === country.primaryCultureId)
              .reduce((s, p) => s + p.size, 0);
            slot.progress =
              loc.totalPopulation > 0 ? Math.round((primaryCount / loc.totalPopulation) * 100) : 100;
          }
          break;
        }
        case 'convert_religion': {
          const loc = slot.targetLocationId ? state.locations[slot.targetLocationId] : undefined;
          if (!loc || loc.ownerId !== country.id) {
            slot.mission = null;
            slot.targetLocationId = null;
            slot.progress = 0;
          } else {
            const faithCount = loc.pops
              .filter((p) => p.religionId === country.religionId)
              .reduce((s, p) => s + p.size, 0);
            slot.progress =
              loc.totalPopulation > 0 ? Math.round((faithCount / loc.totalPopulation) * 100) : 100;
          }
          break;
        }
        case 'stabilize_realm': {
          const stabGain = 0.45 + slot.skill * 0.008;
          const legGain = 0.3 + slot.skill * 0.005;
          country.stability = Number(clamp(country.stability + stabGain, -100, 100).toFixed(1));
          country.legitimacy = Number(clamp(country.legitimacy + legGain, 0, 100).toFixed(1));
          slot.progress = Math.round(((country.stability + 100) / 200) * 100);
          break;
        }
        case 'develop_location': {
          const loc = slot.targetLocationId ? state.locations[slot.targetLocationId] : undefined;
          if (!loc || loc.ownerId !== country.id) {
            slot.mission = null;
            slot.targetLocationId = null;
            slot.progress = 0;
          } else {
            slot.progress += 4.2 + slot.skill * 0.08;
            if (slot.progress >= 100) {
              slot.progress -= 100;
              loc.development = clamp(loc.development + 1, 1, 100);
              if (loc.development % 5 === 0 && loc.rgoLevel < 10) {
                loc.rgoLevel += 1;
              }
              if (country.id === state.playerCountryId) {
                addNotification(state, {
                  title: `${loc.name} Developed`,
                  body: `${slot.ministerName} raised ${loc.name} to Development ${loc.development}.`,
                  severity: 'good',
                  locationId: loc.id,
                  countryId: country.id,
                });
              }
            }
          }
          break;
        }
        case 'build_spy_network': {
          if (!slot.targetCountryId || !state.countries[slot.targetCountryId]) {
            slot.mission = null;
            slot.targetCountryId = null;
            slot.progress = 0;
          } else {
            const cur = country.spyNetworks[slot.targetCountryId] ?? 0;
            const next = clamp(cur + 1.6 + slot.skill * 0.03, 0, 100);
            country.spyNetworks[slot.targetCountryId] = Number(next.toFixed(1));
            slot.progress = Math.round(next);
          }
          break;
        }
        case 'boost_trade': {
          slot.progress = Math.min(100, (slot.progress + 12) % 101);
          break;
        }
      }
    }

    // 5. Parliament Monthly Tick
    const parl = country.parliament;
    if (parl.cooldownMonths > 0) {
      parl.cooldownMonths -= 1;
    }
    if (parl.inSession && parl.agenda) {
      const avgSat = nonCrownCount > 0 ? nonCrownSatSum / nonCrownCount : 55;
      const supportDrift = avgSat >= 55 ? 1.8 : avgSat < 40 ? -1.4 : 0.4;
      parl.agenda.support = Number(clamp(parl.agenda.support + supportDrift, 0, 100).toFixed(1));
      parl.agenda.monthsRemaining -= 1;

      if (parl.agenda.monthsRemaining <= 0) {
        const passed = parl.agenda.support >= 50;
        const template = PARLIAMENT_TEMPLATES.find((t) => t.id === parl.agenda?.id);
        if (passed && template) {
          template.apply(state, country);
          parl.lastOutcome = `Passed: ${parl.agenda.title}`;
        } else {
          country.stability = Number(clamp(country.stability - 5, -100, 100).toFixed(1));
          parl.lastOutcome = `Rejected: ${parl.agenda.title} (-5 Stability)`;
          if (country.id === state.playerCountryId) {
            addNotification(state, {
              title: 'Parliament Agenda Rejected',
              body: `The Estates voted down "${parl.agenda.title}" (-5 Stability).`,
              severity: 'warning',
              countryId: country.id,
            });
          }
        }
        parl.inSession = false;
        parl.agenda = null;
        parl.cooldownMonths = 24;
      }
    }

    // 6. Monthly Realm Equilibrium Drifts & Modifier Expiration
    country.diplomats = Number(
      Math.min(country.maxDiplomats, country.diplomats + 0.25).toFixed(2),
    );

    if (atWarCountries.has(country.id)) {
      country.warExhaustion = Number(clamp(country.warExhaustion + 0.06, 0, 20).toFixed(2));
    } else if (country.warExhaustion > 0) {
      country.warExhaustion = Number(Math.max(0, country.warExhaustion - 0.14).toFixed(2));
    }

    // Gentle drift of legitimacy toward 75, prestige toward 0, stability gently toward 0 if extreme
    country.legitimacy = Number(
      clamp(country.legitimacy + (75 - country.legitimacy) * 0.008, 0, 100).toFixed(1),
    );
    country.prestige = Number(
      clamp(country.prestige + (0 - country.prestige) * 0.01, -100, 100).toFixed(1),
    );

    // Expire temporary modifiers
    if (country.modifiers.length > 0) {
      country.modifiers = country.modifiers.filter(
        (m) => m.expiresYear === undefined || state.date.year < m.expiresYear,
      );
    }
  }
}

/**
 * Yearly Ruler aging and peaceful dynastic succession.
 */
export function tickYearlyRulers(state: GameState, rng: () => number): void {
  for (const country of Object.values(state.countries)) {
    country.ruler.age += 1;

    const deathChance =
      country.ruler.age < 52
        ? 0.006
        : country.ruler.age < 65
          ? 0.03
          : country.ruler.age < 75
            ? 0.1
            : 0.28;

    if (rng() < deathChance) {
      const oldName = `${country.ruler.title} ${country.ruler.name}`;
      const nextName = RULER_FIRST_NAMES[Math.floor(rng() * RULER_FIRST_NAMES.length)] ?? 'Charles';
      const trait1 = RULER_TRAITS[Math.floor(rng() * RULER_TRAITS.length)] ?? 'Just';
      const trait2 = RULER_TRAITS[Math.floor(rng() * RULER_TRAITS.length)] ?? 'Scholar';

      country.ruler = {
        ...country.ruler,
        id: `ruler_${country.id}_${state.date.year}`,
        name: nextName,
        admin: Math.round(35 + rng() * 60),
        diplo: Math.round(35 + rng() * 60),
        mil: Math.round(35 + rng() * 60),
        age: Math.round(18 + rng() * 18),
        portraitSeed: Math.floor(rng() * 100000),
        traits: trait1 === trait2 ? [trait1] : [trait1, trait2],
      };

      country.stability = Number(clamp(country.stability - 4, -100, 100).toFixed(1));

      if (country.id === state.playerCountryId) {
        addNotification(state, {
          title: `Long Live ${country.ruler.title} ${country.ruler.name}!`,
          body: `${oldName} has passed peacefully. ${country.ruler.title} ${country.ruler.name} ${country.ruler.dynasty} ascends the throne (${country.ruler.admin}/${country.ruler.diplo}/${country.ruler.mil}).`,
          severity: 'info',
          countryId: country.id,
        });
      }
    }
  }
}

/**
 * Handles player Government, Estate, Law, Parliament & Cabinet commands.
 */
export function handleGovernmentCommand(
  state: GameState,
  command: SimCommand,
  rng: () => number,
): { handled: boolean; soundHint?: GovSoundHint } {
  const player = state.countries[state.playerCountryId];
  if (!player) return { handled: false };

  switch (command.type) {
    case 'SET_ESTATE_TAX': {
      if (command.estateId === 'crown') return { handled: true };
      const est = player.estates[command.estateId];
      if (!est) return { handled: true };
      est.taxRate = Number(clamp(command.taxRate, 0, 0.75).toFixed(2));
      tickGovernmentMonthly(state, rng, false);
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'coin' };
    }

    case 'GRANT_PRIVILEGE': {
      const est = player.estates[command.estateId];
      const def = state.privileges[command.privilegeId];
      if (!est || !def || def.estateId !== command.estateId) return { handled: true };
      if (est.privileges.includes(def.id)) return { handled: true };

      est.privileges.push(def.id);
      est.satisfaction = Number(clamp(est.satisfaction + 10, 0, 100).toFixed(1));
      tickGovernmentMonthly(state, rng, false);
      tickControlMonthly(state, false);
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'click' };
    }

    case 'REVOKE_PRIVILEGE': {
      const est = player.estates[command.estateId];
      if (!est) return { handled: true };
      const idx = est.privileges.indexOf(command.privilegeId);
      if (idx === -1) return { handled: true };
      if (est.satisfaction < 25) return { handled: true }; // Too angry to revoke safely

      est.privileges.splice(idx, 1);
      est.satisfaction = Number(clamp(est.satisfaction - 14, 0, 100).toFixed(1));
      player.stability = Number(clamp(player.stability - 4, -100, 100).toFixed(1));
      tickGovernmentMonthly(state, rng, false);
      tickControlMonthly(state, false);
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'click' };
    }

    case 'ENACT_LAW': {
      const cat = state.lawCategories.find((c) => c.id === command.categoryId);
      const opt = cat?.options.find((o) => o.id === command.optionId);
      if (!cat || !opt) return { handled: true };
      if (player.laws[cat.id] === opt.id) return { handled: true };

      player.laws[cat.id] = opt.id;
      player.stability = Number(clamp(player.stability - 6, -100, 100).toFixed(1));
      tickGovernmentMonthly(state, rng, false);
      tickControlMonthly(state, false);
      tickEconomyMonthly(state, false);
      addNotification(state, {
        title: `Law Enacted: ${opt.name}`,
        body: `${cat.name} shifted to ${opt.name} (-6 Stability).`,
        severity: 'info',
        countryId: player.id,
      });
      return { handled: true, soundHint: 'event' };
    }

    case 'CALL_PARLIAMENT': {
      if (player.parliament.inSession || player.parliament.cooldownMonths > 0) {
        return { handled: true };
      }
      const chosen =
        PARLIAMENT_TEMPLATES.find((t) => t.id === command.agendaId) ??
        PARLIAMENT_TEMPLATES[Math.floor(rng() * PARLIAMENT_TEMPLATES.length)] ??
        PARLIAMENT_TEMPLATES[0];

      const baseCost = Math.max(20, Math.round(player.monthlyBalance.totalIncome * 2.5));
      const agenda: ParliamentAgenda = {
        id: chosen.id,
        title: chosen.title,
        description: chosen.description,
        support: Number(clamp(28 + player.crownPower * 0.35, 15, 70).toFixed(1)),
        monthsRemaining: 6,
        rewardEffect: chosen.rewardEffect,
        estateBribeCost: {
          crown: 0,
          nobles: Math.round(baseCost * 1.15),
          clergy: Math.round(baseCost * 0.9),
          burghers: Math.round(baseCost * 1.0),
          commoners: Math.round(baseCost * 0.8),
        },
      };

      player.parliament.inSession = true;
      player.parliament.agenda = agenda;
      addNotification(state, {
        title: 'Parliament Convened!',
        body: `Debate opened on "${agenda.title}". Build 50% support within 6 months to pass it!`,
        severity: 'info',
        countryId: player.id,
      });
      return { handled: true, soundHint: 'event' };
    }

    case 'BRIBE_PARLIAMENT_ESTATE': {
      const parl = player.parliament;
      if (!parl.inSession || !parl.agenda || command.estateId === 'crown') {
        return { handled: true };
      }
      const cost = parl.agenda.estateBribeCost[command.estateId] ?? 30;
      if (player.treasury < cost) return { handled: true };

      player.treasury = Number((player.treasury - cost).toFixed(2));
      const est = player.estates[command.estateId];
      const supportGain = Math.max(12, Math.round((est?.power ?? 18) * 0.85));
      parl.agenda.support = Number(clamp(parl.agenda.support + supportGain, 0, 100).toFixed(1));
      if (est) {
        est.satisfaction = Number(clamp(est.satisfaction + 5, 0, 100).toFixed(1));
      }
      return { handled: true, soundHint: 'coin' };
    }

    case 'ASSIGN_CABINET': {
      const slot = player.cabinet.find((s) => s.id === command.slotId);
      if (!slot) return { handled: true };
      slot.mission = command.mission;
      slot.targetLocationId = command.targetLocationId ?? null;
      slot.targetCountryId = command.targetCountryId ?? null;
      slot.progress = 0;

      // Immediately update control preview if Increase Control changed
      if (command.mission === 'increase_control' || command.mission === null) {
        tickControlMonthly(state, false);
      }
      return { handled: true, soundHint: 'click' };
    }

    default:
      return { handled: false };
  }
}

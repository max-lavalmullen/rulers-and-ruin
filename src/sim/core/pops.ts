// ============================================================================
// EU5 Pop Simulation
// Monthly growth/starvation, climate/winter, war devastation, Black Death
// mortality & immunity, building job promotion/demotion, literacy drift,
// cultural assimilation, religious conversion, and internal migration.
// ============================================================================

import { POP_CLASSES } from '../../shared/constants';
import type { Country, GameState, Location, Pop, PopClass } from '../../shared/types';
import { clamp } from './clock';
import { computeCountryModifiers, type ResolvedCountryModifiers } from './modifiers';

function getOrCreatePopBucket(
  loc: Location,
  popClass: PopClass,
  cultureId: string,
  religionId: string,
  templateLiteracy: number,
  templateSatisfaction: number,
): Pop {
  const existing = loc.pops.find(
    (p) => p.popClass === popClass && p.cultureId === cultureId && p.religionId === religionId,
  );
  if (existing) return existing;

  const created: Pop = {
    id: `pop_${loc.id}_${popClass}_${cultureId}_${religionId}`,
    popClass,
    cultureId,
    religionId,
    size: 0,
    literacy: templateLiteracy,
    satisfaction: templateSatisfaction,
    employed: 0,
    raisedAsLevy: 0,
  };
  loc.pops.push(created);
  return created;
}

function getLocationBuildingSums(state: GameState, loc: Location) {
  let diseaseResistance = 0;
  let literacyGrowth = 0;
  let prosperityGrowth = 0;
  let manpower = 0;
  let levySize = 0;
  const openJobsByClass: Partial<Record<PopClass, number>> = {
    laborers: loc.rgoLevel * 380,
    peasants: Math.max(800, loc.rgoLevel * 600),
  };

  for (const inst of loc.buildings) {
    if (!inst.active || inst.level <= 0) continue;
    const def = state.buildings[inst.buildingId];
    if (!def) continue;
    const lvl = inst.level;
    const staff = Math.max(0.3, inst.staffing);
    if (def.modifiers.diseaseResistance) diseaseResistance += def.modifiers.diseaseResistance * lvl * staff;
    if (def.modifiers.literacyGrowth) literacyGrowth += def.modifiers.literacyGrowth * lvl * staff;
    if (def.modifiers.prosperityGrowth) prosperityGrowth += def.modifiers.prosperityGrowth * lvl * staff;
    if (def.modifiers.manpower) manpower += def.modifiers.manpower * lvl * staff;
    if (def.modifiers.levySize) levySize += def.modifiers.levySize * lvl * staff;

    openJobsByClass[def.employmentClass] =
      (openJobsByClass[def.employmentClass] ?? 0) + def.employmentSize * lvl;
  }

  return {
    diseaseResistance,
    literacyGrowth,
    prosperityGrowth,
    manpower,
    levySize,
    openJobsByClass,
  };
}

/**
 * Recomputes cached summary fields on a single location (`totalPopulation`,
 * `dominantCultureId`, `dominantReligionId`, `literacy`) and cleans up zeroed pops.
 */
export function refreshLocationPopSummaries(loc: Location): void {
  // Merge duplicate keys & prune empty pops
  const merged = new Map<string, Pop>();
  for (const p of loc.pops) {
    if (!Number.isFinite(p.size) || p.size < 0) p.size = 0;
    if (!Number.isFinite(p.raisedAsLevy) || p.raisedAsLevy < 0) p.raisedAsLevy = 0;
    p.size = Math.round(p.size);
    p.employed = Math.min(p.size, Math.max(0, Math.round(p.employed)));
    p.raisedAsLevy = Math.min(p.size, Math.max(0, Math.round(p.raisedAsLevy)));
    if (p.size <= 0 && p.raisedAsLevy <= 0) continue;

    const key = `${p.popClass}|${p.cultureId}|${p.religionId}`;
    const prev = merged.get(key);
    if (!prev) {
      merged.set(key, p);
    } else {
      const totalSize = prev.size + p.size;
      if (totalSize > 0) {
        prev.literacy = (prev.literacy * prev.size + p.literacy * p.size) / totalSize;
        prev.satisfaction = (prev.satisfaction * prev.size + p.satisfaction * p.size) / totalSize;
      }
      prev.size = totalSize;
      prev.employed += p.employed;
      prev.raisedAsLevy += p.raisedAsLevy;
    }
  }
  loc.pops = Array.from(merged.values());

  let totalPop = 0;
  let weightedLit = 0;
  const cultureTotals = new Map<string, number>();
  const religionTotals = new Map<string, number>();

  for (const p of loc.pops) {
    totalPop += p.size;
    weightedLit += p.size * p.literacy;
    cultureTotals.set(p.cultureId, (cultureTotals.get(p.cultureId) ?? 0) + p.size);
    religionTotals.set(p.religionId, (religionTotals.get(p.religionId) ?? 0) + p.size);
  }

  loc.totalPopulation = totalPop;
  loc.literacy = totalPop > 0 ? clamp(weightedLit / totalPop, 0, 100) : 0;

  let topCulture = loc.dominantCultureId;
  let topCultureCount = -1;
  for (const [cid, count] of cultureTotals) {
    if (count > topCultureCount) {
      topCultureCount = count;
      topCulture = cid;
    }
  }
  if (topCulture) loc.dominantCultureId = topCulture;

  let topRel = loc.dominantReligionId;
  let topRelCount = -1;
  for (const [rid, count] of religionTotals) {
    if (count > topRelCount) {
      topRelCount = count;
      topRel = rid;
    }
  }
  if (topRel) loc.dominantReligionId = topRel;
}

/**
 * Recomputes country-level population, literacy, manpower caps, sailors, and
 * available levies (scaled by Control!).
 */
export function refreshCountryDemographics(
  state: GameState,
  modsByCountry?: Map<string, ResolvedCountryModifiers>,
  applyMonthlyRecovery = false,
): void {
  const stats = new Map<
    string,
    { pop: number; litWeighted: number; levies: number; maxManpower: number; maxSailors: number }
  >();

  const modsCache = modsByCountry ?? new Map<string, ResolvedCountryModifiers>();

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || !loc.ownerId) continue;
    const country = state.countries[loc.ownerId];
    if (!country) continue;
    let mods = modsCache.get(country.id);
    if (!mods) {
      mods = computeCountryModifiers(state, country);
      modsCache.set(country.id, mods);
    }
    const bldg = getLocationBuildingSums(state, loc);

    const acc = stats.get(country.id) ?? {
      pop: 0,
      litWeighted: 0,
      levies: 0,
      maxManpower: 1500,
      maxSailors: 300,
    };

    const controlFactor = clamp(loc.control / 100, 0.05, 1);
    const occupiedFactor = loc.controllerId === loc.ownerId ? 1 : 0;

    let locLevies = 0;
    let soldierPop = 0;
    for (const p of loc.pops) {
      acc.pop += p.size;
      acc.litWeighted += p.size * p.literacy;
      const meta = POP_CLASSES[p.popClass];
      if (meta && occupiedFactor > 0) {
        const freeMen = Math.max(0, p.size - p.raisedAsLevy);
        locLevies += freeMen * meta.levyWeight;
      }
      if (p.popClass === 'soldiers') {
        soldierPop += p.size;
      }
    }

    // EU5: Control directly scales available levies & manpower!
    const levyMult = Math.max(0.25, 1 + mods.levySize + bldg.levySize);
    acc.levies += locLevies * controlFactor * levyMult * occupiedFactor;

    const manpowerFromLoc =
      (soldierPop * 1.4 + loc.totalPopulation * 0.045 + bldg.manpower) *
      controlFactor *
      occupiedFactor;
    acc.maxManpower += manpowerFromLoc * Math.max(0.3, 1 + mods.manpowerMod);

    if (loc.isCoastal && occupiedFactor > 0) {
      acc.maxSailors +=
        (loc.totalPopulation * 0.02 + loc.naturalHarbor * 8) * controlFactor;
    }

    stats.set(country.id, acc);
  }

  for (const country of Object.values(state.countries)) {
    const acc = stats.get(country.id);
    if (!acc) {
      country.totalPopulation = 0;
      country.averageLiteracy = 0;
      country.availableLevies = 0;
      country.maxManpower = 1000;
      country.maxSailors = 200;
      continue;
    }

    country.totalPopulation = Math.round(acc.pop);
    country.averageLiteracy = acc.pop > 0 ? clamp(acc.litWeighted / acc.pop, 0, 100) : 0;
    country.availableLevies = Math.round(acc.levies);
    country.maxManpower = Math.max(1500, Math.round(acc.maxManpower));
    country.maxSailors = Math.max(250, Math.round(acc.maxSailors));

    if (applyMonthlyRecovery) {
      // Standard EU5 manpower recovery ~1.2% of max per month (100 months to full)
      const mpGain = Math.max(25, country.maxManpower * 0.014);
      country.manpower = Math.min(country.maxManpower, Math.round(country.manpower + mpGain));

      const sailorGain = Math.max(10, country.maxSailors * 0.018);
      country.sailors = Math.min(country.maxSailors, Math.round(country.sailors + sailorGain));
    } else {
      country.manpower = Math.min(country.maxManpower, Math.round(country.manpower));
      country.sailors = Math.min(country.maxSailors, Math.round(country.sailors));
    }
  }
}

/**
 * Master monthly EU5 Pop simulation tick.
 */
export function tickPopsMonthly(state: GameState, rng: () => number): void {
  const modsByCountry = new Map<string, ResolvedCountryModifiers>();
  const cabinetPromoteCulture = new Map<string, number>(); // locationId -> minister skill
  const cabinetConvertRel = new Map<string, number>();     // locationId -> minister skill
  const cabinetDevelop = new Map<string, number>();        // locationId -> minister skill

  for (const country of Object.values(state.countries)) {
    modsByCountry.set(country.id, computeCountryModifiers(state, country));
    for (const slot of country.cabinet) {
      if (!slot.targetLocationId) continue;
      if (slot.mission === 'promote_culture') {
        cabinetPromoteCulture.set(slot.targetLocationId, slot.skill);
      } else if (slot.mission === 'convert_religion') {
        cabinetConvertRel.set(slot.targetLocationId, slot.skill);
      } else if (slot.mission === 'develop_location') {
        cabinetDevelop.set(slot.targetLocationId, slot.skill);
      }
    }
  }

  // Track besieged / battle locations for war devastation
  const warZoneLocations = new Set<string>();
  for (const b of Object.values(state.battles)) warZoneLocations.add(b.locationId);
  for (const s of Object.values(state.sieges)) warZoneLocations.add(s.locationId);

  const isWinter = state.season === 'winter';
  const blackDeath = state.situations.black_death;
  const migrationOutflows: Array<{
    from: Location;
    to: Location;
    popClass: PopClass;
    cultureId: string;
    religionId: string;
    amount: number;
    literacy: number;
    satisfaction: number;
  }> = [];

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea) continue;
    const country: Country | undefined = loc.ownerId ? state.countries[loc.ownerId] : undefined;
    const mods = country ? modsByCountry.get(country.id) : undefined;
    const prov = state.provinces[loc.provinceId];
    const bldg = getLocationBuildingSums(state, loc);

    // 1. Update Prosperity, Devastation & Nuclear Radiation Fallout
    const rad = loc.radiationLevel ?? 0;
    if (rad > 0) {
      loc.radiationLevel = Number(Math.max(0, rad - 0.65).toFixed(2));
    }
    const occupied = loc.ownerId !== null && loc.controllerId !== loc.ownerId;
    const inWarZone = warZoneLocations.has(loc.id);
    if (occupied || inWarZone) {
      loc.devastation = clamp(loc.devastation + (inWarZone ? 3.5 : 1.6), 0, 100);
      loc.prosperity = clamp(loc.prosperity - (inWarZone ? 3.2 : 1.5) - rad * 0.04, 0, 100);
    } else {
      loc.devastation = clamp(loc.devastation - 1.4, 0, 100);
      const starving = prov && prov.foodStockpile <= 0 && prov.foodBalance < -0.5;
      const devSkill = cabinetDevelop.get(loc.id) ?? 0;
      const prosDelta = starving
        ? -2.0 - rad * 0.045
        : 0.35 +
          bldg.prosperityGrowth +
          (mods?.prosperityGrowth ?? 0) +
          (devSkill > 0 ? 0.8 + devSkill * 0.015 : 0) -
          loc.diseaseIntensity * 0.03 -
          rad * 0.045;
      loc.prosperity = clamp(loc.prosperity + prosDelta, 0, 100);
    }

    // 2. Provincial Food Status & Winter Effects
    const provStockRatio =
      prov && prov.foodCapacity > 0 ? prov.foodStockpile / prov.foodCapacity : 0.5;
    const isStarving = Boolean(prov && prov.foodStockpile <= 0 && prov.foodBalance < -0.4);
    const hasFoodSurplus = Boolean(prov && prov.foodBalance > 0.2 && provStockRatio > 0.15);

    let climateGrowthMod = 0;
    if (isWinter) {
      if (loc.climate === 'subarctic' || loc.climate === 'alpine') climateGrowthMod = -0.0012;
      else if (loc.climate === 'continental') climateGrowthMod = -0.0005;
    } else if (loc.climate === 'mediterranean' || loc.climate === 'temperate') {
      climateGrowthMod = 0.0002;
    }

    // 3. Disease / Black Death Mortality Rate
    let diseaseMortalityRate = 0;
    if (loc.diseaseIntensity > 0.5) {
      const quarantineBonus = country?.quarantineActive ? 0.34 : 0;
      const resistance = clamp(
        bldg.diseaseResistance + quarantineBonus + loc.diseaseImmunity * 0.006,
        0,
        0.85,
      );
      diseaseMortalityRate = (loc.diseaseIntensity / 100) * 0.046 * (1 - resistance);
      // Build herd immunity over time
      loc.diseaseImmunity = clamp(loc.diseaseImmunity + 3.2, 0, 95);
      // Immunity naturally wears down intensity
      if (loc.diseaseImmunity > 45) {
        loc.diseaseIntensity = clamp(
          loc.diseaseIntensity - (loc.diseaseImmunity - 40) * 0.18,
          0,
          100,
        );
      }
    } else if (loc.diseaseImmunity > 0) {
      // Very slow generational immunity fade over decades
      loc.diseaseImmunity = Math.max(0, loc.diseaseImmunity - 0.08);
    }

    // Compute local clergy share for literacy bonus
    let clergyCount = 0;
    let totalNow = 0;
    const classCounts: Partial<Record<PopClass, number>> = {};
    for (const p of loc.pops) {
      totalNow += p.size;
      classCounts[p.popClass] = (classCounts[p.popClass] ?? 0) + p.size;
      if (p.popClass === 'clergy') clergyCount += p.size;
    }
    const clergyShare = totalNow > 0 ? clergyCount / totalNow : 0;

    // 4. Growth, Mortality, Satisfaction & Literacy per Pop
    let locDeathsFromDisease = 0;
    const baseMonthlyGrowth =
      0.00075 +
      (hasFoodSurplus ? 0.0011 : 0) +
      (loc.prosperity / 100) * 0.0009 +
      (mods?.popGrowth ?? 0) * 0.001 +
      climateGrowthMod -
      (loc.devastation / 100) * 0.0038 -
      (rad / 100) * 0.012 -
      (isStarving ? 0.015 : 0);

    for (const p of loc.pops) {
      if (p.size <= 0) continue;

      // Disease casualties
      if (diseaseMortalityRate > 0) {
        const urbanMult = p.popClass === 'burghers' || p.popClass === 'laborers' ? 1.15 : 1.0;
        const deaths = Math.floor(p.size * diseaseMortalityRate * urbanMult * (0.85 + rng() * 0.3));
        if (deaths > 0) {
          const actual = Math.min(p.size - 1, deaths);
          if (actual > 0) {
            p.size -= actual;
            locDeathsFromDisease += actual;
          }
        }
      }

      // Natural growth / starvation
      // Modern cities have slower natural growth. Keep famine and war losses intact.
      const growth = state.date.year >= 1995 && baseMonthlyGrowth > 0
        ? baseMonthlyGrowth * (0.2 + (100 - loc.literacy) / 160)
        : baseMonthlyGrowth;
      const deltaFloat = p.size * growth;
      let delta = Math.trunc(deltaFloat);
      const frac = Math.abs(deltaFloat - delta);
      if (rng() < frac) {
        delta += deltaFloat >= 0 ? 1 : -1;
      }
      p.size = Math.max(1, p.size + delta);

      // Literacy drift
      const meta = POP_CLASSES[p.popClass];
      const targetLit = clamp(
        (meta?.baseLiteracy ?? 8) +
          clergyShare * 180 +
          bldg.literacyGrowth * 22 +
          loc.prosperity * 0.16 +
          (mods?.literacyGrowth ?? 0) * 35,
        1,
        98,
      );
      const litDiff = targetLit - p.literacy;
      const litStep = litDiff * (state.date.year >= 1995 && loc.district !== 'campus' ? 0.004 : 0.018) + (litDiff > 0 ? bldg.literacyGrowth * 0.12 : 0);
      p.literacy = clamp(p.literacy + litStep, 0, 100);

      // Satisfaction convergence
      const estateId = meta?.estateId ?? 'commoners';
      const estateSat = country?.estates[estateId]?.satisfaction ?? 55;
      const cultureMatch =
        !country ||
        p.cultureId === country.primaryCultureId ||
        country.acceptedCultureIds.includes(p.cultureId);
      const relMatch = !country || p.religionId === country.religionId;
      const targetSat = clamp(
        estateSat +
          (loc.prosperity - 40) * 0.25 -
          loc.devastation * 0.45 -
          rad * 0.35 -
          (isStarving ? 25 : 0) -
          (loc.diseaseIntensity > 20 ? 12 : 0) +
          (cultureMatch ? 4 : -10) +
          (relMatch ? 3 : -10),
        5,
        100,
      );
      p.satisfaction = clamp(p.satisfaction + (targetSat - p.satisfaction) * 0.14, 0, 100);
    }

    if (locDeathsFromDisease > 0 && blackDeath && blackDeath.active) {
      blackDeath.deathsTotal = (blackDeath.deathsTotal ?? 0) + locDeathsFromDisease;
    }

    // 5. Pop Promotion / Demotion toward open Building & RGO jobs
    const promoMult = Math.max(0.3, 1 + (mods?.popPromotionSpeed ?? 0));
    const promoTargets: PopClass[] = ['laborers', 'burghers', 'clergy', 'soldiers', 'nobles'];
    const peasantPops = loc.pops.filter(
      (p) => (p.popClass === 'peasants' || p.popClass === 'tribesmen') && p.size > 40,
    );

    if (peasantPops.length > 0) {
      for (const targetClass of promoTargets) {
        const needed = bldg.openJobsByClass[targetClass] ?? 0;
        const current = classCounts[targetClass] ?? 0;
        if (needed > current + 15) {
          const shortfall = needed - current;
          const donor = peasantPops[0];
          const maxPromote = Math.min(
            Math.floor(shortfall * 0.14 * promoMult),
            Math.floor(donor.size * 0.04 * promoMult),
          );
          if (maxPromote >= 5) {
            donor.size -= maxPromote;
            const dest = getOrCreatePopBucket(
              loc,
              targetClass,
              donor.cultureId,
              donor.religionId,
              Math.max(donor.literacy, POP_CLASSES[targetClass].baseLiteracy * 0.5),
              donor.satisfaction,
            );
            dest.size += maxPromote;
            classCounts[targetClass] = current + maxPromote;
          }
        }
      }
    }

    // Mild demotion if heavily overstaffed urban classes have no jobs
    for (const demoteClass of ['burghers', 'laborers'] as PopClass[]) {
      const needed = (bldg.openJobsByClass[demoteClass] ?? 0) * 1.4 + 250;
      const current = classCounts[demoteClass] ?? 0;
      if (current > needed && loc.prosperity < 45) {
        const bucket = loc.pops.find((p) => p.popClass === demoteClass && p.size > 80);
        if (bucket) {
          const demote = Math.min(Math.floor((current - needed) * 0.05), Math.floor(bucket.size * 0.03));
          if (demote >= 5) {
            bucket.size -= demote;
            const peasant = getOrCreatePopBucket(
              loc,
              'peasants',
              bucket.cultureId,
              bucket.religionId,
              bucket.literacy,
              bucket.satisfaction,
            );
            peasant.size += demote;
          }
        }
      }
    }

    // 6. Cultural Assimilation & Religious Conversion
    if (country && loc.controllerId === country.id) {
      const isIntegrated =
        loc.coreIds.includes(country.id) || loc.integratedBy.includes(country.id) || loc.isCapital;
      const promoteSkill = cabinetPromoteCulture.get(loc.id) ?? 0;
      const convertSkill = cabinetConvertRel.get(loc.id) ?? 0;

      const assimRate =
        (isIntegrated ? 0.002 : 0.0005) * Math.max(0.3, 1 + (mods?.assimilationSpeed ?? 0)) +
        (promoteSkill > 0 ? 0.022 + promoteSkill * 0.0004 : 0);

      const convRate =
        0.0022 * Math.max(0.3, 1 + (mods?.conversionSpeed ?? 0)) +
        (convertSkill > 0 ? 0.026 + convertSkill * 0.00045 : 0);

      const snapshotPops = [...loc.pops];
      for (const p of snapshotPops) {
        if (p.size < 10) continue;

        // Cultural assimilation (skip accepted cultures unless Cabinet explicitly promotes)
        const shouldAssimilate =
          p.cultureId !== country.primaryCultureId &&
          (promoteSkill > 0 || !country.acceptedCultureIds.includes(p.cultureId));
        if (shouldAssimilate && assimRate > 0) {
          const moved = Math.floor(p.size * assimRate);
          if (moved >= 2 && moved < p.size) {
            p.size -= moved;
            const target = getOrCreatePopBucket(
              loc,
              p.popClass,
              country.primaryCultureId,
              p.religionId,
              p.literacy,
              p.satisfaction,
            );
            target.size += moved;
          }
        }

        // Religious conversion
        if (p.religionId !== country.religionId && convRate > 0) {
          const moved = Math.floor(p.size * convRate);
          if (moved >= 2 && moved < p.size) {
            p.size -= moved;
            const target = getOrCreatePopBucket(
              loc,
              p.popClass,
              p.cultureId,
              country.religionId,
              p.literacy,
              p.satisfaction,
            );
            target.size += moved;
          }
        }
      }
    }

    // 7. Internal Migration (toward prosperous / safe same-country towns)
    if (country && (isStarving || loc.devastation > 18 || loc.prosperity < 35)) {
      let bestTarget: Location | null = null;
      let bestScore = loc.prosperity + 14;

      for (const adjId of loc.adjacentIds) {
        const adj = state.locations[adjId];
        if (!adj || adj.isSea || adj.ownerId !== country.id || adj.controllerId !== country.id) {
          continue;
        }
        const score = adj.prosperity - adj.devastation * 0.8 - adj.diseaseIntensity * 0.5 + adj.development * 0.25;
        if (score > bestScore) {
          bestScore = score;
          bestTarget = adj;
        }
      }

      if (bestTarget) {
        const migRate =
          (isStarving ? 0.012 : 0.004) * Math.max(0.4, 1 + (mods?.migrationSpeed ?? 0));
        const migrantPop = loc.pops.find(
          (p) => (p.popClass === 'peasants' || p.popClass === 'laborers') && p.size > 120,
        );
        if (migrantPop) {
          const amount = Math.floor(migrantPop.size * migRate);
          if (amount >= 10) {
            migrantPop.size -= amount;
            migrationOutflows.push({
              from: loc,
              to: bestTarget,
              popClass: migrantPop.popClass,
              cultureId: migrantPop.cultureId,
              religionId: migrantPop.religionId,
              amount,
              literacy: migrantPop.literacy,
              satisfaction: migrantPop.satisfaction,
            });
          }
        }
      }
    }
  }

  // Apply queued migrations
  for (const m of migrationOutflows) {
    const dest = getOrCreatePopBucket(
      m.to,
      m.popClass,
      m.cultureId,
      m.religionId,
      m.literacy,
      m.satisfaction,
    );
    dest.size += m.amount;
  }

  // Refresh all location & country summaries + monthly manpower/sailors recovery
  for (const loc of Object.values(state.locations)) {
    if (!loc.isSea) {
      refreshLocationPopSummaries(loc);
    }
  }
  refreshCountryDemographics(state, modsByCountry, true);
}

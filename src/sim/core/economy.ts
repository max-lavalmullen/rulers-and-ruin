// ============================================================================
// EU5 Dynamic Markets, RGOs, Production Chains, Food/Granaries,
// Inter-Market Trade Routes, Construction & Country Budgets
// ============================================================================

import {
  ESTATE_LIST,
  POP_CLASSES,
  SHIP_STATS,
  UNIT_STATS,
} from '../../shared/constants';
import type {
  BuildingInstance,
  Country,
  EstateId,
  GameState,
  Location,
  Market,
  TradeRoute,
} from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';
import { MAINTENANCE, SHIP_UPKEEP, buildingCost, modernBuilding, DISTRICTS, PRIORITIES, districtCost } from '../../shared/strategy';
import { addNotification, clamp } from './clock';
import { recomputeCountryProximity } from './control';
import { computeCountryModifiers, type ResolvedCountryModifiers } from './modifiers';

export type CoreSoundHint = 'coin' | 'build' | 'click';

/**
 * Daily construction queue tick across all locations.
 */
export function tickConstructionDaily(state: GameState): 'build' | undefined {
  let playerCompleted = false;

  for (const loc of Object.values(state.locations)) {
    if (loc.isSea || (!loc.districtProject && !loc.constructionQueue.length)) continue;
    if (!loc.ownerId || loc.controllerId !== loc.ownerId) continue;
    const owner = state.countries[loc.ownerId];
    const work = owner?.priority === 'works' && state.dayCount % 2 === 0 ? 2 : 1;
    const project = loc.districtProject;
    if (project && (project.daysLeft -= work) <= 0) {
      const def = DISTRICTS[project.kind];
      loc.district = project.kind;
      delete loc.districtProject;
      loc.development = Math.min(100, loc.development + def.dev);
      if (project.kind === 'depot') {
        loc.roadLevel = Math.min(3, loc.roadLevel + 1);
        if (owner) recomputeCountryProximity(state, owner);
      }
      if (project.kind === 'campus') {
        for (const pop of loc.pops) pop.literacy = Math.min(100, pop.literacy + 8);
      }
      if (loc.ownerId === state.playerCountryId) {
        playerCompleted = true;
        addNotification(state, { title: def.name + ' completed in ' + loc.name,
          body: def.effect, countryId: loc.ownerId, locationId: loc.id, severity: 'good' });
      }
    }

    for (let i = loc.constructionQueue.length - 1; i >= 0; i--) {
      const item = loc.constructionQueue[i];
      item.daysRemaining -= work;

      if (item.daysRemaining <= 0) {
        loc.constructionQueue.splice(i, 1);
        const def = state.buildings[item.buildingId];
        if (!def) continue;

        const existing = loc.buildings.find((b) => b.buildingId === item.buildingId);
        if (existing) {
          existing.level = Math.min(def.maxLevel, existing.level + 1);
          existing.active = true;
        } else {
          const inst: BuildingInstance = {
            buildingId: item.buildingId,
            level: 1,
            staffing: 0.75,
            profitability: 0,
            active: true,
          };
          loc.buildings.push(inst);
        }

        if (def.modifiers.fortLevel) {
          loc.fortLevel = Math.min(4, loc.fortLevel + def.modifiers.fortLevel);
          loc.maxGarrison = Math.max(loc.maxGarrison, loc.fortLevel * 1000);
          loc.garrison = Math.min(loc.maxGarrison, loc.garrison + 400);
        }

        if (def.modifiers.foodCapacity) {
          const prov = state.provinces[loc.provinceId];
          if (prov) {
            prov.granaryLevel += 1;
          }
        }

        if (loc.ownerId === state.playerCountryId) {
          playerCompleted = true;
          addNotification(state, {
            title: `${def.name} Built in ${loc.name}`,
            body: `Construction of ${def.name} is complete and ready to employ locals.`,
            severity: 'good',
            locationId: loc.id,
            countryId: loc.ownerId,
          });
        }
      }
    }
  }

  return playerCompleted ? 'build' : undefined;
}

function getSeasonFoodMultiplier(season: GameState['season']): number {
  switch (season) {
    case 'spring':
      return 1.05;
    case 'summer':
      return 1.25;
    case 'autumn':
      return 1.2;
    case 'winter':
      return 0.62;
  }
}

function getMarketCenterDistance(state: GameState, fromMarket: Market, toMarket: Market): number {
  const a = state.locations[fromMarket.centerLocationId];
  const b = state.locations[toMarket.centerLocationId];
  if (!a || !b) return 999;
  const dx = a.centroid[0] - b.centroid[0];
  const dy = a.centroid[1] - b.centroid[1];
  return Math.hypot(dx, dy);
}

/**
 * Computes optimal automated trade routes for a country using its remaining
 * Trade Capacity across markets.
 */
export function autoOptimizeTradeForCountry(
  state: GameState,
  countryId: string,
  replaceManual = false,
): number {
  const country = state.countries[countryId];
  if (!country) return 0;

  // Remove automated routes (and optionally manual if requested)
  state.tradeRoutes = state.tradeRoutes.filter(
    (r) => r.ownerCountryId !== countryId || (!r.isAutomated && !replaceManual),
  );

  // Track capacity already used by manual routes
  const usedByMarket = new Map<string, number>();
  for (const r of state.tradeRoutes) {
    if (r.ownerCountryId === countryId) {
      usedByMarket.set(r.fromMarketId, (usedByMarket.get(r.fromMarketId) ?? 0) + r.capacityUsed);
    }
  }

  const markets = Object.values(state.markets);
  if (markets.length < 2) return 0;

  const mods = computeCountryModifiers(state, country);
  const tradeProfitMult = Math.max(0.4, 1 + mods.tradeProfit);
  let created = 0;

  for (const fromMarket of markets) {
    const totalCap = fromMarket.tradeCapacityByCountry[countryId] ?? 0;
    let remainingCap = totalCap - (usedByMarket.get(fromMarket.id) ?? 0);
    if (remainingCap < 1.5) continue;

    // Candidate profitable arbitrage opportunities from `fromMarket`
    interface Candidate {
      toMarket: Market;
      goodId: string;
      spread: number;
      maxVol: number;
      distance: number;
    }
    const candidates: Candidate[] = [];

    for (const toMarket of markets) {
      if (toMarket.id === fromMarket.id) continue;
      const dist = getMarketCenterDistance(state, fromMarket, toMarket);
      if (dist > 125) continue; // Reachable global trade range

      // Skip embargoed market centers
      const toCenterOwner = state.locations[toMarket.centerLocationId]?.ownerId;
      if (toCenterOwner && country.embargoes.includes(toCenterOwner)) continue;

      for (const goodId of Object.keys(state.goods)) {
        const fromPrice = fromMarket.goodsPrices[goodId] ?? state.goods[goodId].basePrice;
        const toPrice = toMarket.goodsPrices[goodId] ?? state.goods[goodId].basePrice;
        const fromSupply = fromMarket.goodsSupply[goodId] ?? 0;
        const transportCost = 0.15 + dist * 0.006;
        const spread = (toPrice - fromPrice - transportCost) * tradeProfitMult;

        if (spread > 0.25 && fromSupply > 0.8) {
          candidates.push({
            toMarket,
            goodId,
            spread,
            maxVol: Math.min(fromSupply * 0.45, remainingCap),
            distance: dist,
          });
        }
      }
    }

    candidates.sort((a, b) => b.spread - a.spread);

    let routesHere = 0;
    for (const cand of candidates) {
      if (remainingCap < 1.2 || routesHere >= 3) break;
      const vol = clamp(Math.min(cand.maxVol, remainingCap * 0.6), 1, 14);
      const capCost = vol * (0.85 + cand.distance * 0.005);
      if (capCost > remainingCap) continue;

      const route: TradeRoute = {
        id: `tr_auto_${countryId}_${fromMarket.id}_${cand.toMarket.id}_${cand.goodId}`,
        ownerCountryId: countryId,
        fromMarketId: fromMarket.id,
        toMarketId: cand.toMarket.id,
        goodId: cand.goodId,
        volume: Number(vol.toFixed(2)),
        capacityUsed: Number(capCost.toFixed(2)),
        profitPerMonth: Number((cand.spread * vol).toFixed(2)),
        isAutomated: true,
      };
      state.tradeRoutes.push(route);
      remainingCap -= capCost;
      routesHere += 1;
      created += 1;
    }
  }

  return created;
}

/**
 * Full monthly EU5 Economy tick:
 * RGO extraction -> Building production -> Pop demand & Food/Granaries ->
 * Trade Routes -> Dynamic Market Price Discovery -> Country Monthly Budgets.
 */
export function tickEconomyMonthly(state: GameState, applyTreasuryDelta = true): void {
  const modsByCountry = new Map<string, ResolvedCountryModifiers>();
  const cabinetTradeBoost = new Map<string, number>();

  for (const country of Object.values(state.countries)) {
    modsByCountry.set(country.id, computeCountryModifiers(state, country));
    for (const slot of country.cabinet) {
      if (slot.mission === 'boost_trade') {
        cabinetTradeBoost.set(
          country.id,
          (cabinetTradeBoost.get(country.id) ?? 0) + 4 + slot.skill * 0.08,
        );
      }
    }
  }

  // 1. Initialize Market accumulators
  const goodIds = Object.keys(state.goods);
  for (const market of Object.values(state.markets)) {
    for (const gid of goodIds) {
      market.goodsSupply[gid] = 0;
      market.goodsDemand[gid] = 0;
      if (!Number.isFinite(market.goodsPrices[gid])) {
        market.goodsPrices[gid] = state.goods[gid].basePrice;
      }
      if (!Number.isFinite(market.goodsStockpile[gid])) {
        market.goodsStockpile[gid] = 10;
      }
    }
    market.tradeCapacityByCountry = {};
    market.merchantPowerByCountry = {};
    market.foodBalance = 0;
  }

  // 2. Initialize Province Food accumulators
  const provFoodProd = new Map<string, number>();
  const provFoodCons = new Map<string, number>();
  const provFoodCap = new Map<string, number>();

  for (const prov of Object.values(state.provinces)) {
    provFoodProd.set(prov.id, 0);
    provFoodCons.set(prov.id, 0);
    provFoodCap.set(prov.id, 28 + prov.granaryLevel * 22);
  }

  // Track country-level revenue buckets
  interface CountryEconomyAcc {
    regions: number;
    districts: number;
    taxIncome: number;
    crownBaseWealth: number;
    goldIncome: number;
    buildingMaintenance: number;
    fortMaintenance: number;
    tradeIncome: number;
    estateWealthGain: Record<EstateId, number>;
  }
  const econByCountry = new Map<string, CountryEconomyAcc>();
  const getAcc = (cid: string): CountryEconomyAcc => {
    let acc = econByCountry.get(cid);
    if (!acc) {
      acc = {
        regions: 0,
        districts: 0,
        taxIncome: 0,
        crownBaseWealth: 0,
        goldIncome: 0,
        buildingMaintenance: 0,
        fortMaintenance: 0,
        tradeIncome: 0,
        estateWealthGain: { crown: 0, nobles: 0, clergy: 0, burghers: 0, commoners: 0 },
      };
      econByCountry.set(cid, acc);
    }
    return acc;
  };

  const seasonFoodMult = getSeasonFoodMultiplier(state.season);

  // 3. Process every Land Location: RGOs, Buildings, Food, Pop Demand, Local Taxes
  for (const loc of Object.values(state.locations)) {
    if (loc.isSea) continue;
    const market = state.markets[loc.marketId];
    const country = loc.ownerId ? state.countries[loc.ownerId] : undefined;
    const mods = country ? modsByCountry.get(country.id) : undefined;
    const occupied = loc.ownerId !== null && loc.controllerId !== loc.ownerId;
    const accessFactor = clamp(loc.marketAccess / 100, 0.15, 1.0);
    const controlFactor = occupied ? 0 : clamp(loc.control / 100, 0.05, 1.0);

    // Reset pop employment counters
    for (const p of loc.pops) {
      p.employed = 0;
    }

    // Gather local building passive modifiers
    let localRgoBonus = loc.district === 'irrigation' ? (loc.terrain === 'desert' ? 0.7 : 0.35) : 0;
    let localFoodBonus = 0;
    let localFoodCapBonus = 0;
    let localTaxBonus = loc.district === 'depot' ? 0.2 : 0;
    let localTradeCap = 0;

    for (const inst of loc.buildings) {
      if (!inst.active && !occupied && inst.repairDay !== undefined && state.dayCount >= inst.repairDay) {
        inst.active = true;
        delete inst.repairDay;
      }
      if (!inst.active || inst.level <= 0) continue;
      const def = state.buildings[inst.buildingId];
      if (!def) continue;
      const eff = inst.level * Math.max(0.35, inst.staffing);
      if (def.modifiers.rgoOutput) localRgoBonus += def.modifiers.rgoOutput * eff;
      if (def.modifiers.foodProduction) localFoodBonus += def.modifiers.foodProduction * eff;
      if (def.modifiers.foodCapacity) localFoodCapBonus += def.modifiers.foodCapacity * inst.level;
      if (def.modifiers.localTax) localTaxBonus += def.modifiers.localTax * eff;
      if (def.modifiers.tradeCapacity) localTradeCap += def.modifiers.tradeCapacity * eff;
    }

    // 3a. RGO Workforce & Extraction
    const rgoJobs = Math.max(300, loc.rgoLevel * 500);
    let rgoFilled = 0;
    for (const cls of ['laborers', 'peasants', 'slaves', 'tribesmen'] as const) {
      for (const p of loc.pops) {
        if (p.popClass !== cls || rgoFilled >= rgoJobs) continue;
        const avail = Math.max(0, p.size - p.raisedAsLevy - p.employed);
        const take = Math.min(avail, rgoJobs - rgoFilled);
        p.employed += take;
        rgoFilled += take;
      }
    }

    const rgoGood = state.goods[loc.rgoGoodId];
    const isFoodRgo = Boolean(rgoGood && rgoGood.foodValue > 0);
    const workforceRatio = clamp(rgoFilled / rgoJobs, 0.15, 1.0);
    const radPenalty = (loc.radiationLevel ?? 0) * 0.0065;
    const rgoMult = Math.max(
      0.15,
      (1 +
        loc.development * 0.012 +
        loc.prosperity * 0.004 -
        loc.devastation * 0.007 -
        radPenalty +
        localRgoBonus +
        (mods?.rgoOutput ?? 0)) *
        (isFoodRgo ? seasonFoodMult * (1 + (mods?.foodOutput ?? 0)) : 1.0) *
        (occupied ? 0.5 : 1.0),
    );
    loc.rgoOutput = Number((loc.rgoLevel * (0.8 + workforceRatio * 1.1) * rgoMult).toFixed(2));

    if (market && rgoGood) {
      market.goodsSupply[rgoGood.id] = (market.goodsSupply[rgoGood.id] ?? 0) + loc.rgoOutput;
    }

    // 3b. Building Production Chains & Profitability
    let buildingProfitTotal = 0;
    let buildingMaintHere = 0;

    for (const inst of loc.buildings) {
      const def = state.buildings[inst.buildingId];
      if (!def || inst.level <= 0 || !inst.active) continue;

      const jobsNeeded = Math.max(1, def.employmentSize * inst.level);
      let jobsFilled = 0;
      for (const p of loc.pops) {
        if (p.popClass !== def.employmentClass || jobsFilled >= jobsNeeded) continue;
        const avail = Math.max(0, p.size - p.raisedAsLevy - p.employed);
        const take = Math.min(avail, jobsNeeded - jobsFilled);
        p.employed += take;
        jobsFilled += take;
      }
      // Fallback to peasants at 65% efficiency if urban pops are still promoting
      if (jobsFilled < jobsNeeded && def.employmentClass !== 'peasants') {
        for (const p of loc.pops) {
          if (p.popClass !== 'peasants' || jobsFilled >= jobsNeeded) continue;
          const avail = Math.max(0, p.size - p.raisedAsLevy - p.employed);
          const take = Math.min(avail, Math.floor((jobsNeeded - jobsFilled) * 0.65));
          p.employed += take;
          jobsFilled += take;
        }
      }

      inst.staffing = clamp(jobsFilled / jobsNeeded, 0.1, 1.0);
      const scale =
        inst.level *
        inst.staffing *
        accessFactor *
        Math.max(0.25, 1 + (mods?.buildingOutput ?? 0) - radPenalty) *
        (occupied ? 0.35 : 1.0);

      let inputCost = 0;
      let outputValue = 0;

      if (market) {
        for (const [gid, qty] of Object.entries(def.inputs)) {
          const amount = qty * scale;
          const price = market.goodsPrices[gid] ?? state.goods[gid]?.basePrice ?? 2;
          inputCost += amount * price;
          market.goodsDemand[gid] = (market.goodsDemand[gid] ?? 0) + amount;
        }
        for (const [gid, qty] of Object.entries(def.outputs)) {
          const amount = qty * scale;
          const price = market.goodsPrices[gid] ?? state.goods[gid]?.basePrice ?? 2;
          outputValue += amount * price;
          market.goodsSupply[gid] = (market.goodsSupply[gid] ?? 0) + amount;
        }
      }

      const maint = def.maintenance * inst.level * 0.45;
      inst.profitability = Number((outputValue - inputCost - maint).toFixed(2));

      buildingMaintHere += maint;
      if (inst.profitability > 0) {
        buildingProfitTotal += inst.profitability;
      }
    }

    // 3c. Local Food Production & Pop Consumption
    let peasantCount = 0;
    let burgherCount = 0;
    let foodCons = 0;

    for (const p of loc.pops) {
      const meta = POP_CLASSES[p.popClass];
      foodCons += (p.size / 1000) * (meta?.foodNeed ?? 1.0);
      if (p.popClass === 'peasants' || p.popClass === 'tribesmen') peasantCount += p.size;
      if (p.popClass === 'burghers') burgherCount += p.size;

      // Pop consumer good demand on Market
      if (market && p.size > 0) {
        const k = p.size / 4000;
        if (market.goodsDemand.cloth !== undefined) market.goodsDemand.cloth += k * 0.45;
        if (market.goodsDemand.salt !== undefined) market.goodsDemand.salt += k * 0.35;
        if (p.popClass === 'nobles' || p.popClass === 'burghers') {
          if (market.goodsDemand.wine !== undefined) market.goodsDemand.wine += k * 0.9;
          if (market.goodsDemand.fine_cloth !== undefined) market.goodsDemand.fine_cloth += k * 0.65;
          if (market.goodsDemand.spices !== undefined) market.goodsDemand.spices += k * 0.45;
        }
        if (p.popClass === 'clergy') {
          if (market.goodsDemand.paper !== undefined) market.goodsDemand.paper += k * 0.7;
          if (market.goodsDemand.books !== undefined) market.goodsDemand.books += k * 0.55;
        }
        if (p.popClass === 'laborers' || p.popClass === 'peasants') {
          if (market.goodsDemand.tools !== undefined) market.goodsDemand.tools += k * 0.35;
        }
        if (p.popClass === 'soldiers') {
          if (market.goodsDemand.weaponry !== undefined) market.goodsDemand.weaponry += k * 0.85;
        }
      }
    }

    const rgoFood = isFoodRgo && rgoGood ? loc.rgoOutput * rgoGood.foodValue : 0;
    const subsistenceFood =
      (peasantCount / 1000) *
      1.08 *
      seasonFoodMult *
      Math.max(0.4, 1 + (mods?.foodOutput ?? 0) - loc.devastation * 0.005);
    // Mechanized farms and distributed food supply replace part of subsistence
    // production. Occupation, damage and poor market access can still cut deliveries.
    const modernFood = country?.researchedAdvanceIds.includes('green_revolution')
      ? foodCons * (0.65 + 0.24 * accessFactor + (country.priority === 'works' ? 0.1 : 0)) *
        (occupied ? 0.4 : 1) * Math.max(0, 1 - loc.devastation / 100 - radPenalty)
      : 0;
    const foodProd = rgoFood + subsistenceFood + localFoodBonus + modernFood +
      (loc.district === 'irrigation' ? 30 + foodCons * 0.25 : 0);

    loc.foodProduction = Number(foodProd.toFixed(2));
    loc.foodConsumption = Number(foodCons.toFixed(2));

    provFoodProd.set(loc.provinceId, (provFoodProd.get(loc.provinceId) ?? 0) + foodProd);
    provFoodCons.set(loc.provinceId, (provFoodCons.get(loc.provinceId) ?? 0) + foodCons);
    provFoodCap.set(
      loc.provinceId,
      (provFoodCap.get(loc.provinceId) ?? 25) +
        (loc.development * 0.35 + localFoodCapBonus) * Math.max(0.5, 1 + (mods?.granaryCapacity ?? 0)),
    );

    if (market) {
      market.foodBalance += foodProd - foodCons;
    }

    // 3d. Market Trade Capacity & Merchant Power
    if (market && country && !occupied) {
      const capFromLoc =
        (loc.isMarketCenter ? 6 : 0.4) +
        (burgherCount / 1200) * controlFactor +
        localTradeCap +
        (loc.isCoastal ? (loc.naturalHarbor / 100) * 1.4 : 0);
      const capScaled = capFromLoc * Math.max(0.3, 1 + (mods?.tradeCapacity ?? 0));
      market.tradeCapacityByCountry[country.id] =
        (market.tradeCapacityByCountry[country.id] ?? 0) + capScaled;

      const powerFromLoc =
        (loc.isMarketCenter ? 15 : 1) +
        (burgherCount / 600) +
        loc.development * 0.3 +
        (loc.isCoastal ? loc.maritimePresence * 0.15 : 0);
      const powerScaled = powerFromLoc * Math.max(0.3, 1 + (mods?.marketPower ?? 0));
      market.merchantPowerByCountry[country.id] =
        (market.merchantPowerByCountry[country.id] ?? 0) + powerScaled;
    }

    // 3e. Country Taxes, Estate Wealth, Gold & Maintenance
    if (country) {
      const acc = getAcc(country.id);
      acc.regions++;
      if (loc.district && !occupied) acc.districts++;
      acc.buildingMaintenance += buildingMaintHere;
      acc.fortMaintenance += loc.fortLevel * 0.85;

      const rgoPrice = (market && rgoGood ? market.goodsPrices[rgoGood.id] : rgoGood?.basePrice) ?? 2;
      const rgoValue = loc.rgoOutput * rgoPrice;

      if (rgoGood && rgoGood.category === 'currency' && !occupied) {
        // Gold / Silver mines feed direct crown coinage
        acc.goldIncome += rgoValue * 0.48 * controlFactor;
      }

      if (!occupied) {
        const taxEff = Math.max(0.25, 1 + (mods?.taxEfficiency ?? 0) + localTaxBonus);
        // Distribute location economic output across estates by Pop tax weight
        let totalPopWeight = 0;
        const weightByEstate: Record<EstateId, number> = {
          crown: 0,
          nobles: 0,
          clergy: 0,
          burghers: 0,
          commoners: 0,
        };
        for (const p of loc.pops) {
          const meta = POP_CLASSES[p.popClass];
          const w = (p.size / 1000) * (meta?.taxWeight ?? 1.0);
          weightByEstate[meta?.estateId ?? 'commoners'] += w;
          totalPopWeight += w;
        }

        const locBaseWealth =
          (rgoValue * 0.12 + buildingProfitTotal * 0.25 + totalPopWeight * 0.16) * controlFactor;
        acc.crownBaseWealth += locBaseWealth;

        if (totalPopWeight > 0) {
          for (const estId of ESTATE_LIST) {
            if (estId === 'crown') continue;
            const share = weightByEstate[estId] / totalPopWeight;
            const gross = locBaseWealth * share;
            const est = country.estates[estId];
            const taxRate = est ? clamp(est.taxRate, 0, 0.75) : 0.2;
            const satMult = est && est.satisfaction < 25 ? 0.65 : 1.0;
            const taxPaid = gross * taxRate * taxEff * satMult;
            acc.taxIncome += taxPaid;
            acc.estateWealthGain[estId] += Math.max(0, gross - taxPaid);
          }
        }
      }
    }
  }

  // Apply Cabinet `boost_trade` bonus to each country's home market
  for (const [countryId, bonus] of cabinetTradeBoost) {
    const country = state.countries[countryId];
    if (!country) continue;
    const capLoc = state.locations[country.capitalLocationId];
    const homeMarket = capLoc ? state.markets[capLoc.marketId] : undefined;
    if (homeMarket) {
      homeMarket.tradeCapacityByCountry[countryId] =
        (homeMarket.tradeCapacityByCountry[countryId] ?? 0) + bonus;
    }
  }

  // 4. Update Provincial Food Stockpiles (Granaries)
  for (const prov of Object.values(state.provinces)) {
    const prod = provFoodProd.get(prov.id) ?? 0;
    const cons = provFoodCons.get(prov.id) ?? 0;
    const cap = Math.max(20, provFoodCap.get(prov.id) ?? 40);
    prov.foodCapacity = Number(cap.toFixed(1));
    prov.foodBalance = Number((prod - cons).toFixed(2));
    if (applyTreasuryDelta) {
      prov.foodStockpile = Number(clamp(prov.foodStockpile + prov.foodBalance, 0, cap).toFixed(1));
    }

    const stockRatio = cap > 0 ? prov.foodStockpile / cap : 0.5;
    for (const locId of prov.locationIds) {
      const loc = state.locations[locId];
      if (loc && !loc.isSea) {
        loc.foodStockpile = Number((stockRatio * 100).toFixed(1));
      }
    }
  }

  // 5. Evaluate Inter-Market Trade Routes & Auto-Rebalance Automated Merchants
  const activeRoutes: TradeRoute[] = [];
  for (const route of state.tradeRoutes) {
    const fromMarket = state.markets[route.fromMarketId];
    const toMarket = state.markets[route.toMarketId];
    const good = state.goods[route.goodId];
    const owner = state.countries[route.ownerCountryId];
    if (!fromMarket || !toMarket || !good || !owner) continue;

    const mods = modsByCountry.get(owner.id) ?? computeCountryModifiers(state, owner);
    const fromPrice = fromMarket.goodsPrices[good.id] ?? good.basePrice;
    const toPrice = toMarket.goodsPrices[good.id] ?? good.basePrice;
    const dist = getMarketCenterDistance(state, fromMarket, toMarket);
    const transportCost = 0.15 + dist * 0.006;
    const spread = (toPrice - fromPrice - transportCost) * Math.max(0.4, 1 + mods.tradeProfit);
    const profit = spread * route.volume;

    // Drop unprofitable automated routes on live monthly ticks so merchants reallocate cleanly
    if (applyTreasuryDelta && route.isAutomated && profit <= 0.15) continue;

    route.profitPerMonth = Number(profit.toFixed(2));
    fromMarket.goodsDemand[good.id] = (fromMarket.goodsDemand[good.id] ?? 0) + route.volume;
    toMarket.goodsSupply[good.id] = (toMarket.goodsSupply[good.id] ?? 0) + route.volume;

    if (profit > 0) {
      getAcc(owner.id).tradeIncome += profit;
    }
    activeRoutes.push(route);
  }
  state.tradeRoutes = activeRoutes;

  // Periodic automated trade route fill for AI & player countries with free capacity
  // Pre-index route counts once & stagger minor nations so 175+ country worlds stay blazing fast
  if (applyTreasuryDelta && state.date.month % 3 === 1) {
    const routeCountByCountry = new Map<string, number>();
    for (const r of state.tradeRoutes) {
      routeCountByCountry.set(r.ownerCountryId, (routeCountByCountry.get(r.ownerCountryId) ?? 0) + 1);
    }
    let idx = 0;
    for (const country of Object.values(state.countries)) {
      const isPriority =
        country.id === state.playerCountryId ||
        (country.greatPowerRank !== undefined && country.greatPowerRank <= 8) ||
        country.greatPowerScore >= 120;
      if (isPriority || (idx % 4 === (state.date.year + state.date.month) % 4)) {
        const existingCount = routeCountByCountry.get(country.id) ?? 0;
        if (existingCount < 2) {
          autoOptimizeTradeForCountry(state, country.id, false);
        }
      }
      idx += 1;
    }
  }

  // 6. Dynamic Market Price Discovery
  for (const market of Object.values(state.markets)) {
    let foodPriceSum = 0;
    let foodGoodsCount = 0;

    for (const good of Object.values(state.goods)) {
      const prev = market.goodsPrices[good.id] ?? good.basePrice;
      market.previousPrices[good.id] = prev;

      const supply = market.goodsSupply[good.id] ?? 0;
      const demand = market.goodsDemand[good.id] ?? 0;
      const ratio = (demand + 0.6) / (supply + 0.6);
      const targetPrice = clamp(
        good.basePrice * Math.pow(ratio, 0.52),
        good.minPrice,
        good.maxPrice,
      );
      const nextPrice = prev + (targetPrice - prev) * 0.24;
      market.goodsPrices[good.id] = Number(nextPrice.toFixed(2));

      const prevStock = market.goodsStockpile[good.id] ?? 10;
      market.goodsStockpile[good.id] = Number(
        clamp(prevStock + (supply - demand) * 0.5, 0, 500).toFixed(1),
      );

      if (good.foodValue > 0) {
        foodPriceSum += nextPrice;
        foodGoodsCount += 1;
      }
    }

    market.foodPrice =
      foodGoodsCount > 0 ? Number((foodPriceSum / foodGoodsCount).toFixed(2)) : 1.5;
    market.foodBalance = Number(market.foodBalance.toFixed(2));
  }

  // 7. Compute Army & Navy Maintenance per Country
  const armyMaintByCountry = new Map<string, number>();
  const militaryStrengthByCountry = new Map<string, number>();
  for (const army of Object.values(state.armies)) {
    const mods = modsByCountry.get(army.ownerId);
    const maintMult = Math.max(0.4, 1 + (mods?.landMaintenanceMod ?? 0));
    let cost = 0;
    let str = 0;
    for (const reg of army.regiments) {
      const base = UNIT_STATS[reg.unitType]?.maintenance ?? 0.5;
      const catMult = reg.category === 'mercenary' ? 2.1 : reg.category === 'levy' ? 0.25 : 1.0;
      cost += base * catMult * maintMult;
      str += reg.strength;
    }
    armyMaintByCountry.set(army.ownerId, (armyMaintByCountry.get(army.ownerId) ?? 0) + cost);
    militaryStrengthByCountry.set(
      army.ownerId,
      (militaryStrengthByCountry.get(army.ownerId) ?? 0) + str,
    );
  }

  const navyMaintByCountry = new Map<string, number>();
  for (const navy of Object.values(state.navies)) {
    let cost = 0;
    for (const sg of navy.ships) {
      cost += (SHIP_STATS[sg.type]?.maintenance ?? 0.35) * sg.count;
    }
    navyMaintByCountry.set(navy.ownerId, (navyMaintByCountry.get(navy.ownerId) ?? 0) + cost);
  }

  // Baseline domestic trade revenue from market merchant power
  for (const market of Object.values(state.markets)) {
    let totalPower = 0;
    for (const p of Object.values(market.merchantPowerByCountry)) totalPower += p;
    if (totalPower <= 0) continue;

    let marketVolumeValue = 0;
    for (const good of Object.values(state.goods)) {
      marketVolumeValue += (market.goodsSupply[good.id] ?? 0) * (market.goodsPrices[good.id] ?? good.basePrice);
    }
    const tradePool = marketVolumeValue * 0.045;
    for (const [cid, power] of Object.entries(market.merchantPowerByCountry)) {
      getAcc(cid).tradeIncome += tradePool * (power / totalPower);
    }
  }

  // 8. Finalize Country Monthly Budgets, Loans, Inflation & Great Power Score
  const colonies = new Map<string,number>();
  for(const b of Object.values(state.spaceBodies??{})){
    if(!b.ownerId || b.id==='sol_earth')continue;
    const support=(b.tier==='solar'?8:20)+Math.min(24,b.population/60000)
      +(b.hasOrbitalShipyard?5:0)+(b.hasDysonRing?12:0)+(b.hasAgiSanctum?9:0);
    colonies.set(b.ownerId,(colonies.get(b.ownerId)??0)+support);
  }
  const fleetUpkeep = new Map<string, number>();
  for (const f of Object.values(state.spaceFleets ?? {})) {
    const cost = f.corvettes * SHIP_UPKEEP.corvette + f.cruisers * SHIP_UPKEEP.cruiser +
      f.dreadnoughts * SHIP_UPKEEP.dreadnought + f.colonyShips * SHIP_UPKEEP.colony_ship;
    fleetUpkeep.set(f.countryId, (fleetUpkeep.get(f.countryId) ?? 0) + cost);
  }
  const taxIncomeSnapshot = new Map<string, number>();
  for (const country of Object.values(state.countries)) {
    const acc = getAcc(country.id);
    taxIncomeSnapshot.set(country.id, acc.taxIncome);
  }

  for (const country of Object.values(state.countries)) {
    const acc = getAcc(country.id);
    const mods = modsByCountry.get(country.id) ?? computeCountryModifiers(state, country);

    country.constructionCostMod = mods.buildingCostMod;
    const crownIncome = (country.crownPower / 100) * acc.crownBaseWealth * 0.28 + 0.6;
    let vassalIncome = 0;
    for (const subId of country.subjects) {
      vassalIncome += (taxIncomeSnapshot.get(subId) ?? 0) * 0.2;
    }
    const diplomaticExpense = country.overlordId ? acc.taxIncome * 0.2 : 0;

    const mintingIncome = country.mintingRate * (acc.crownBaseWealth * 0.15 + 2.5);
    const inflationCostMult = 1 + country.inflation * 0.008;

    const rankCourtBase =
      country.rank === 'empire'
        ? 3.2
        : country.rank === 'kingdom'
          ? 2.0
          : country.rank === 'duchy'
            ? 1.1
            : 0.6;
    const courtMaintenance = (rankCourtBase + country.cabinet.length * 0.4) * inflationCostMult;
    const armyMaintenance = (armyMaintByCountry.get(country.id) ?? 0) * inflationCostMult;
    const navyMaintenance = (navyMaintByCountry.get(country.id) ?? 0) * inflationCostMult;
    const fortMaintenance = acc.fortMaintenance * inflationCostMult;
    const buildingMaintenance = acc.buildingMaintenance * inflationCostMult;

    const refinancing = state.date.year >= 1995 ? Math.max(0,country.loans-3)*0.006 : 0;
    const annualInterestRate = Math.max(0.015, 0.04 * (1 - mods.interestReduction) + refinancing);
    const interestExpense = (country.loans * country.loanSize * annualInterestRate) / 12;

    const totalIncome =
      acc.taxIncome +
      crownIncome +
      acc.tradeIncome +
      acc.goldIncome +
      vassalIncome +
      mintingIncome;
    // Standing commitments grow with the revenue base. Leave a larger share
    // discretionary for small economies where fixed upkeep is significant.
    const modern = state.date.year >= 1995;
    const receipts = Math.max(0, totalIncome - mintingIncome);
    const publicServices = modern ? receipts * (0.42 + 0.36 * receipts / (receipts + 200)) : 0;
    const priorityExpense = modern ? receipts * PRIORITIES[country.priority ?? 'balanced'].share : 0;
    const programExpense = (fleetUpkeep.get(country.id) ?? 0) + receipts *
      ((state.singularity?.programCountryId === country.id ? 0.03 : 0) +
       (country.researchedAdvanceIds.includes('orbital_colonization') ? 0.02 : 0));
    // Aging infrastructure consumes more of a mature tax base. Small budgets
    // have less installed infrastructure and a smaller percentage commitment.
    const aging = clamp((state.date.year-2027)/10,0,1);
    const renewalDiscount = 0.4 * acc.districts / Math.max(1, acc.regions);
    const renewalNeed = aging * receipts * (0.035 + 0.1 * receipts / (receipts + 350)) * (1 - renewalDiscount);
    const colonyExpense = (colonies.get(country.id)??0) * inflationCostMult;
    const upkeep = MAINTENANCE[country.maintenancePolicy??'maintain'];
    const renewalExpense = renewalNeed * upkeep.share;
    if(applyTreasuryDelta && renewalNeed>0){
      const before=country.maintenanceBacklog??0;
      country.maintenanceBacklog=clamp(before+upkeep.change,0,100);
      if(country.id===state.playerCountryId && before<40 && country.maintenanceBacklog>=40)
        addNotification(state,{title:'Deferred repairs are disrupting services',body:'Research, compute and supply are down 20%. Fund an overhaul in Economy.',severity:'warning',countryId:country.id});
    }
    const totalExpense =
      renewalExpense + colonyExpense +
      publicServices + priorityExpense + programExpense +
      armyMaintenance +
      navyMaintenance +
      fortMaintenance +
      buildingMaintenance +
      courtMaintenance +
      interestExpense +
      diplomaticExpense;
    const netBalance = totalIncome - totalExpense;

    country.monthlyBalance = {
      taxIncome: Number(acc.taxIncome.toFixed(2)),
      crownIncome: Number(crownIncome.toFixed(2)),
      tradeIncome: Number(acc.tradeIncome.toFixed(2)),
      goldIncome: Number(acc.goldIncome.toFixed(2)),
      vassalIncome: Number(vassalIncome.toFixed(2)),
      mintingIncome: Number(mintingIncome.toFixed(2)),
      armyMaintenance: Number(armyMaintenance.toFixed(2)),
      navyMaintenance: Number(navyMaintenance.toFixed(2)),
      fortMaintenance: Number(fortMaintenance.toFixed(2)),
      buildingMaintenance: Number(buildingMaintenance.toFixed(2)),
      courtMaintenance: Number(courtMaintenance.toFixed(2)),
      interestExpense: Number(interestExpense.toFixed(2)),
      diplomaticExpense: Number(diplomaticExpense.toFixed(2)),
      publicServices: Number(publicServices.toFixed(2)),
      priorityExpense: Number(priorityExpense.toFixed(2)),
      programExpense: Number(programExpense.toFixed(2)),
      renewalDiscount,
      renewalNeed: Number(renewalNeed.toFixed(2)),
      renewalExpense: Number(renewalExpense.toFixed(2)),
      colonyExpense: Number(colonyExpense.toFixed(2)),
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpense: Number(totalExpense.toFixed(2)),
      netBalance: Number(netBalance.toFixed(2)),
    };

    country.loanSize = Math.max(50, Math.round(totalIncome * 6));

    if (applyTreasuryDelta) {
      // Update estate accumulated wealth
      for (const estId of ESTATE_LIST) {
        const est = country.estates[estId];
        if (est && estId !== 'crown') {
          est.wealth = Number(
            clamp(est.wealth * 0.985 + acc.estateWealthGain[estId], 0, 50000).toFixed(1),
          );
        }
      }

      // Inflation dynamics from minting & gold share
      const goldShare = totalIncome > 0 ? acc.goldIncome / totalIncome : 0;
      const inflationDelta = country.mintingRate * 0.12 + goldShare * 0.05 - 0.02;
      country.inflation = Number(clamp(country.inflation + inflationDelta, 0, 50).toFixed(2));

      country.treasury = Number((country.treasury + netBalance).toFixed(2));

      // Auto-loan if deeply negative
      if (country.treasury < -country.loanSize * 0.15 && country.loans < 20) {
        country.loans += 1;
        country.treasury = Number((country.treasury + country.loanSize).toFixed(2));
        country.inflation = Number(clamp(country.inflation + 0.4, 0, 50).toFixed(2));
        if (country.id === state.playerCountryId) {
          addNotification(state, {
            title: modern ? 'Emergency borrowing' : 'Royal Loan Taken',
            body: `The treasury ran short; bankers extended a loan of ${country.loanSize} ducats.`,
            severity: 'warning',
            countryId: country.id,
          });
        }
      }
    }

    // Update Great Power Score (including modern Carrier Strike Groups & Nuclear Deterrent)
    const milScore = (militaryStrengthByCountry.get(country.id) ?? 0) / 220;
    const popScore = country.totalPopulation / 2500;
    const econScore = totalIncome * 1.8;
    const instScore = country.embracedInstitutionIds.length * 12;
    const carrierScore = (country.carrierCount ?? 0) * 14;
    const nuclearScore = Math.min(75, Math.sqrt(country.nuclearStockpile ?? 0) * 1.35);
    country.greatPowerScore = Math.round(
      popScore + econScore + milScore + instScore + carrierScore + nuclearScore + country.averageControl * 0.5,
    );
  }
}

/**
 * Handles player Economy, Construction, Infrastructure & Trade commands.
 */
export function handleEconomyCommand(
  state: GameState,
  command: SimCommand,
): { handled: boolean; soundHint?: CoreSoundHint } {
  const player = state.countries[state.playerCountryId];
  if (!player) return { handled: false };

  switch (command.type) {
    case 'SET_MAINTENANCE': {
      if (!(player.monthlyBalance.renewalNeed ?? 0) || !Object.hasOwn(MAINTENANCE, command.policy) ||
          (player.maintenanceUntil ?? 0) > state.dayCount || (player.maintenancePolicy ?? 'maintain') === command.policy)
        return { handled: true };
      player.maintenancePolicy = command.policy;
      player.maintenanceUntil = state.dayCount + 365;
      tickEconomyMonthly(state,false);
      return { handled:true,soundHint:'coin' };
    }
    case 'SET_PRIORITY': {
      if (state.date.year < 1995 || !Object.hasOwn(PRIORITIES, command.priority) ||
          (player.priorityUntil ?? 0) > state.dayCount || (player.priority ?? 'balanced') === command.priority)
        return { handled: true };
      player.priority = command.priority;
      player.priorityUntil = state.dayCount + 365;
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'coin' };
    }
    case 'DEVELOP_DISTRICT':
    case 'CANCEL_DISTRICT': {
      const loc = state.locations[command.locationId];
      if (!loc || state.date.year < 1995 || loc.isSea || loc.ownerId !== player.id ||
          loc.controllerId !== player.id) return { handled: true };
      if (command.type === 'CANCEL_DISTRICT') {
        if (!loc.districtProject) return { handled: true };
        player.treasury += Math.floor(loc.districtProject.cost / 2);
        delete loc.districtProject;
        return { handled: true, soundHint: 'coin' };
      }
      const kind = command.district;
      if (loc.district || loc.districtProject || !Object.hasOwn(DISTRICTS, kind)) return { handled: true };
      const cost = districtCost(loc, kind);
      if (player.treasury < cost) return { handled: true };
      player.treasury -= cost;
      loc.districtProject = { kind, cost, daysLeft: DISTRICTS[kind].days };
      return { handled: true, soundHint: 'build' };
    }
    case 'BUILD_BUILDING': {
      const loc = state.locations[command.locationId];
      const def = state.buildings[command.buildingId];
      if (!loc || !def || loc.isSea) return { handled: true };
      if (loc.ownerId !== player.id || loc.controllerId !== player.id) return { handled: true };
      if (state.date.year >= 1995 && !modernBuilding(def.id)) return { handled: true };
      if (def.coastalOnly && !loc.isCoastal) return { handled: true };
      if (def.requiredAdvanceId && !player.researchedAdvanceIds.includes(def.requiredAdvanceId)) {
        return { handled: true };
      }

      const existing = loc.buildings.find((b) => b.buildingId === def.id);
      const queuedCount = loc.constructionQueue.filter((q) => q.buildingId === def.id).length;
      if ((existing?.level ?? 0) + queuedCount >= def.maxLevel) return { handled: true };

      const cost = buildingCost(def.cost, player);
      if (player.treasury < cost) return { handled: true };

      player.treasury = Number((player.treasury - cost).toFixed(2));
      loc.constructionQueue.push({
        id: `const_${state.dayCount}_${loc.id}_${def.id}_${loc.constructionQueue.length}`,
        buildingId: def.id,
        locationId: loc.id,
        daysRemaining: def.buildDays,
        totalDays: def.buildDays,
        costPaid: cost,
      });
      return { handled: true, soundHint: 'build' };
    }

    case 'CANCEL_CONSTRUCTION': {
      const loc = state.locations[command.locationId];
      if (!loc || loc.ownerId !== player.id) return { handled: true };
      const idx = loc.constructionQueue.findIndex((c) => c.id === command.constructionId);
      if (idx === -1) return { handled: true };
      const [removed] = loc.constructionQueue.splice(idx, 1);
      player.treasury = Number((player.treasury + removed.costPaid * 0.75).toFixed(2));
      return { handled: true, soundHint: 'coin' };
    }

    case 'UPGRADE_ROAD': {
      const loc = state.locations[command.locationId];
      if (!loc || loc.isSea || loc.ownerId !== player.id || loc.controllerId !== player.id) {
        return { handled: true };
      }
      if (loc.roadLevel >= 3) return { handled: true };
      const cost = Math.round((35 + loc.roadLevel * 30) * (1 + player.inflation * 0.008));
      if (player.treasury < cost) return { handled: true };

      player.treasury = Number((player.treasury - cost).toFixed(2));
      loc.roadLevel += 1;
      recomputeCountryProximity(state, player);
      addNotification(state, {
        title: `Roads Expanded in ${loc.name}`,
        body: `Road network upgraded to tier ${loc.roadLevel}, boosting capital Proximity and trade.`,
        severity: 'good',
        locationId: loc.id,
        countryId: player.id,
      });
      return { handled: true, soundHint: 'build' };
    }

    case 'UPGRADE_FORT': {
      const loc = state.locations[command.locationId];
      if (!loc || loc.isSea || loc.ownerId !== player.id || loc.controllerId !== player.id) {
        return { handled: true };
      }
      if (loc.fortLevel >= 4) return { handled: true };
      const cost = Math.round((75 + loc.fortLevel * 65) * (1 + player.inflation * 0.008));
      if (player.treasury < cost) return { handled: true };

      player.treasury = Number((player.treasury - cost).toFixed(2));
      loc.fortLevel += 1;
      loc.maxGarrison = loc.fortLevel * 1000;
      loc.garrison = Math.min(loc.maxGarrison, loc.garrison + 500);
      addNotification(state, {
        title: `Fortifications Strengthened in ${loc.name}`,
        body: `Castle defenses upgraded to level ${loc.fortLevel}.`,
        severity: 'good',
        locationId: loc.id,
        countryId: player.id,
      });
      return { handled: true, soundHint: 'build' };
    }

    case 'SET_MINTING': {
      player.mintingRate = Number(clamp(command.rate, 0, 1).toFixed(2));
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'click' };
    }

    case 'TAKE_LOAN': {
      if (player.loans >= 20) return { handled: true };
      player.loans += 1;
      player.treasury = Number((player.treasury + player.loanSize).toFixed(2));
      player.inflation = Number(clamp(player.inflation + 0.5, 0, 50).toFixed(2));
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'coin' };
    }

    case 'REPAY_LOAN': {
      if (player.loans <= 0 || player.treasury < player.loanSize) return { handled: true };
      player.loans -= 1;
      player.treasury = Number((player.treasury - player.loanSize).toFixed(2));
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'coin' };
    }

    case 'CREATE_TRADE_ROUTE': {
      const fromMarket = state.markets[command.fromMarketId];
      const toMarket = state.markets[command.toMarketId];
      const good = state.goods[command.goodId];
      if (!fromMarket || !toMarket || !good || fromMarket.id === toMarket.id) {
        return { handled: true };
      }

      const dist = getMarketCenterDistance(state, fromMarket, toMarket);
      const vol = clamp(command.volume, 0.5, 25);
      const capCost = vol * (0.85 + dist * 0.005);

      const usedCap = state.tradeRoutes
        .filter((r) => r.ownerCountryId === player.id && r.fromMarketId === fromMarket.id)
        .reduce((s, r) => s + r.capacityUsed, 0);
      const totalCap = fromMarket.tradeCapacityByCountry[player.id] ?? 0;
      if (usedCap + capCost > totalCap + 0.5) return { handled: true };

      const fromPrice = fromMarket.goodsPrices[good.id] ?? good.basePrice;
      const toPrice = toMarket.goodsPrices[good.id] ?? good.basePrice;
      const mods = computeCountryModifiers(state, player);
      const spread = (toPrice - fromPrice - (0.15 + dist * 0.006)) * Math.max(0.4, 1 + mods.tradeProfit);

      const route: TradeRoute = {
        id: `tr_man_${state.dayCount}_${player.id}_${state.tradeRoutes.length}`,
        ownerCountryId: player.id,
        fromMarketId: fromMarket.id,
        toMarketId: toMarket.id,
        goodId: good.id,
        volume: Number(vol.toFixed(2)),
        capacityUsed: Number(capCost.toFixed(2)),
        profitPerMonth: Number((spread * vol).toFixed(2)),
        isAutomated: false,
      };
      state.tradeRoutes.push(route);
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'coin' };
    }

    case 'CANCEL_TRADE_ROUTE': {
      const idx = state.tradeRoutes.findIndex(
        (r) => r.id === command.routeId && r.ownerCountryId === player.id,
      );
      if (idx !== -1) {
        state.tradeRoutes.splice(idx, 1);
        tickEconomyMonthly(state, false);
      }
      return { handled: true, soundHint: 'click' };
    }

    case 'AUTO_OPTIMIZE_TRADE': {
      autoOptimizeTradeForCountry(state, player.id, false);
      tickEconomyMonthly(state, false);
      return { handled: true, soundHint: 'coin' };
    }

    default:
      return { handled: false };
  }
}

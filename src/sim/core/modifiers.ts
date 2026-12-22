// ============================================================================
// EU5 Country Modifier Aggregator
// Consolidates real bilateral Societal Values, Laws, Estate Privileges,
// Researched Advances, Embraced Institutions, and Temporary Country Modifiers.
// ============================================================================

import type { Country, GameState, SocietalValueId } from '../../shared/types';
import { ESTATE_LIST } from '../../shared/constants';

export interface ResolvedCountryModifiers {
  // Economy & Production
  taxEfficiency: number;         // additive multiplier (0 = base 1.0)
  rgoOutput: number;             // additive multiplier
  buildingOutput: number;        // additive multiplier
  foodOutput: number;            // additive multiplier
  granaryCapacity: number;       // additive multiplier
  tradeCapacity: number;         // additive multiplier
  tradeProfit: number;           // additive multiplier
  marketPower: number;           // additive multiplier
  interestReduction: number;     // additive reduction on loan interest
  buildingCostMod: number;       // negative = cheaper

  // Control & Administration
  crownPowerBonus: number;       // flat % added to crown weight
  proximityCostReduction: number; // fraction reduction (e.g. 0.15 = -15% cost)
  controlTargetBonus: number;    // flat bonus to targetControl
  estateSatisfactionBonus: number; // flat bonus to estate target satisfaction
  stabilityCostMod: number;      // negative = cheaper
  subjectLoyalty: number;

  // Pops, Literacy & Culture
  popGrowth: number;             // additive multiplier
  popPromotionSpeed: number;     // additive multiplier
  literacyGrowth: number;        // flat monthly bonus
  researchSpeed: number;         // additive multiplier
  conversionSpeed: number;       // additive multiplier
  assimilationSpeed: number;     // additive multiplier
  migrationSpeed: number;        // additive multiplier
  prosperityGrowth: number;      // flat monthly bonus

  // Military & Naval
  levySize: number;              // additive multiplier
  manpowerMod: number;           // additive multiplier
  landMaintenanceMod: number;    // negative = cheaper
  fortDefense: number;           // additive multiplier
  maritimePresence: number;      // additive multiplier
  discipline: number;            // additive fraction
  morale: number;                // additive fraction
}

export function createBaseModifiers(): ResolvedCountryModifiers {
  return {
    taxEfficiency: 0,
    rgoOutput: 0,
    buildingOutput: 0,
    foodOutput: 0,
    granaryCapacity: 0,
    tradeCapacity: 0,
    tradeProfit: 0,
    marketPower: 0,
    interestReduction: 0,
    buildingCostMod: 0,
    crownPowerBonus: 0,
    proximityCostReduction: 0,
    controlTargetBonus: 0,
    estateSatisfactionBonus: 0,
    stabilityCostMod: 0,
    subjectLoyalty: 0,
    popGrowth: 0,
    popPromotionSpeed: 0,
    literacyGrowth: 0,
    researchSpeed: 0,
    conversionSpeed: 0,
    assimilationSpeed: 0,
    migrationSpeed: 0,
    prosperityGrowth: 0,
    levySize: 0,
    manpowerMod: 0,
    landMaintenanceMod: 0,
    fortDefense: 0,
    maritimePresence: 0,
    discipline: 0,
    morale: 0,
  };
}

function getSocietalValue(country: Country, id: SocietalValueId): number {
  return country.societalValues?.[id]?.value ?? 0;
}

function applyEffectRecord(
  out: ResolvedCountryModifiers,
  effects: Record<string, number> | undefined,
): void {
  if (!effects) return;
  for (const [key, val] of Object.entries(effects)) {
    if (!Number.isFinite(val)) continue;
    switch (key) {
      case 'taxEfficiency':
      case 'tax_efficiency':
      case 'tax':
        out.taxEfficiency += val;
        break;
      case 'rgoOutput':
      case 'rgo_output':
      case 'production':
        out.rgoOutput += val;
        break;
      case 'buildingOutput':
      case 'building_output':
      case 'goodsProduced':
        out.buildingOutput += val;
        break;
      case 'foodOutput':
      case 'food_output':
      case 'foodProduction':
        out.foodOutput += val;
        break;
      case 'granaryCapacity':
      case 'foodCapacity':
        out.granaryCapacity += val;
        break;
      case 'tradeCapacity':
      case 'trade_capacity':
        out.tradeCapacity += val;
        break;
      case 'tradeProfit':
      case 'trade_profit':
      case 'tradeEfficiency':
      case 'trade_efficiency':
        out.tradeProfit += val;
        break;
      case 'marketPower':
      case 'market_power':
        out.marketPower += val;
        break;
      case 'interestReduction':
      case 'interest':
        out.interestReduction += val;
        break;
      case 'buildingCost':
      case 'building_cost':
      case 'buildCost':
        out.buildingCostMod += val;
        break;
      case 'crownPower':
      case 'crown_power':
        out.crownPowerBonus += val;
        break;
      case 'proximityCostReduction':
      case 'proximity':
      case 'proximityCost':
        out.proximityCostReduction += val;
        break;
      case 'controlTarget':
      case 'control':
        out.controlTargetBonus += val;
        break;
      case 'estateSatisfaction':
      case 'estate_satisfaction':
        out.estateSatisfactionBonus += val;
        break;
      case 'stabilityCost':
      case 'stability_cost':
        out.stabilityCostMod += val;
        break;
      case 'popGrowth':
      case 'pop_growth':
        out.popGrowth += val;
        break;
      case 'popPromotion':
      case 'promotionSpeed':
        out.popPromotionSpeed += val;
        break;
      case 'literacyGrowth':
      case 'literacy':
        out.literacyGrowth += val;
        break;
      case 'researchSpeed':
      case 'research_speed':
        out.researchSpeed += val;
        break;
      case 'conversionSpeed':
      case 'missionary':
        out.conversionSpeed += val;
        break;
      case 'assimilationSpeed':
      case 'cultureConversion':
        out.assimilationSpeed += val;
        break;
      case 'migrationSpeed':
        out.migrationSpeed += val;
        break;
      case 'prosperityGrowth':
      case 'prosperity':
        out.prosperityGrowth += val;
        break;
      case 'levySize':
      case 'levy_size':
        out.levySize += val;
        break;
      case 'manpower':
      case 'manpowerMod':
      case 'manpower_mod':
        out.manpowerMod += val;
        break;
      case 'landMaintenance':
      case 'armyMaintenance':
        out.landMaintenanceMod += val;
        break;
      case 'fortDefense':
      case 'fort_defense':
        out.fortDefense += val;
        break;
      case 'maritimePresence':
      case 'maritime_presence':
        out.maritimePresence += val;
        break;
      case 'discipline':
        out.discipline += val;
        break;
      case 'morale':
      case 'armyMorale':
        out.morale += val;
        break;
    }
  }
}

/**
 * Computes all active realm modifiers for a country.
 */
export function computeCountryModifiers(
  state: GameState,
  country: Country,
): ResolvedCountryModifiers {
  const out = createBaseModifiers();

  // 1. All 12 EU5 Societal Values (-100 left .. +100 right)
  // Normalized factor in [-1, +1]
  const centDecent = getSocietalValue(country, 'centralization_decentralization') / 100;
  if (centDecent < 0) {
    // Centralization (left)
    const mag = -centDecent;
    out.crownPowerBonus += mag * 15;
    out.proximityCostReduction += mag * 0.2;
    out.controlTargetBonus += mag * 8;
  } else {
    // Decentralization (right)
    out.estateSatisfactionBonus += centDecent * 10;
    out.subjectLoyalty += centDecent * 15;
  }

  const tradInnov = getSocietalValue(country, 'traditionalist_innovative') / 100;
  if (tradInnov < 0) {
    const mag = -tradInnov;
    out.stabilityCostMod -= mag * 0.2;
    out.estateSatisfactionBonus += mag * 3;
  } else {
    out.researchSpeed += tradInnov * 0.25;
    out.literacyGrowth += tradInnov * 0.15;
  }

  const spiritHum = getSocietalValue(country, 'spiritualist_humanist') / 100;
  if (spiritHum < 0) {
    const mag = -spiritHum;
    out.conversionSpeed += mag * 0.4;
    out.morale += mag * 0.08;
  } else {
    out.assimilationSpeed += spiritHum * 0.2;
    out.estateSatisfactionBonus += spiritHum * 6;
  }

  const aristoPluto = getSocietalValue(country, 'aristocracy_plutocracy') / 100;
  if (aristoPluto < 0) {
    const mag = -aristoPluto;
    out.levySize += mag * 0.12;
  } else {
    out.tradeCapacity += aristoPluto * 0.25;
    out.taxEfficiency += aristoPluto * 0.1;
  }

  const serfFree = getSocietalValue(country, 'serfdom_free_subjects') / 100;
  if (serfFree < 0) {
    const mag = -serfFree;
    out.foodOutput += mag * 0.2;
    out.rgoOutput += mag * 0.15;
    out.levySize += mag * 0.15;
  } else {
    out.popPromotionSpeed += serfFree * 0.35;
    out.prosperityGrowth += serfFree * 0.25;
    out.literacyGrowth += serfFree * 0.12;
  }

  const mercFree = getSocietalValue(country, 'mercantilism_free_trade') / 100;
  if (mercFree < 0) {
    const mag = -mercFree;
    out.marketPower += mag * 0.25;
    out.taxEfficiency += mag * 0.1;
  } else {
    out.tradeProfit += mercFree * 0.25;
    out.tradeCapacity += mercFree * 0.15;
  }

  const offDef = getSocietalValue(country, 'offensive_defensive') / 100;
  if (offDef > 0) {
    out.fortDefense += offDef * 0.25;
  }

  const landNaval = getSocietalValue(country, 'land_naval') / 100;
  if (landNaval < 0) {
    const mag = -landNaval;
    out.morale += mag * 0.1;
    out.landMaintenanceMod -= mag * 0.12;
  } else {
    out.maritimePresence += landNaval * 0.3;
  }

  const qualQuant = getSocietalValue(country, 'quality_quantity') / 100;
  if (qualQuant < 0) {
    out.discipline += -qualQuant * 0.08;
  } else {
    out.manpowerMod += qualQuant * 0.25;
    out.levySize += qualQuant * 0.2;
  }

  const capTrad = getSocietalValue(country, 'capital_economy_traditional_economy') / 100;
  if (capTrad < 0) {
    const mag = -capTrad;
    out.buildingOutput += mag * 0.22;
    out.interestReduction += mag * 0.35;
  } else {
    out.rgoOutput += capTrad * 0.22;
    out.granaryCapacity += capTrad * 0.25;
  }

  const indivComm = getSocietalValue(country, 'individualism_communalism') / 100;
  if (indivComm < 0) {
    const mag = -indivComm;
    out.morale += mag * 0.08;
    out.migrationSpeed += mag * 0.35;
  } else {
    out.estateSatisfactionBonus += indivComm * 6;
    out.stabilityCostMod -= indivComm * 0.15;
  }

  // 2. Enacted Laws
  for (const cat of state.lawCategories) {
    const selectedOptId = country.laws[cat.id];
    if (!selectedOptId) continue;
    const opt = cat.options.find((o) => o.id === selectedOptId);
    if (opt) {
      applyEffectRecord(out, opt.modifiers);
      if (opt.crownPowerDelta) {
        out.crownPowerBonus += opt.crownPowerDelta;
      }
    }
  }

  // 3. Estate Privileges
  for (const estateId of ESTATE_LIST) {
    const est = country.estates[estateId];
    if (!est) continue;
    for (const privId of est.privileges) {
      const def = state.privileges[privId];
      if (def) {
        applyEffectRecord(out, def.modifiers);
      }
    }
  }

  // 4. Researched Advances
  for (const advId of country.researchedAdvanceIds) {
    const adv = state.advances[advId];
    if (adv) {
      applyEffectRecord(out, adv.effects);
    }
  }

  // 5. Embraced Institutions
  for (const instId of country.embracedInstitutionIds) {
    const inst = state.institutions[instId];
    if (inst) {
      applyEffectRecord(out, inst.bonuses);
    }
  }

  // 6. Active Country Modifiers
  for (const mod of country.modifiers) {
    applyEffectRecord(out, mod.effects);
  }

  // 7. Stability & War Exhaustion baseline effects
  // Stability in [-100..+100]
  const stabNorm = country.stability / 100;
  out.taxEfficiency += stabNorm * 0.12;
  out.popGrowth += stabNorm * 0.1;
  out.controlTargetBonus += stabNorm * 6;

  // War Exhaustion in [0..20]
  if (country.warExhaustion > 0) {
    out.taxEfficiency -= country.warExhaustion * 0.015;
    out.popGrowth -= country.warExhaustion * 0.02;
    out.prosperityGrowth -= country.warExhaustion * 0.08;
  }

  // Clamp sensible safety ranges on cost reductions
  out.proximityCostReduction = Math.min(0.65, Math.max(-0.5, out.proximityCostReduction));
  out.buildingCostMod = Math.max(-0.5, Math.min(1.0, out.buildingCostMod));
  out.landMaintenanceMod = Math.max(-0.5, Math.min(1.0, out.landMaintenanceMod));

  return out;
}

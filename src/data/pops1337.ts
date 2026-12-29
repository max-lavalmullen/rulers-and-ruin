import { modernStart } from './modernStarts';
// ============================================================================
// Rulers & Ruin (1337–2500+) — Global Cultures, Religions & Pop Generator
// Covers all 6 continents with 66 cultures, 13 religions, and era-scaled Pops
// across all 8 EU5 social classes.
// ============================================================================

import { POP_CLASSES } from '../shared/constants';
import type { Country, CultureDef, Location, Pop, PopClass, ReligionDef } from '../shared/types';

// ----------------------------------------------------------------------------
// 13 World Religions (mapped cleanly to ReligionDef['group'])
// ----------------------------------------------------------------------------
export const RELIGIONS_LIST: ReligionDef[] = [
  { id: 'catholic', name: 'Catholic', group: 'christian', color: '#e8c44c', icon: 'cross' },
  { id: 'orthodox', name: 'Orthodox', group: 'christian', color: '#9c6ec7', icon: 'sparkles' },
  { id: 'protestant', name: 'Protestant', group: 'christian', color: '#4e88cc', icon: 'book-open' },
  { id: 'sunni', name: 'Sunni', group: 'muslim', color: '#52ad6c', icon: 'moon' },
  { id: 'shia', name: 'Shia', group: 'muslim', color: '#5cb8a8', icon: 'moon-star' },
  { id: 'jewish', name: 'Jewish', group: 'jewish', color: '#5b9bd5', icon: 'star' },
  { id: 'romuva', name: 'Romuva', group: 'pagan', color: '#b58453', icon: 'trees' },
  { id: 'hindu', name: 'Hindu', group: 'pagan', color: '#eb864c', icon: 'sun' },
  { id: 'buddhist', name: 'Buddhist', group: 'pagan', color: '#e6b84c', icon: 'flame' },
  { id: 'shinto', name: 'Shinto', group: 'pagan', color: '#e07a8c', icon: 'flower' },
  { id: 'mesoamerican', name: 'Nahuatl & Maya', group: 'pagan', color: '#63b86c', icon: 'sun' },
  { id: 'inti', name: 'Inti', group: 'pagan', color: '#f0c84b', icon: 'sun' },
  { id: 'animist', name: 'Traditional', group: 'pagan', color: '#9c8c6c', icon: 'leaf' },
];

export const RELIGIONS: Record<string, ReligionDef> = Object.fromEntries(
  RELIGIONS_LIST.map((r) => [r.id, r])
);

// ----------------------------------------------------------------------------
// 66 Global Cultures Across All 6 Continents
// ----------------------------------------------------------------------------
export const CULTURES_LIST: CultureDef[] = [
  // Europe
  { id: 'french', name: 'French', group: 'French', color: '#5a8fd6' },
  { id: 'occitan', name: 'Occitan', group: 'French', color: '#7ea8e6' },
  { id: 'breton', name: 'Breton', group: 'Celtic', color: '#8fa9c4' },
  { id: 'english', name: 'English', group: 'British', color: '#e06363' },
  { id: 'welsh', name: 'Welsh', group: 'Celtic', color: '#d97c88' },
  { id: 'scottish', name: 'Scottish', group: 'British', color: '#e6b84c' },
  { id: 'irish', name: 'Irish', group: 'Celtic', color: '#6ec47e' },
  { id: 'flemish', name: 'Flemish', group: 'Low Countries', color: '#f0c451' },
  { id: 'dutch', name: 'Dutch', group: 'Low Countries', color: '#ed974c' },
  { id: 'castilian', name: 'Castilian', group: 'Iberian', color: '#e8c454' },
  { id: 'catalan', name: 'Catalan', group: 'Iberian', color: '#d96c59' },
  { id: 'portuguese', name: 'Portuguese', group: 'Iberian', color: '#5eb07a' },
  { id: 'basque', name: 'Basque', group: 'Iberian', color: '#c9884c' },
  { id: 'andalusian', name: 'Andalusian', group: 'Maghrebi', color: '#88c994' },
  { id: 'rhenish', name: 'Rhenish', group: 'Germanic', color: '#a382c9' },
  { id: 'saxon', name: 'German', group: 'Germanic', color: '#8c949c' },
  { id: 'bavarian', name: 'Bavarian', group: 'Germanic', color: '#73b3e6' },
  { id: 'swabian', name: 'Swabian', group: 'Germanic', color: '#d97878' },
  { id: 'austrian', name: 'Austrian', group: 'Germanic', color: '#dcd8cf' },
  { id: 'czech', name: 'Czech', group: 'West Slavic', color: '#c9a66b' },
  { id: 'polish', name: 'Polish', group: 'West Slavic', color: '#e0728f' },
  { id: 'lombard', name: 'Lombard', group: 'Italian', color: '#b078c9' },
  { id: 'venetian', name: 'Venetian', group: 'Italian', color: '#4ec4c4' },
  { id: 'tuscan', name: 'Tuscan', group: 'Italian', color: '#d95b5b' },
  { id: 'neapolitan', name: 'Neapolitan', group: 'Italian', color: '#9c78c9' },
  { id: 'sicilian', name: 'Sicilian', group: 'Italian', color: '#8cc9b8' },
  { id: 'danish', name: 'Danish', group: 'Nordic', color: '#d96c78' },
  { id: 'swedish', name: 'Swedish', group: 'Nordic', color: '#4c8cd9' },
  { id: 'norwegian', name: 'Norwegian', group: 'Nordic', color: '#7aa8d9' },
  { id: 'lithuanian', name: 'Lithuanian', group: 'Baltic', color: '#b56e94' },
  { id: 'russian', name: 'Russian', group: 'East Slavic', color: '#7ac47e' },
  { id: 'ukrainian', name: 'Ukrainian', group: 'East Slavic', color: '#e6c854' },
  { id: 'tatar', name: 'Tatar & Steppe', group: 'Altaic', color: '#d9b25f' },
  { id: 'hungarian', name: 'Hungarian', group: 'Carpathian', color: '#c46c5c' },
  { id: 'serbian', name: 'Serbian', group: 'South Slavic', color: '#c9786c' },
  { id: 'bulgarian', name: 'Bulgarian', group: 'South Slavic', color: '#7eb878' },
  { id: 'romanian', name: 'Romanian', group: 'Carpathian', color: '#d9b86c' },
  { id: 'greek', name: 'Greek', group: 'Byzantine', color: '#9e5cb8' },

  // Middle East & Asia
  { id: 'turkish', name: 'Turkish', group: 'Oghuz', color: '#6ec47e' },
  { id: 'georgian', name: 'Georgian', group: 'Caucasian', color: '#d96c8c' },
  { id: 'armenian', name: 'Armenian', group: 'Caucasian', color: '#c988a8' },
  { id: 'persian', name: 'Persian', group: 'Iranian', color: '#5cb894' },
  { id: 'levantine_arabic', name: 'Arabian', group: 'Arabic', color: '#6ca3b8' },
  { id: 'israeli', name: 'Israeli', group: 'Levantine', color: '#4c8cd9' },
  { id: 'egyptian_arabic', name: 'Egyptian', group: 'Arabic', color: '#e8c978' },
  { id: 'maghrebi_arabic', name: 'Maghrebi', group: 'Arabic', color: '#d96c52' },
  { id: 'hindustani', name: 'Hindustani', group: 'Indic', color: '#eb8c54' },
  { id: 'bengali', name: 'Bengali', group: 'Indic', color: '#63b89c' },
  { id: 'marathi', name: 'Marathi', group: 'Indic', color: '#d97a4c' },
  { id: 'telugu', name: 'Telugu', group: 'Dravidian', color: '#c96c78' },
  { id: 'tamil', name: 'Tamil', group: 'Dravidian', color: '#e6b24c' },
  { id: 'han', name: 'Han Chinese', group: 'Sinitic', color: '#e05a5a' },
  { id: 'manchu', name: 'Manchu', group: 'Altaic', color: '#e6a84c' },
  { id: 'mongol', name: 'Mongol', group: 'Altaic', color: '#b5945c' },
  { id: 'tibetan', name: 'Tibetan', group: 'Tibeto-Burman', color: '#c978a8' },
  { id: 'korean', name: 'Korean', group: 'Koreanic', color: '#5c94d9' },
  { id: 'japanese', name: 'Japanese', group: 'Japonic', color: '#e888a6' },
  { id: 'vietnamese', name: 'Vietnamese', group: 'Southeast Asian', color: '#d9635c' },
  { id: 'khmer', name: 'Khmer & Thai', group: 'Southeast Asian', color: '#78b88a' },
  { id: 'malay', name: 'Malay & Javanese', group: 'Austronesian', color: '#52b894' },

  // Africa
  { id: 'mande', name: 'Mande & Songhai', group: 'West African', color: '#e6b24c' },
  { id: 'yoruba', name: 'Yoruba & Hausa', group: 'West African', color: '#4fa876' },
  { id: 'ethiopian', name: 'Ethiopian', group: 'Cushitic', color: '#78b85c' },
  { id: 'swahili', name: 'Swahili', group: 'East African', color: '#4ca6b8' },
  { id: 'kongolese', name: 'Kongolese', group: 'Central African', color: '#c9884c' },
  { id: 'zulu', name: 'Southern Bantu', group: 'Southern African', color: '#d9985c' },

  // Americas & Oceania
  { id: 'iroquois', name: 'Haudenosaunee', group: 'North American', color: '#6ca8c9' },
  { id: 'cahokia', name: 'Mississippian', group: 'North American', color: '#9c7cc4' },
  { id: 'nahua', name: 'Nahua', group: 'Mesoamerican', color: '#63b86c' },
  { id: 'maya', name: 'Maya', group: 'Mesoamerican', color: '#4cb8a8' },
  { id: 'quechua', name: 'Quechua', group: 'Andean', color: '#e6c24c' },
  { id: 'tupi', name: 'Tupi & Guaraní', group: 'South American', color: '#78b863' },
  { id: 'american', name: 'American', group: 'North American', color: '#4c7cc9' },
  { id: 'canadian', name: 'Canadian', group: 'North American', color: '#d9636c' },
  { id: 'mexican', name: 'Mexican', group: 'Latin American', color: '#52a86c' },
  { id: 'brazilian', name: 'Brazilian', group: 'Latin American', color: '#5eb85c' },
  { id: 'platinean', name: 'Platinean', group: 'Latin American', color: '#6eb5e6' },
  { id: 'australian', name: 'Australian', group: 'Oceanic', color: '#4eb8c9' },
  { id: 'polynesian', name: 'Polynesian & Māori', group: 'Oceanic', color: '#5ca894' },
];

export const CULTURES: Record<string, CultureDef> = Object.fromEntries(
  CULTURES_LIST.map((c) => [c.id, c])
);

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

interface MinorityRule {
  cultureId: string;
  religionId: string;
  popClass: PopClass;
  share: number;
}

const SPECIAL_MINORITIES: Record<string, MinorityRule[]> = {
  toledo: [{ cultureId: 'castilian', religionId: 'jewish', popClass: 'burghers', share: 0.05 }],
  prague: [{ cultureId: 'saxon', religionId: 'catholic', popClass: 'burghers', share: 0.12 }, { cultureId: 'czech', religionId: 'jewish', popClass: 'burghers', share: 0.04 }],
  krakow: [{ cultureId: 'polish', religionId: 'jewish', popClass: 'burghers', share: 0.06 }],
  venice: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'burghers', share: 0.06 }],
  constantinople: [{ cultureId: 'lombard', religionId: 'catholic', popClass: 'burghers', share: 0.05 }, { cultureId: 'greek', religionId: 'jewish', popClass: 'burghers', share: 0.03 }],
  bursa: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'peasants', share: 0.2 }],
  cairo: [{ cultureId: 'egyptian_arabic', religionId: 'orthodox', popClass: 'burghers', share: 0.09 }],
  jerusalem: [{ cultureId: 'levantine_arabic', religionId: 'orthodox', popClass: 'peasants', share: 0.16 }, { cultureId: 'levantine_arabic', religionId: 'jewish', popClass: 'burghers', share: 0.08 }],
  delhi: [{ cultureId: 'hindustani', religionId: 'hindu', popClass: 'peasants', share: 0.42 }],
  calcutta: [{ cultureId: 'bengali', religionId: 'hindu', popClass: 'peasants', share: 0.44 }],
  beijing: [{ cultureId: 'mongol', religionId: 'buddhist', popClass: 'nobles', share: 0.08 }],
  timbuktu: [{ cultureId: 'maghrebi_arabic', religionId: 'sunni', popClass: 'burghers', share: 0.1 }],
};

// ----------------------------------------------------------------------------
// Populate all Land Locations with Discrete Era-Scaled EU5 Pops
// ----------------------------------------------------------------------------
export function populateWorldPops(
  locations: Record<string, Location>,
  countries: Record<string, Country>,
  year = 1337
): void {
  const eraPopMult =
    year >= 2000
      ? 5.2
      : year >= 1900
        ? 3.2
        : year >= 1750
          ? 2.0
          : year >= 1600
            ? 1.5
            : year >= 1480
              ? 1.25
              : 1.0;

  const eraLitBonus =
    year >= 2000
      ? 68
      : year >= 1900
        ? 44
        : year >= 1780
          ? 24
          : year >= 1600
            ? 12
            : 0;

  for (const loc of Object.values(locations)) {
    if (loc.isSea) {
      loc.pops = [];
      loc.totalPopulation = 0;
      loc.literacy = 0;
      continue;
    }

    const owner = loc.ownerId ? countries[loc.ownerId] : null;
    const modernDemographicsOwners = new Set([
      'usa', 'canada', 'mexico', 'brazil', 'argentina', 'colombia', 'peru', 'chile',
      'australia', 'new_zealand', 'israel', 'cuba', 'taiwan',
    ]);
    const useOwnerModern = year >= 1914 && owner && modernDemographicsOwners.has(owner.id);
    const primaryCulture = useOwnerModern
      ? owner.primaryCultureId
      : CULTURES[loc.dominantCultureId]
        ? loc.dominantCultureId
        : (owner?.primaryCultureId ?? 'french');
    const primaryReligion = useOwnerModern
      ? owner.religionId
      : RELIGIONS[loc.dominantReligionId]
        ? loc.dominantReligionId
        : (owner?.religionId ?? 'catholic');

    const education = year >= 2026 && owner ? modernStart(owner.id).literacyOffset : 0;
    const jitter = 0.88 + hashString(loc.id) * 0.26;

    let basePop = loc.development * 1450 * jitter * eraPopMult;
    if (loc.terrain === 'farmlands') basePop *= 1.35;
    else if (loc.terrain === 'desert' || loc.terrain === 'tundra') basePop *= 0.42;
    else if (loc.terrain === 'mountains') basePop *= 0.65;
    else if (loc.terrain === 'steppe') basePop *= 0.62;
    if (loc.isCapital) basePop *= 1.38;
    if (loc.isMarketCenter) basePop *= 1.22;
    if (!owner) basePop *= 0.35; // Sparsely populated frontier tile prior to colonization

    const targetTotal = Math.max(2500, Math.round(basePop));

    const isSteppe = loc.terrain === 'steppe' || loc.terrain === 'desert';
    const isModern = year >= 1900;
    const isUrban = loc.development >= 32 || loc.isCapital || loc.isMarketCenter || isModern;
    const hasSlavery = !isModern && (primaryReligion === 'sunni' || primaryReligion === 'shia' || loc.areaId === 'area_steppe');

    const classWeights: Record<PopClass, number> = {
      nobles: isModern ? 0.015 : isUrban ? 0.025 : 0.018,
      clergy: isModern ? 0.02 : isUrban ? 0.035 : 0.022,
      burghers: isModern ? 0.34 : isUrban ? 0.145 : loc.isCoastal ? 0.075 : 0.045,
      laborers: isModern ? 0.38 : isUrban ? 0.13 : 0.065,
      soldiers: loc.fortLevel > 0 ? 0.032 : 0.018,
      tribesmen: !owner ? 0.55 : isSteppe && !isModern ? 0.32 : 0.0,
      slaves: hasSlavery ? 0.03 : 0.0,
      peasants: 0,
    };

    const usedWeight =
      classWeights.nobles +
      classWeights.clergy +
      classWeights.burghers +
      classWeights.laborers +
      classWeights.soldiers +
      classWeights.tribesmen +
      classWeights.slaves;
    classWeights.peasants = Math.max(0.18, 1 - usedWeight);

    const pops: Pop[] = [];
    let popCounter = 0;

    const addPop = (
      popClass: PopClass,
      cultureId: string,
      religionId: string,
      size: number,
      satisfactionBonus = 0
    ) => {
      const rounded = Math.round(size);
      if (rounded < 25) return;
      popCounter++;
      const meta = POP_CLASSES[popClass];
      const litBoost = (isUrban ? 6 : 0) + eraLitBonus + education;
      const literacy = Math.max(
        1,
        Math.min(99, Number((meta.baseLiteracy + litBoost + (hashString(loc.id + popClass) - 0.5) * 6).toFixed(1)))
      );
      const isAccepted = !owner || owner.acceptedCultureIds.includes(cultureId);
      const isSameFaith = !owner || owner.religionId === religionId;
      const baseSat = 66 + (isAccepted ? 4 : -8) + (isSameFaith ? 4 : -6) + satisfactionBonus;

      pops.push({
        id: `pop_${loc.id}_${popCounter}`,
        popClass,
        cultureId,
        religionId,
        size: rounded,
        literacy,
        satisfaction: Math.max(25, Math.min(94, Math.round(baseSat))),
        employed: Math.round(rounded * 0.8),
        raisedAsLevy: 0,
      });
    };

    const minorities = SPECIAL_MINORITIES[loc.id] ?? [];
    let minorityTotalShare = 0;
    for (const m of minorities) {
      minorityTotalShare += m.share;
      addPop(m.popClass, m.cultureId, m.religionId, targetTotal * m.share, -2);
    }

    const majorityScale = Math.max(0.5, 1 - minorityTotalShare);
    for (const [cls, weight] of Object.entries(classWeights) as Array<[PopClass, number]>) {
      if (weight <= 0) continue;
      addPop(cls, primaryCulture, primaryReligion, targetTotal * majorityScale * weight);
    }

    loc.pops = pops;

    let totalPop = 0;
    let weightedLit = 0;
    const cultureCounts: Record<string, number> = {};
    const religionCounts: Record<string, number> = {};

    for (const p of pops) {
      totalPop += p.size;
      weightedLit += p.size * p.literacy;
      cultureCounts[p.cultureId] = (cultureCounts[p.cultureId] ?? 0) + p.size;
      religionCounts[p.religionId] = (religionCounts[p.religionId] ?? 0) + p.size;
    }

    loc.totalPopulation = totalPop;
    loc.literacy = totalPop > 0 ? Number((weightedLit / totalPop).toFixed(1)) : 0;

    let topCulture = primaryCulture;
    let topCultureSize = -1;
    for (const [cid, count] of Object.entries(cultureCounts)) {
      if (count > topCultureSize) {
        topCultureSize = count;
        topCulture = cid;
      }
    }
    loc.dominantCultureId = topCulture;

    let topReligion = primaryReligion;
    let topReligionSize = -1;
    for (const [rid, count] of Object.entries(religionCounts)) {
      if (count > topReligionSize) {
        topReligionSize = count;
        topReligion = rid;
      }
    }
    loc.dominantReligionId = topReligion;
  }
}

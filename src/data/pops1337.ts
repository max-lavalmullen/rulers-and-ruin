// ============================================================================
// Europa Universalis V (1337–1837) — Cultures, Religions & 1337 Pop Generator
// Populates every land location with authentic discrete EU5 Pops across all 8
// social classes, realistic cultures, faiths, literacy, and satisfaction.
// ============================================================================

import { POP_CLASSES } from '../shared/constants';
import type { Country, CultureDef, Location, Pop, PopClass, ReligionDef } from '../shared/types';

// ----------------------------------------------------------------------------
// 7 Religions (1337 Old World + Protestant for Reformation Situation)
// ----------------------------------------------------------------------------
export const RELIGIONS_LIST: ReligionDef[] = [
  { id: 'catholic', name: 'Catholic', group: 'christian', color: '#e8c44c', icon: 'cross' },
  { id: 'orthodox', name: 'Orthodox', group: 'christian', color: '#9c6ec7', icon: 'sparkles' },
  { id: 'protestant', name: 'Protestant', group: 'christian', color: '#4e88cc', icon: 'book-open' },
  { id: 'sunni', name: 'Sunni', group: 'muslim', color: '#52ad6c', icon: 'moon' },
  { id: 'shia', name: 'Shia', group: 'muslim', color: '#5cb8a8', icon: 'moon-star' },
  { id: 'romuva', name: 'Romuva', group: 'pagan', color: '#b58453', icon: 'trees' },
  { id: 'jewish', name: 'Jewish', group: 'jewish', color: '#5b9bd5', icon: 'star' },
];

export const RELIGIONS: Record<string, ReligionDef> = Object.fromEntries(
  RELIGIONS_LIST.map((r) => [r.id, r])
);

// ----------------------------------------------------------------------------
// 36 Authentic 1337 Cultures
// ----------------------------------------------------------------------------
export const CULTURES_LIST: CultureDef[] = [
  // French & Celtic
  { id: 'french', name: 'French', group: 'French', color: '#5a8fd6' },
  { id: 'occitan', name: 'Occitan', group: 'French', color: '#7ea8e6' },
  { id: 'breton', name: 'Breton', group: 'Celtic', color: '#8fa9c4' },
  { id: 'english', name: 'English', group: 'British', color: '#e06363' },
  { id: 'welsh', name: 'Welsh', group: 'Celtic', color: '#d97c88' },
  { id: 'scottish', name: 'Scottish', group: 'British', color: '#e6b84c' },
  { id: 'irish', name: 'Irish', group: 'Celtic', color: '#6ec47e' },
  // Low Countries
  { id: 'flemish', name: 'Flemish', group: 'Low Countries', color: '#f0c451' },
  { id: 'dutch', name: 'Dutch', group: 'Low Countries', color: '#ed974c' },
  // Iberia
  { id: 'castilian', name: 'Castilian', group: 'Iberian', color: '#e8c454' },
  { id: 'catalan', name: 'Catalan', group: 'Iberian', color: '#d96c59' },
  { id: 'portuguese', name: 'Portuguese', group: 'Iberian', color: '#5eb07a' },
  { id: 'basque', name: 'Basque', group: 'Iberian', color: '#c9884c' },
  { id: 'andalusian', name: 'Andalusian', group: 'Maghrebi', color: '#88c994' },
  // German & West Slavic
  { id: 'rhenish', name: 'Rhenish', group: 'Germanic', color: '#a382c9' },
  { id: 'saxon', name: 'Low Saxon', group: 'Germanic', color: '#9c9e78' },
  { id: 'bavarian', name: 'Bavarian', group: 'Germanic', color: '#73b3e6' },
  { id: 'swabian', name: 'Swabian', group: 'Germanic', color: '#d97878' },
  { id: 'austrian', name: 'Austrian', group: 'Germanic', color: '#dcd8cf' },
  { id: 'czech', name: 'Czech', group: 'West Slavic', color: '#c9a66b' },
  { id: 'polish', name: 'Polish', group: 'West Slavic', color: '#e0728f' },
  // Italian
  { id: 'lombard', name: 'Lombard', group: 'Italian', color: '#b078c9' },
  { id: 'venetian', name: 'Venetian', group: 'Italian', color: '#4ec4c4' },
  { id: 'tuscan', name: 'Tuscan', group: 'Italian', color: '#d95b5b' },
  { id: 'neapolitan', name: 'Neapolitan', group: 'Italian', color: '#9c78c9' },
  { id: 'sicilian', name: 'Sicilian', group: 'Italian', color: '#8cc9b8' },
  // Nordic
  { id: 'danish', name: 'Danish', group: 'Nordic', color: '#d96c78' },
  { id: 'swedish', name: 'Swedish', group: 'Nordic', color: '#4c8cd9' },
  { id: 'norwegian', name: 'Norwegian', group: 'Nordic', color: '#7aa8d9' },
  // Baltic, East Slavic & Steppe
  { id: 'lithuanian', name: 'Lithuanian', group: 'Baltic', color: '#b56e94' },
  { id: 'russian', name: 'Russian', group: 'East Slavic', color: '#7ac47e' },
  { id: 'tatar', name: 'Tatar', group: 'Altaic', color: '#d9b25f' },
  // Carpathian & Balkan
  { id: 'hungarian', name: 'Hungarian', group: 'Carpathian', color: '#c46c5c' },
  { id: 'serbian', name: 'Serbian', group: 'South Slavic', color: '#c9786c' },
  { id: 'bulgarian', name: 'Bulgarian', group: 'South Slavic', color: '#7eb878' },
  { id: 'romanian', name: 'Romanian', group: 'Carpathian', color: '#d9b86c' },
  { id: 'greek', name: 'Greek', group: 'Byzantine', color: '#9e5cb8' },
  // Near East & North Africa
  { id: 'turkish', name: 'Turkish', group: 'Oghuz', color: '#6ec47e' },
  { id: 'georgian', name: 'Georgian', group: 'Caucasian', color: '#d96c8c' },
  { id: 'armenian', name: 'Armenian', group: 'Caucasian', color: '#c988a8' },
  { id: 'persian', name: 'Persian', group: 'Iranian', color: '#5cb894' },
  { id: 'levantine_arabic', name: 'Levantine', group: 'Arabic', color: '#6ca3b8' },
  { id: 'egyptian_arabic', name: 'Egyptian', group: 'Arabic', color: '#e8c978' },
  { id: 'maghrebi_arabic', name: 'Maghrebi', group: 'Arabic', color: '#d96c52' },
];

export const CULTURES: Record<string, CultureDef> = Object.fromEntries(
  CULTURES_LIST.map((c) => [c.id, c])
);

// ----------------------------------------------------------------------------
// Deterministic Hash Helper (keeps pop generation reproducible)
// ----------------------------------------------------------------------------
function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

// Historic minority definitions for extra EU5 demographic richness
interface MinorityRule {
  cultureId: string;
  religionId: string;
  popClass: PopClass;
  share: number;
}

const SPECIAL_MINORITIES: Record<string, MinorityRule[]> = {
  toledo: [{ cultureId: 'castilian', religionId: 'jewish', popClass: 'burghers', share: 0.05 }, { cultureId: 'andalusian', religionId: 'sunni', popClass: 'laborers', share: 0.08 }],
  sevilla: [{ cultureId: 'castilian', religionId: 'jewish', popClass: 'burghers', share: 0.04 }],
  cologne: [{ cultureId: 'rhenish', religionId: 'jewish', popClass: 'burghers', share: 0.04 }],
  frankfurt: [{ cultureId: 'rhenish', religionId: 'jewish', popClass: 'burghers', share: 0.05 }],
  prague: [{ cultureId: 'rhenish', religionId: 'catholic', popClass: 'burghers', share: 0.14 }, { cultureId: 'czech', religionId: 'jewish', popClass: 'burghers', share: 0.04 }],
  krakow: [{ cultureId: 'polish', religionId: 'jewish', popClass: 'burghers', share: 0.06 }, { cultureId: 'saxon', religionId: 'catholic', popClass: 'burghers', share: 0.1 }],
  venice: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'burghers', share: 0.06 }, { cultureId: 'venetian', religionId: 'jewish', popClass: 'burghers', share: 0.03 }],
  constantinople: [{ cultureId: 'lombard', religionId: 'catholic', popClass: 'burghers', share: 0.05 }, { cultureId: 'greek', religionId: 'jewish', popClass: 'burghers', share: 0.03 }],
  bursa: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'peasants', share: 0.24 }],
  nicomedia: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'peasants', share: 0.3 }],
  smyrna: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'burghers', share: 0.28 }],
  cairo: [{ cultureId: 'egyptian_arabic', religionId: 'orthodox', popClass: 'burghers', share: 0.1 }, { cultureId: 'egyptian_arabic', religionId: 'jewish', popClass: 'burghers', share: 0.03 }],
  alexandria: [{ cultureId: 'greek', religionId: 'orthodox', popClass: 'burghers', share: 0.08 }, { cultureId: 'egyptian_arabic', religionId: 'jewish', popClass: 'burghers', share: 0.04 }],
  jerusalem: [{ cultureId: 'levantine_arabic', religionId: 'orthodox', popClass: 'peasants', share: 0.18 }, { cultureId: 'levantine_arabic', religionId: 'jewish', popClass: 'burghers', share: 0.06 }],
  wilno: [{ cultureId: 'russian', religionId: 'orthodox', popClass: 'peasants', share: 0.22 }],
  caffa: [{ cultureId: 'tatar', religionId: 'sunni', popClass: 'tribesmen', share: 0.22 }, { cultureId: 'lombard', religionId: 'catholic', popClass: 'burghers', share: 0.12 }],
  sarai: [{ cultureId: 'russian', religionId: 'orthodox', popClass: 'slaves', share: 0.08 }],
};

// ----------------------------------------------------------------------------
// Populate all Land Locations with Discrete 1337 EU5 Pops
// ----------------------------------------------------------------------------
export function populateWorldPops(
  locations: Record<string, Location>,
  countries: Record<string, Country>
): void {
  for (const loc of Object.values(locations)) {
    if (loc.isSea) {
      loc.pops = [];
      loc.totalPopulation = 0;
      loc.literacy = 0;
      continue;
    }

    const owner = loc.ownerId ? countries[loc.ownerId] : null;
    const primaryCulture = CULTURES[loc.dominantCultureId]
      ? loc.dominantCultureId
      : (owner?.primaryCultureId ?? 'french');
    const primaryReligion = RELIGIONS[loc.dominantReligionId]
      ? loc.dominantReligionId
      : (owner?.religionId ?? 'catholic');

    const jitter = 0.88 + hashString(loc.id) * 0.26;

    // Realistic 1337 scaled population per location (~8,000 to ~135,000)
    // Total Old World sum lands around ~65M–85M (historically resonant for 1337!)
    let basePop = loc.development * 1450 * jitter;
    if (loc.terrain === 'farmlands') basePop *= 1.32;
    else if (loc.terrain === 'desert' || loc.terrain === 'tundra') basePop *= 0.45;
    else if (loc.terrain === 'mountains') basePop *= 0.65;
    else if (loc.terrain === 'steppe') basePop *= 0.62;
    if (loc.isCapital) basePop *= 1.38;
    if (loc.isMarketCenter) basePop *= 1.25;

    const targetTotal = Math.max(4500, Math.round(basePop));

    // Social class distribution tuned by urbanization, steppe/desert, and religion
    const isSteppe = loc.terrain === 'steppe' || loc.terrain === 'desert';
    const isUrban = loc.development >= 32 || loc.isCapital || loc.isMarketCenter;
    const hasSlavery = primaryReligion === 'sunni' || primaryReligion === 'shia' || loc.areaId === 'area_steppe';

    const classWeights: Record<PopClass, number> = {
      nobles: isUrban ? 0.025 : 0.018,
      clergy: isUrban ? 0.035 : 0.022,
      burghers: isUrban ? 0.145 : loc.isCoastal ? 0.075 : 0.045,
      laborers: isUrban ? 0.13 : 0.065,
      soldiers: loc.fortLevel > 0 ? 0.032 : 0.015,
      tribesmen: isSteppe ? 0.34 : loc.terrain === 'mountains' ? 0.06 : 0.0,
      slaves: hasSlavery ? (isUrban ? 0.045 : 0.025) : 0.0,
      peasants: 0, // fills remainder
    };

    const usedWeight =
      classWeights.nobles +
      classWeights.clergy +
      classWeights.burghers +
      classWeights.laborers +
      classWeights.soldiers +
      classWeights.tribesmen +
      classWeights.slaves;
    classWeights.peasants = Math.max(0.35, 1 - usedWeight);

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
      const litBoost = isUrban ? 6 : 0;
      const literacy = Math.max(
        1,
        Math.min(95, Number((meta.baseLiteracy + litBoost + (hashString(loc.id + popClass) - 0.5) * 6).toFixed(1)))
      );
      const isAccepted = !owner || owner.acceptedCultureIds.includes(cultureId);
      const isSameFaith = !owner || owner.religionId === religionId;
      const baseSat = 66 + (isAccepted ? 4 : -10) + (isSameFaith ? 4 : -8) + satisfactionBonus;

      pops.push({
        id: `pop_${loc.id}_${popCounter}`,
        popClass,
        cultureId,
        religionId,
        size: rounded,
        literacy,
        satisfaction: Math.max(25, Math.min(92, Math.round(baseSat))),
        employed: Math.round(rounded * (popClass === 'peasants' || popClass === 'laborers' || popClass === 'burghers' ? 0.82 : 0.65)),
        raisedAsLevy: 0,
      });
    };

    // Reserve share for special historical minorities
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

    // Recompute cached location demographic summaries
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

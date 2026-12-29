// ============================================================================
// Rulers & Ruin — 7 Historical & Modern Start Date Bookmarks (1337 -> 2026)
// Applies exact 50-state US & 50m world borders, real 2026 leaders, superpower
// carrier strike groups, nuclear arsenals, era tech/institutions & diplomacy.
// ============================================================================

import { START_BOOKMARKS_BY_ID } from '../shared/constants';
import type {
  AgeId,
  Army,
  CasusBelli,
  Country,
  Location,
  Navy,
  StartDateId,
} from '../shared/types';
import { ADVANCES_LIST, INSTITUTIONS_LIST } from './advancesAndInstitutions';
import {
  createModernArmy,
  createModernNavy,
  GLOBAL_COUNTRY_DEFS,
  instantiateCountry,
} from './countriesGlobal';
import { ISO_TO_2026_COUNTRY_FULL, MODERN_GOV_2026 } from './modernCountries2026';

// Age progression order for automatically granting prior-era advances & institutions
const AGE_ORDER: AgeId[] = [
  'traditions',
  'renaissance',
  'discovery',
  'reformation',
  'absolutism',
  'revolutions',
  'industrial',
  'atomic',
  'information',
  'stellar',
];

function getEraStartingTech(bookmarkId: StartDateId): {
  advances: string[];
  institutions: string[];
  spawnedInstitutions: string[];
} {
  const bm = START_BOOKMARKS_BY_ID[bookmarkId];
  const ageIdx = AGE_ORDER.indexOf(bm.ageId);

  const spawnedInstitutions = INSTITUTIONS_LIST
    .filter((inst) => inst.spawnYear <= bm.year)
    .map((inst) => inst.id);

  const advances = ADVANCES_LIST.filter((adv) => {
    const aIdx = AGE_ORDER.indexOf(adv.ageId);
    if (aIdx < ageIdx) return true;
    if (aIdx === ageIdx && adv.prerequisites.length === 0) return true;
    // In 2026: Frontier LLMs & Reusable Rockets (Starbase Mechazilla) are LIVE at Turn 0!
    // Unlocks Tier 1 Sol System immediately while keeping Agentic Swarms / AGI / FTL right ahead.
    if (
      bookmarkId === '2026' &&
      [
        'global_fiber_net',
        'automated_logistics',
        'autonomous_drones',
        'frontier_llms',
        'reusable_rockets',
      ].includes(adv.id)
    ) {
      return true;
    }
    return false;
  }).map((a) => a.id);

  if (advances.length === 0) advances.push('feudal_taxation');

  return {
    advances,
    institutions: spawnedInstitutions.length > 0 ? spawnedInstitutions : ['feudalism'],
    spawnedInstitutions: spawnedInstitutions.length > 0 ? spawnedInstitutions : ['feudalism'],
  };
}

// ----------------------------------------------------------------------------
// Modern ISO-3166 Numeric ID -> Independent Playable Country ID (ZERO Blobs!)
// ----------------------------------------------------------------------------
const ISO_TO_2026_COUNTRY: Record<string, string> = ISO_TO_2026_COUNTRY_FULL;

const US_1789_STATES = new Set([
  'us_maine', 'us_new_hampshire', 'us_vermont', 'us_massachusetts', 'us_rhode_island',
  'us_connecticut', 'new_york', 'us_new_jersey', 'onondaga', 'us_delaware', 'washington',
  'us_virginia', 'us_west_virginia', 'us_north_carolina', 'us_south_carolina', 'us_georgia',
  'us_ohio', 'us_michigan', 'us_indiana', 'cahokia', 'us_wisconsin', 'us_kentucky',
  'us_tennessee', 'us_alabama', 'us_mississippi',
]);

const US_1789_SPANISH_STATES = new Set([
  'miami', 'us_louisiana', 'us_arkansas', 'us_missouri', 'houston', 'us_oklahoma',
  'us_new_mexico', 'us_arizona', 'san_francisco', 'us_nevada', 'us_utah', 'us_colorado',
]);

// ----------------------------------------------------------------------------
// Apply Ownership Rules for Each of the 7 Start Dates
// ----------------------------------------------------------------------------
function applyOwnershipForBookmark(
  bookmarkId: StartDateId,
  locations: Record<string, Location>,
  modernIsoByLoc: Record<string, string>
): void {
  const landLocs = Object.values(locations).filter((l) => !l.isSea);

  const setOwner = (loc: Location, owner: string | null) => {
    loc.ownerId = owner;
    loc.controllerId = owner;
    loc.isColonizable = owner === null;
    loc.colonizationProgress = owner === null ? 0 : 100;
    loc.coreIds = owner ? [owner] : [];
    loc.integratedBy = owner ? [owner] : [];
  };

  if (bookmarkId === '1337') {
    return;
  }

  if (bookmarkId === '1444') {
    for (const loc of landLocs) {
      if (loc.ownerId === 'yuan') {
        setOwner(loc, loc.provinceId === 'prov_mongolia' ? 'golden_horde' : 'ming');
      }
      if (loc.ownerId === 'persia') setOwner(loc, 'timurids');
      if (['thessaloniki', 'tarnovo', 'skopje', 'diyarbakir', 'tirana'].includes(loc.id)) {
        setOwner(loc, 'ottomans');
      }
      if (['rouen', 'orleans'].includes(loc.id)) setOwner(loc, 'france');
      if (loc.ownerId === 'flanders' || loc.ownerId === 'holland') setOwner(loc, 'burgundy');
      if (loc.id === 'timbuktu') setOwner(loc, 'songhai');
    }
    return;
  }

  if (bookmarkId === '1492') {
    for (const loc of landLocs) {
      if (loc.ownerId === 'yuan') setOwner(loc, 'ming');
      if (loc.ownerId === 'castile' || loc.ownerId === 'aragon' || loc.ownerId === 'granada') {
        setOwner(loc, 'spain');
      }
      if (loc.ownerId === 'muscovy' || loc.ownerId === 'novgorod') setOwner(loc, 'russia');
      if (loc.ownerId === 'byzantium' || loc.ownerId === 'serbia' || loc.ownerId === 'bulgaria') {
        setOwner(loc, 'ottomans');
      }
      if (['kabul', 'lahore', 'multan', 'kashmir', 'delhi'].includes(loc.id)) setOwner(loc, 'mughals');
      if (['hispaniola', 'havana', 'port_au_prince'].includes(loc.id)) setOwner(loc, 'spain');
      if (loc.id === 'calais') setOwner(loc, 'england');
      if (loc.id === 'bordeaux') setOwner(loc, 'france');
      if (loc.ownerId === 'flanders' || loc.ownerId === 'holland') setOwner(loc, 'austria');
      if (loc.ownerId === 'burgundy') setOwner(loc, 'france');
      if (loc.id === 'timbuktu' || loc.id === 'djenne') setOwner(loc, 'songhai');
    }
    return;
  }

  if (bookmarkId === '1618') {
    for (const loc of landLocs) {
      if (loc.ownerId === 'yuan') setOwner(loc, 'ming');
      if (loc.ownerId === 'castile' || loc.ownerId === 'aragon' || loc.ownerId === 'granada' || loc.ownerId === 'naples' || loc.ownerId === 'milan') {
        setOwner(loc, 'spain');
      }
      if (loc.ownerId === 'flanders') setOwner(loc, 'spain');
      if (loc.ownerId === 'holland') setOwner(loc, 'netherlands');
      if (loc.ownerId === 'burgundy' || loc.id === 'calais' || loc.id === 'bordeaux') setOwner(loc, 'france');
      if (loc.ownerId === 'bohemia' || loc.ownerId === 'hungary') setOwner(loc, 'austria');
      if (loc.ownerId === 'byzantium' || loc.ownerId === 'serbia' || loc.ownerId === 'bulgaria' || loc.ownerId === 'mamluks' || loc.ownerId === 'tunis') {
        setOwner(loc, 'ottomans');
      }
      if (loc.ownerId === 'muscovy' || loc.ownerId === 'novgorod' || loc.ownerId === 'golden_horde') {
        setOwner(loc, 'russia');
      }
      if (['tyumen', 'omsk', 'novosibirsk', 'krasnoyarsk'].includes(loc.id)) setOwner(loc, 'russia');
      if (loc.ownerId === 'delhi' || loc.ownerId === 'bengal') setOwner(loc, 'mughals');
      if (loc.ownerId === 'teutonic_order' || loc.ownerId === 'lithuania') setOwner(loc, 'poland');
      if (loc.ownerId === 'ireland') setOwner(loc, 'england');
      // Colonial Americas & Asia (1618)
      if (loc.areaId === 'area_mesoamerica_caribbean' || loc.areaId === 'area_andes_north' || ['manila', 'buenos_aires', 'santiago_chile', 'miami'].includes(loc.id)) {
        setOwner(loc, 'spain');
      }
      if (['salvador', 'recife', 'rio_de_janeiro', 'sao_paulo', 'luanda', 'sofala', 'malacca'].includes(loc.id)) {
        setOwner(loc, 'portugal');
      }
      if (['washington', 'us_virginia', 'us_massachusetts', 'newfoundland'].includes(loc.id)) setOwner(loc, 'england');
      if (['quebec', 'montreal', 'halifax', 'cayenne'].includes(loc.id)) setOwner(loc, 'france');
      if (['new_york', 'jakarta', 'cape_town', 'ceylon', 'guiana'].includes(loc.id)) setOwner(loc, 'netherlands');
      if (loc.id === 'hokkaido') setOwner(loc, 'japan');
    }
    return;
  }

  if (bookmarkId === '1789') {
    for (const loc of landLocs) {
      if (loc.ownerId === 'yuan') setOwner(loc, 'qing');
      if (loc.id === 'taiwan') setOwner(loc, 'qing');
      if (loc.ownerId === 'england' || loc.ownerId === 'scotland' || loc.ownerId === 'ireland') {
        setOwner(loc, 'great_britain');
      }
      if (loc.ownerId === 'castile' || loc.ownerId === 'aragon' || loc.ownerId === 'granada') setOwner(loc, 'spain');
      if (loc.ownerId === 'burgundy' || ['calais', 'bordeaux', 'corsica', 'marseille', 'cayenne'].includes(loc.id)) {
        setOwner(loc, 'france');
      }
      if (loc.ownerId === 'holland' || loc.id === 'guiana') setOwner(loc, 'netherlands');
      if (loc.ownerId === 'flanders' || loc.ownerId === 'bohemia' || loc.ownerId === 'hungary' || loc.ownerId === 'milan') {
        setOwner(loc, 'austria');
      }
      if (loc.ownerId === 'brandenburg' || loc.ownerId === 'teutonic_order' || loc.id === 'wroclaw') setOwner(loc, 'prussia');
      if (loc.ownerId === 'muscovy' || loc.ownerId === 'novgorod' || loc.ownerId === 'golden_horde' || loc.ownerId === 'lithuania') {
        setOwner(loc, 'russia');
      }
      if (loc.areaId === 'area_siberia_mongolia' && loc.provinceId !== 'prov_mongolia') setOwner(loc, 'russia');
      if (loc.id === 'fairbanks') setOwner(loc, 'russia');
      if (loc.ownerId === 'byzantium' || loc.ownerId === 'serbia' || loc.ownerId === 'bulgaria' || loc.ownerId === 'mamluks' || loc.ownerId === 'tunis') {
        setOwner(loc, 'ottomans');
      }
      if (loc.ownerId === 'bengal' || ['madras', 'bombay'].includes(loc.id)) setOwner(loc, 'great_britain');
      else if (loc.ownerId === 'delhi' || loc.ownerId === 'vijayanagara') setOwner(loc, 'maratha');
      // Americas & Oceania 1789 (Mapped cleanly over all 50 real US states!)
      if (US_1789_STATES.has(loc.id)) {
        setOwner(loc, 'usa');
      } else if (US_1789_SPANISH_STATES.has(loc.id)) {
        setOwner(loc, 'spain');
      } else if (modernIsoByLoc[loc.id] === '840' && loc.id !== 'fairbanks') {
        setOwner(loc, null); // Uncolonized Great Plains / Pacific NW / Hawaii in 1789
      }
      if (['quebec', 'montreal', 'toronto', 'halifax', 'newfoundland', 'jamaica', 'sydney', 'georgetown'].includes(loc.id)) {
        setOwner(loc, 'great_britain');
      }
      if (loc.areaId === 'area_mesoamerica_caribbean' && !['jamaica', 'hispaniola', 'port_au_prince'].includes(loc.id)) {
        setOwner(loc, 'spain');
      }
      if (loc.id === 'hispaniola' || loc.id === 'port_au_prince') setOwner(loc, 'france');
      if (loc.id === 'manila') setOwner(loc, 'spain');
      if (loc.areaId === 'area_andes_north' && !['cayenne', 'guiana', 'georgetown'].includes(loc.id)) setOwner(loc, 'spain');
      if (loc.areaId === 'area_southern_cone') setOwner(loc, 'spain');
      if (loc.areaId === 'area_brazil') setOwner(loc, 'brazil');
      if (loc.ownerId === 'majapahit' || loc.id === 'cape_town' || loc.id === 'ceylon') setOwner(loc, 'netherlands');
      if (loc.ownerId === 'khmer') setOwner(loc, 'siam');
      if (loc.id === 'hokkaido') setOwner(loc, 'japan');
    }
    return;
  }

  if (bookmarkId === '1914') {
    for (const loc of landLocs) {
      const iso = modernIsoByLoc[loc.id];
      const base2026 = iso ? ISO_TO_2026_COUNTRY[iso] : undefined;

      if (loc.continent === 'europe') {
        if (['great_britain', 'ireland'].includes(base2026 ?? '')) setOwner(loc, 'great_britain');
        else if (['iceland'].includes(base2026 ?? '')) setOwner(loc, 'denmark');
        else if (['germany', 'luxembourg'].includes(base2026 ?? '') || ['poznan', 'wroclaw', 'gdansk', 'stettin'].includes(loc.id)) setOwner(loc, 'germany');
        else if (['austria', 'hungary', 'czechia', 'slovakia', 'croatia', 'slovenia', 'bosnia'].includes(base2026 ?? '') || ['lwov'].includes(loc.id)) setOwner(loc, 'austria_hungary');
        else if (['russia', 'ukraine', 'poland', 'belarus', 'finland', 'lithuania', 'latvia', 'estonia', 'moldova'].includes(base2026 ?? '')) setOwner(loc, 'russia');
        else if (['belgium'].includes(base2026 ?? '')) setOwner(loc, 'netherlands');
        else if (['romania'].includes(base2026 ?? '')) setOwner(loc, 'bulgaria');
        else if (['serbia', 'montenegro', 'kosovo', 'north_macedonia', 'albania'].includes(base2026 ?? '')) setOwner(loc, 'serbia');
        else if (['greece'].includes(base2026 ?? '')) setOwner(loc, 'italy');
        else setOwner(loc, base2026 ?? 'france');
      } else if (loc.continent === 'asia') {
        if (['turkey', 'israel', 'syria', 'lebanon', 'jordan', 'iraq', 'kuwait', 'cyprus'].includes(base2026 ?? '') || ['mecca', 'medina'].includes(loc.id)) setOwner(loc, 'ottomans');
        else if (['india', 'pakistan', 'bangladesh', 'sri_lanka', 'myanmar', 'malaysia', 'brunei', 'nepal', 'bhutan', 'yemen', 'oman', 'uae', 'qatar'].includes(base2026 ?? '')) setOwner(loc, 'great_britain');
        else if (['vietnam', 'cambodia', 'laos'].includes(base2026 ?? '')) setOwner(loc, 'france');
        else if (['thailand'].includes(base2026 ?? '')) setOwner(loc, 'siam');
        else if (['indonesia'].includes(base2026 ?? '')) setOwner(loc, 'netherlands');
        else if (['timor_leste'].includes(base2026 ?? '')) setOwner(loc, 'portugal');
        else if (['philippines'].includes(base2026 ?? '')) setOwner(loc, 'usa');
        else if (['japan', 'south_korea', 'north_korea', 'taiwan'].includes(base2026 ?? '')) setOwner(loc, 'japan');
        else if (['iran'].includes(base2026 ?? '')) setOwner(loc, 'persia');
        else if (['kazakhstan', 'uzbekistan', 'turkmenistan', 'kyrgyzstan', 'tajikistan', 'georgia', 'armenia', 'azerbaijan'].includes(base2026 ?? '')) setOwner(loc, 'russia');
        else if (['afghanistan'].includes(base2026 ?? '')) setOwner(loc, 'great_britain');
        else if (['mongolia'].includes(base2026 ?? '')) setOwner(loc, 'china');
        else setOwner(loc, base2026 ?? 'china');
      } else if (loc.continent === 'africa') {
        if (['egypt', 'sudan', 'south_sudan', 'nigeria', 'ghana', 'sierra_leone', 'gambia', 'kenya', 'uganda', 'zambia', 'zimbabwe', 'malawi', 'botswana', 'south_africa', 'lesotho', 'eswatini'].includes(base2026 ?? '')) setOwner(loc, 'great_britain');
        else if (['morocco', 'algeria', 'tunisia', 'mauritania', 'senegal', 'mali', 'niger', 'burkina_faso', 'guinea', 'ivory_coast', 'benin', 'chad', 'central_african_republic', 'gabon', 'republic_congo', 'djibouti', 'madagascar'].includes(base2026 ?? '')) setOwner(loc, 'france');
        else if (['libya', 'eritrea', 'somalia'].includes(base2026 ?? '')) setOwner(loc, 'italy');
        else if (['namibia', 'cameroon', 'togo', 'tanzania', 'rwanda', 'burundi'].includes(base2026 ?? '')) setOwner(loc, 'germany');
        else if (['angola', 'mozambique', 'guinea_bissau'].includes(base2026 ?? '')) setOwner(loc, 'portugal');
        else if (['dr_congo'].includes(base2026 ?? '')) setOwner(loc, 'kongo');
        else if (['western_sahara', 'equatorial_guinea'].includes(base2026 ?? '')) setOwner(loc, 'spain');
        else if (['liberia'].includes(base2026 ?? '')) setOwner(loc, 'usa');
        else if (['ethiopia'].includes(base2026 ?? '')) setOwner(loc, 'ethiopia');
        else setOwner(loc, 'france');
      } else if (loc.continent === 'oceania') {
        setOwner(loc, base2026 === 'new_zealand' ? 'new_zealand' : 'australia');
      } else {
        // Americas 1914: independent republics + Dominion of Canada + Caribbean/Guianas
        if (['guatemala', 'belize', 'honduras', 'el_salvador', 'nicaragua', 'costa_rica', 'panama', 'haiti', 'dominican_republic'].includes(base2026 ?? '')) setOwner(loc, 'mexico');
        else if (['jamaica', 'bahamas', 'trinidad_tobago', 'guyana'].includes(base2026 ?? '')) setOwner(loc, 'great_britain');
        else if (['suriname'].includes(base2026 ?? '')) setOwner(loc, 'netherlands');
        else if (['venezuela'].includes(base2026 ?? '')) setOwner(loc, 'colombia');
        else if (['ecuador', 'bolivia'].includes(base2026 ?? '')) setOwner(loc, 'peru');
        else if (['paraguay', 'uruguay'].includes(base2026 ?? '')) setOwner(loc, 'argentina');
        else setOwner(loc, base2026 ?? (loc.continent === 'north_america' ? 'usa' : 'brazil'));
      }
    }
    return;
  }

  // 2026: Modern Earth using exact 50-state US & 50m ISO borders!
  for (const loc of landLocs) {
    const iso = modernIsoByLoc[loc.id];
    const owner =
      (iso ? ISO_TO_2026_COUNTRY[iso] : undefined) ??
      (loc.continent === 'europe'
        ? 'france'
        : loc.continent === 'asia'
          ? 'china'
          : loc.continent === 'africa'
            ? 'nigeria'
            : loc.continent === 'north_america'
              ? 'usa'
              : loc.continent === 'south_america'
                ? 'brazil'
                : 'australia');
    setOwner(loc, owner);
  }
}

// ----------------------------------------------------------------------------
// Bookmark Diplomacy & Casus Bellis
// ----------------------------------------------------------------------------
function applyBookmarkDiplomacy(
  bookmarkId: StartDateId,
  countries: Record<string, Country>
): void {
  const ally = (a: string, b: string) => {
    if (!countries[a] || !countries[b] || a === b) return;
    if (!countries[a].allies.includes(b)) countries[a].allies.push(b);
    if (!countries[b].allies.includes(a)) countries[b].allies.push(a);
    countries[a].relations[b] = 120;
    countries[b].relations[a] = 120;
  };
  const rival = (a: string, b: string) => {
    if (!countries[a] || !countries[b] || a === b) return;
    if (!countries[a].rivals.includes(b)) countries[a].rivals.push(b);
    if (!countries[b].rivals.includes(a)) countries[b].rivals.push(a);
    countries[a].relations[b] = -135;
    countries[b].relations[a] = -135;
  };
  const addCB = (ownerId: string, cb: CasusBelli) => {
    if (!countries[ownerId] || !countries[cb.targetCountryId]) return;
    countries[ownerId].casusBellis.push(cb);
  };

  if (bookmarkId === '1337' || bookmarkId === '1444') {
    ally('france', 'scotland'); ally('france', 'castile'); ally('england', 'portugal');
    ally('poland', 'lithuania'); ally('sweden', 'norway'); ally('granada', 'morocco');
    rival('france', 'england'); rival('byzantium', 'ottomans'); rival('venice', 'genoa');
    rival('poland', 'teutonic_order'); rival('muscovy', 'novgorod'); rival('muscovy', 'golden_horde');
    rival('castile', 'granada'); rival('delhi', 'vijayanagara'); rival('aztec', 'maya');
    addCB('england', { id: 'cb_eng_fra', type: 'claim_throne', targetCountryId: 'france', targetLocationId: 'paris', label: 'Claim French Throne', expiresYear: 1480, antagonismFactor: 0.65 });
    addCB('france', { id: 'cb_fra_eng', type: 'reconquest', targetCountryId: 'england', targetLocationId: 'bordeaux', label: 'Reclaim Aquitaine', expiresYear: 1480, antagonismFactor: 0.35 });
    addCB('ottomans', { id: 'cb_tur_byz', type: 'conquest', targetCountryId: 'byzantium', targetLocationId: 'constantinople', label: 'City of the World’s Desire', expiresYear: 1500, antagonismFactor: 0.55 });
    addCB('castile', { id: 'cb_cas_gra', type: 'holy_war', targetCountryId: 'granada', targetLocationId: 'granada', label: 'Reconquista', expiresYear: 1520, antagonismFactor: 0.45 });
  } else if (bookmarkId === '1492' || bookmarkId === '1618') {
    ally('spain', 'austria'); ally('france', 'ottomans'); ally('england', 'netherlands');
    rival('france', 'spain'); rival('ottomans', 'austria'); rival('ottomans', 'persia');
    rival('spain', 'england'); rival('russia', 'poland'); rival('sweden', 'denmark');
    addCB('spain', { id: 'cb_spa_azt', type: 'colonial', targetCountryId: 'aztec', targetLocationId: 'tenochtitlan', label: 'New World Expedition', expiresYear: 1650, antagonismFactor: 0.5 });
    addCB('ottomans', { id: 'cb_tur_hab', type: 'conquest', targetCountryId: 'austria', targetLocationId: 'vienna', label: 'Danube Campaign', expiresYear: 1700, antagonismFactor: 0.6 });
  } else if (bookmarkId === '1789') {
    ally('france', 'usa'); ally('france', 'spain'); ally('great_britain', 'prussia'); ally('austria', 'russia');
    rival('france', 'great_britain'); rival('france', 'austria'); rival('russia', 'ottomans');
    rival('great_britain', 'maratha');
    addCB('france', { id: 'cb_fra_rev', type: 'liberation', targetCountryId: 'austria', targetLocationId: 'vienna', label: 'Spread the Revolution', expiresYear: 1840, antagonismFactor: 0.55 });
  } else if (bookmarkId === '1914') {
    ally('great_britain', 'france'); ally('france', 'russia'); ally('great_britain', 'russia'); ally('great_britain', 'japan');
    ally('germany', 'austria_hungary'); ally('germany', 'ottomans');
    rival('germany', 'france'); rival('germany', 'great_britain'); rival('austria_hungary', 'russia'); rival('austria_hungary', 'serbia');
    addCB('germany', { id: 'cb_ger_fra', type: 'imperial', targetCountryId: 'france', targetLocationId: 'paris', label: 'Great War Mobilization', expiresYear: 1930, antagonismFactor: 0.7 });
    addCB('austria_hungary', { id: 'cb_auh_ser', type: 'conquest', targetCountryId: 'serbia', targetLocationId: 'belgrade', label: 'July Ultimatum', expiresYear: 1930, antagonismFactor: 0.65 });
  } else {
    // 2026 Real Geopolitics & Flashpoints
    ally('usa', 'israel'); ally('usa', 'taiwan'); ally('usa', 'great_britain');
    ally('usa', 'france'); ally('usa', 'germany'); ally('usa', 'japan');
    ally('usa', 'south_korea'); ally('usa', 'australia'); ally('usa', 'canada');
    ally('usa', 'ukraine'); ally('usa', 'poland'); ally('usa', 'italy');
    ally('usa', 'finland'); ally('usa', 'sweden'); ally('usa', 'norway'); ally('usa', 'iceland');
    ally('france', 'germany'); ally('great_britain', 'ukraine'); ally('finland', 'sweden');
    ally('china', 'russia'); ally('china', 'north_korea'); ally('china', 'iran');
    ally('russia', 'belarus'); ally('russia', 'iran'); ally('russia', 'north_korea'); ally('russia', 'cuba');
    ally('india', 'japan'); ally('india', 'israel');

    rival('usa', 'china'); rival('usa', 'russia'); rival('usa', 'iran');
    rival('usa', 'north_korea'); rival('usa', 'cuba');
    rival('israel', 'iran'); rival('taiwan', 'china'); rival('ukraine', 'russia');
    rival('south_korea', 'north_korea'); rival('india', 'china'); rival('india', 'pakistan');

    addCB('usa', { id: 'cb_2026_orb', type: 'orbital_supremacy', targetCountryId: 'china', label: 'Indo-Pacific & Orbital Supremacy', expiresYear: 2150, antagonismFactor: 0.65 });
    addCB('china', { id: 'cb_2026_twn', type: 'conquest', targetCountryId: 'taiwan', targetLocationId: 'taiwan', label: 'Taiwan Strait Crisis', expiresYear: 2100, antagonismFactor: 0.75 });
    addCB('china', { id: 'cb_2026_chn', type: 'orbital_supremacy', targetCountryId: 'usa', label: 'Pacific & Lunar Hegemony', expiresYear: 2150, antagonismFactor: 0.65 });
    addCB('israel', { id: 'cb_2026_isr_irn', type: 'conquest', targetCountryId: 'iran', targetLocationId: 'tehran', label: 'Preemptive Strategic Deterrence', expiresYear: 2100, antagonismFactor: 0.7 });
    addCB('iran', { id: 'cb_2026_irn_isr', type: 'conquest', targetCountryId: 'israel', targetLocationId: 'tel_aviv', label: 'Levant Escalation', expiresYear: 2100, antagonismFactor: 0.75 });
    addCB('russia', { id: 'cb_2026_rus_ukr', type: 'conquest', targetCountryId: 'ukraine', targetLocationId: 'kiev', label: 'Eastern Front Offensive', expiresYear: 2100, antagonismFactor: 0.8 });
    addCB('usa', { id: 'cb_2026_usa_cub', type: 'imperial', targetCountryId: 'cuba', targetLocationId: 'havana', label: 'Caribbean Security Crisis', expiresYear: 2100, antagonismFactor: 0.7 });
  }
}

// ----------------------------------------------------------------------------
// 2026 Nuclear Arsenals, Aircraft Carrier Strike Groups & Multi-Theater Forces
// ----------------------------------------------------------------------------
const NUCLEAR_STOCKPILES_2026: Record<string, number> = {
  russia: 5500,
  usa: 3700,
  china: 600,
  france: 290,
  great_britain: 225,
  india: 172,
  pakistan: 170,
  israel: 90,
  north_korea: 50,
};

function apply2026SuperpowerForces(
  countries: Record<string, Country>,
  armies: Record<string, Army>,
  navies: Record<string, Navy>,
  locations: Record<string, Location>
): void {
  // 1. Assign exact 2026 Nuclear Stockpiles & Triad Readiness
  for (const [cid, warheads] of Object.entries(NUCLEAR_STOCKPILES_2026)) {
    const c = countries[cid];
    if (!c) continue;
    c.nuclearStockpile = warheads;
    c.nuclearReadiness = true;
    c.defconLevel = 3;
  }

  // Helper to replace a nation's default fleet with authentic 2026 modern fleets
  const clearNaviesOf = (cid: string) => {
    for (const [nid, nav] of Object.entries(navies)) {
      if (nav.ownerId === cid) delete navies[nid];
    }
  };
  const addNavy = (
    id: string,
    ownerId: string,
    name: string,
    seaZoneId: string,
    counts: { carrier?: number; destroyer?: number; submarine?: number; transport?: number; admiral?: string }
  ) => {
    if (!countries[ownerId] || !locations[seaZoneId]?.isSea) return;
    navies[id] = createModernNavy(id, ownerId, name, seaZoneId, counts);
  };
  const addArmy = (
    id: string,
    ownerId: string,
    name: string,
    locationId: string,
    counts: { inf: number; tank: number; aircraft: number; general?: string; skill?: number }
  ) => {
    const c = countries[ownerId];
    if (!c || !locations[locationId] || locations[locationId].isSea) return;
    armies[id] = createModernArmy(id, ownerId, c.adjective, name, locationId, counts);
  };

  // 2. UNITED STATES: 11 Aircraft Carriers across 5 global fleets + 4 CONUS/Pacific armies!
  if (countries['usa']) {
    clearNaviesOf('usa');
    addNavy('navy_usa_2nd', 'usa', 'US 2nd Fleet (Atlantic CSG)', 'sea_us_east', { carrier: 3, destroyer: 8, submarine: 5, transport: 6, admiral: 'Adm. Norfolk Command' });
    addNavy('navy_usa_7th', 'usa', 'US 7th Fleet (Indo-Pacific CSG)', 'sea_taiwan_strait', { carrier: 3, destroyer: 8, submarine: 5, transport: 6, admiral: 'Adm. Yokosuka Command' });
    addNavy('navy_usa_3rd', 'usa', 'US 3rd Fleet (Pacific CSG)', 'sea_california', { carrier: 2, destroyer: 6, submarine: 4, transport: 4, admiral: 'Adm. San Diego Command' });
    addNavy('navy_usa_5th', 'usa', 'US 5th Fleet (Persian Gulf CSG)', 'sea_arabian_w', { carrier: 2, destroyer: 5, submarine: 3, transport: 3, admiral: 'Adm. Bahrain Command' });
    addNavy('navy_usa_6th', 'usa', 'US 6th Fleet (Mediterranean CSG)', 'sea_ionian', { carrier: 1, destroyer: 4, submarine: 3, transport: 3, admiral: 'Adm. Naples Command' });

    // Multi-theater US armies (Texas army ready to march directly across the Mexican border!)
    addArmy('army_usa_texas', 'usa', 'US Southern Command (Texas)', 'houston', { inf: 8, tank: 5, aircraft: 4, general: 'Gen. Fort Cavazos', skill: 82 });
    addArmy('army_usa_pacific', 'usa', 'US Western Command (California)', 'san_francisco', { inf: 6, tank: 4, aircraft: 4, general: 'Gen. Camp Pendleton', skill: 80 });
    addArmy('army_usa_hawaii', 'usa', 'US INDOPACOM (Hawaii)', 'us_hawaii', { inf: 4, tank: 2, aircraft: 3, general: 'Gen. Pearl Harbor', skill: 82 });
  }

  // 3. CHINA: 3 Aircraft Carriers (2 East Sea / Taiwan Strait + 1 South China Sea) + 3 PLA Theaters
  if (countries['china']) {
    clearNaviesOf('china');
    addNavy('navy_china_east', 'china', 'PLAN East Sea Carrier Group', 'sea_taiwan_strait', { carrier: 2, destroyer: 8, submarine: 6, transport: 6, admiral: 'Adm. Fujian' });
    addNavy('navy_china_south', 'china', 'PLAN South Sea Carrier Group', 'sea_south_china', { carrier: 1, destroyer: 5, submarine: 4, transport: 4, admiral: 'Adm. Sanya' });
    addArmy('army_china_east', 'china', 'PLA Eastern Theater Command', 'fuzhou', { inf: 10, tank: 5, aircraft: 4, general: 'Gen. Eastern Theater', skill: 78 });
    addArmy('army_china_south', 'china', 'PLA Southern Theater Command', 'canton', { inf: 8, tank: 4, aircraft: 3, general: 'Gen. Southern Theater', skill: 75 });
  }

  // 4. UNITED KINGDOM: 2 Aircraft Carriers (HMS Queen Elizabeth & Prince of Wales)
  if (countries['great_britain']) {
    clearNaviesOf('great_britain');
    addNavy('navy_uk_home', 'great_britain', 'Royal Navy Carrier Strike Group', 'sea_channel', { carrier: 2, destroyer: 6, submarine: 4, transport: 4, admiral: 'Adm. Portsmouth' });
  }

  // 5. FRANCE: 1 Aircraft Carrier (Charles de Gaulle)
  if (countries['france']) {
    clearNaviesOf('france');
    addNavy('navy_france_med', 'france', 'Marine Nationale (Charles de Gaulle)', 'sea_balearic', { carrier: 1, destroyer: 5, submarine: 4, transport: 4, admiral: 'Amiral Toulon' });
    addArmy('army_france_east', 'france', 'Armée de Terre (Rhine Corps)', 'reims', { inf: 6, tank: 3, aircraft: 3, general: 'Gén. Grand Est', skill: 76 });
  }

  // 6. INDIA: 2 Aircraft Carriers (INS Vikrant & INS Vikramaditya)
  if (countries['india']) {
    clearNaviesOf('india');
    addNavy('navy_india_west', 'india', 'Indian Western Fleet (INS Vikrant)', 'sea_arabian_e', { carrier: 1, destroyer: 5, submarine: 3, transport: 3 });
    addNavy('navy_india_east', 'india', 'Indian Eastern Fleet (INS Vikramaditya)', 'sea_bengal', { carrier: 1, destroyer: 4, submarine: 3, transport: 3 });
    addArmy('army_india_south', 'india', 'Indian Southern Command', 'bombay', { inf: 8, tank: 4, aircraft: 3, skill: 74 });
  }

  // 7. RUSSIA: Northern & Black Sea Fleets + Multi-Front Armies
  if (countries['russia']) {
    clearNaviesOf('russia');
    addNavy('navy_russia_north', 'russia', 'Russian Northern Fleet', 'sea_barents', { destroyer: 6, submarine: 8, transport: 3 });
    addNavy('navy_russia_pacific', 'russia', 'Russian Pacific Fleet', 'sea_japan', { destroyer: 5, submarine: 6, transport: 3 });
    addArmy('army_russia_south', 'russia', 'Russian Southern Military District', 'azov', { inf: 10, tank: 6, aircraft: 3, skill: 72 });
    addArmy('army_russia_east', 'russia', 'Russian Eastern Military District', 'vladivostok', { inf: 6, tank: 3, aircraft: 2, skill: 70 });
  }

  // 8. ISRAEL, IRAN, TAIWAN, UKRAINE, CUBA, MEXICO, NORTH/SOUTH KOREA, JAPAN, GERMANY, BRAZIL
  if (countries['israel']) {
    addArmy('army_israel_idf', 'israel', 'IDF Southern & Air Command', 'tel_aviv', { inf: 5, tank: 5, aircraft: 5, general: 'Maj. Gen. Iron Dome', skill: 86 });
  }
  if (countries['iran']) {
    addNavy('navy_iran_gulf', 'iran', 'Iranian Gulf Flotilla', 'sea_persian_gulf', { destroyer: 3, submarine: 5, transport: 2 });
    addArmy('army_iran_hormuz', 'iran', 'IRGC Hormuz Command', 'shiraz', { inf: 7, tank: 3, aircraft: 2, skill: 70 });
  }
  if (countries['taiwan']) {
    clearNaviesOf('taiwan');
    addNavy('navy_taiwan_strait', 'taiwan', 'ROC Strait Defense Fleet', 'sea_taiwan_strait', { destroyer: 5, submarine: 4, transport: 3 });
  }
  if (countries['ukraine']) {
    addArmy('army_ukraine_east', 'ukraine', 'Ukrainian Eastern Defense Corps', 'kharkiv', { inf: 8, tank: 4, aircraft: 3, general: 'Gen. Kharkiv', skill: 82 });
  }
  if (countries['mexico']) {
    addArmy('army_mexico_north', 'mexico', 'Ejército Mexicano (Norte)', 'monterrey', { inf: 6, tank: 2, aircraft: 2, skill: 68 });
  }
  if (countries['japan']) {
    clearNaviesOf('japan');
    addNavy('navy_japan_jmsdf', 'japan', 'JMSDF Combined Fleet', 'sea_japan_e', { destroyer: 8, submarine: 6, transport: 4 });
  }
  if (countries['brazil']) {
    addArmy('army_brazil_sp', 'brazil', 'Exército Brasileiro (Sudeste)', 'sao_paulo', { inf: 7, tank: 3, aircraft: 2, skill: 70 });
  }
  if (countries['germany']) {
    addArmy('army_germany_west', 'germany', 'Bundeswehr Rapid Reaction Corps', 'cologne', { inf: 6, tank: 4, aircraft: 3, skill: 76 });
  }
}

// ----------------------------------------------------------------------------
// Era-Appropriate Rulers Across All 7 Bookmarks (1444..2026)
// ----------------------------------------------------------------------------
interface RulerOverride {
  name: string;
  dynasty: string;
  title: string;
  age?: number;
}

const BOOKMARK_RULERS: Partial<Record<StartDateId, Record<string, RulerOverride>>> = {
  '1444': {
    france: { name: 'Charles VII', dynasty: 'de Valois', title: 'King', age: 41 },
    england: { name: 'Henry VI', dynasty: 'Lancaster', title: 'King', age: 22 },
    ottomans: { name: 'Murad II', dynasty: 'Osmanoglu', title: 'Sultan', age: 40 },
    byzantium: { name: 'John VIII', dynasty: 'Palaiologos', title: 'Basileus', age: 51 },
    castile: { name: 'John II', dynasty: 'Trastámara', title: 'King', age: 39 },
    aragon: { name: 'Alfonso V', dynasty: 'Trastámara', title: 'King', age: 48 },
    portugal: { name: 'Afonso V', dynasty: 'Aviz', title: 'King', age: 12 },
    austria: { name: 'Frederick III', dynasty: 'von Habsburg', title: 'Emperor', age: 29 },
    poland: { name: 'Casimir IV', dynasty: 'Jagiellon', title: 'King', age: 17 },
    lithuania: { name: 'Casimir Jagiellon', dynasty: 'Jagiellon', title: 'Grand Duke', age: 17 },
    muscovy: { name: 'Vasily II', dynasty: 'Rurikid', title: 'Grand Prince', age: 29 },
    mamluks: { name: 'Jaqmaq', dynasty: 'Burji Mamluk', title: 'Sultan', age: 71 },
    venice: { name: 'Francesco Foscari', dynasty: 'Foscari', title: 'Doge', age: 71 },
    burgundy: { name: 'Philip the Good', dynasty: 'Valois-Burgundy', title: 'Duke', age: 48 },
    ming: { name: 'Zhengtong', dynasty: 'Zhu', title: 'Emperor', age: 17 },
    timurids: { name: 'Shah Rukh', dynasty: 'Timurid', title: 'Emir', age: 67 },
    vijayanagara: { name: 'Deva Raya II', dynasty: 'Sangama', title: 'Maharaja', age: 42 },
    songhai: { name: 'Sulaiman Dama', dynasty: 'Sonni', title: 'King', age: 38 },
    aztec: { name: 'Moctezuma I', dynasty: 'Acamapichtli', title: 'Tlatoani', age: 46 },
    inca: { name: 'Pachacuti', dynasty: 'Hanan Cusco', title: 'Sapa Inca', age: 26 },
    japan: { name: 'Ashikaga Yoshikatsu', dynasty: 'Ashikaga', title: 'Shogun', age: 10 },
    korea: { name: 'Sejong the Great', dynasty: 'Yi', title: 'King', age: 47 },
  },
  '1492': {
    spain: { name: 'Ferdinand & Isabella', dynasty: 'Trastámara', title: 'Monarchs', age: 40 },
    portugal: { name: 'John II', dynasty: 'Aviz', title: 'King', age: 37 },
    france: { name: 'Charles VIII', dynasty: 'de Valois', title: 'King', age: 22 },
    england: { name: 'Henry VII', dynasty: 'Tudor', title: 'King', age: 35 },
    ottomans: { name: 'Bayezid II', dynasty: 'Osmanoglu', title: 'Sultan', age: 44 },
    austria: { name: 'Frederick III', dynasty: 'von Habsburg', title: 'Emperor', age: 77 },
    russia: { name: 'Ivan III the Great', dynasty: 'Rurikid', title: 'Grand Prince', age: 52 },
    poland: { name: 'John I Albert', dynasty: 'Jagiellon', title: 'King', age: 32 },
    ming: { name: 'Hongzhi', dynasty: 'Zhu', title: 'Emperor', age: 22 },
    mughals: { name: 'Babur', dynasty: 'Timurid-Mughal', title: 'Emir', age: 19 },
    songhai: { name: 'Sonni Ali', dynasty: 'Sonni', title: 'Askia', age: 58 },
    aztec: { name: 'Ahuitzotl', dynasty: 'Acamapichtli', title: 'Tlatoani', age: 24 },
    inca: { name: 'Topa Inca Yupanqui', dynasty: 'Hanan Cusco', title: 'Sapa Inca', age: 51 },
    japan: { name: 'Ashikaga Yoshitane', dynasty: 'Ashikaga', title: 'Shogun', age: 26 },
    persia: { name: 'Ismail I', dynasty: 'Safavid', title: 'Shah', age: 18 },
    mamluks: { name: 'Qaitbay', dynasty: 'Burji Mamluk', title: 'Sultan', age: 75 },
    venice: { name: 'Agostino Barbarigo', dynasty: 'Barbarigo', title: 'Doge', age: 73 },
  },
  '1618': {
    spain: { name: 'Philip III', dynasty: 'Habsburg', title: 'King', age: 40 },
    france: { name: 'Louis XIII', dynasty: 'de Bourbon', title: 'King', age: 17 },
    england: { name: 'James I', dynasty: 'Stuart', title: 'King', age: 51 },
    austria: { name: 'Matthias', dynasty: 'von Habsburg', title: 'Emperor', age: 61 },
    sweden: { name: 'Gustavus Adolphus', dynasty: 'Vasa', title: 'King', age: 23 },
    netherlands: { name: 'Maurice of Nassau', dynasty: 'Orange', title: 'Stadtholder', age: 50 },
    ottomans: { name: 'Osman II', dynasty: 'Osmanoglu', title: 'Sultan', age: 14 },
    russia: { name: 'Michael I', dynasty: 'Romanov', title: 'Tsar', age: 21 },
    poland: { name: 'Sigismund III', dynasty: 'Vasa', title: 'King', age: 51 },
    denmark: { name: 'Christian IV', dynasty: 'Oldenburg', title: 'King', age: 41 },
    persia: { name: 'Abbas the Great', dynasty: 'Safavid', title: 'Shah', age: 47 },
    mughals: { name: 'Jahangir', dynasty: 'Timurid-Mughal', title: 'Padishah', age: 48 },
    ming: { name: 'Wanli', dynasty: 'Zhu', title: 'Emperor', age: 54 },
    japan: { name: 'Tokugawa Hidetada', dynasty: 'Tokugawa', title: 'Shogun', age: 39 },
    portugal: { name: 'Philip II', dynasty: 'Habsburg', title: 'King', age: 40 },
  },
  '1789': {
    france: { name: 'Louis XVI', dynasty: 'de Bourbon', title: 'King', age: 34 },
    great_britain: { name: 'George III', dynasty: 'Hanover', title: 'King', age: 51 },
    usa: { name: 'George Washington', dynasty: 'Republic', title: 'President', age: 57 },
    russia: { name: 'Catherine the Great', dynasty: 'Romanov', title: 'Empress', age: 60 },
    prussia: { name: 'Frederick William II', dynasty: 'Hohenzollern', title: 'King', age: 44 },
    austria: { name: 'Joseph II', dynasty: 'Habsburg-Lorraine', title: 'Emperor', age: 48 },
    spain: { name: 'Charles IV', dynasty: 'de Borbón', title: 'King', age: 40 },
    ottomans: { name: 'Selim III', dynasty: 'Osmanoglu', title: 'Sultan', age: 27 },
    qing: { name: 'Qianlong', dynasty: 'Aisin Gioro', title: 'Emperor', age: 77 },
    maratha: { name: 'Madhavrao II', dynasty: 'Peshwa', title: 'Peshwa', age: 15 },
    japan: { name: 'Tokugawa Ienari', dynasty: 'Tokugawa', title: 'Shogun', age: 16 },
    brazil: { name: 'Maria I', dynasty: 'Bragança', title: 'Queen', age: 54 },
    sweden: { name: 'Gustav III', dynasty: 'Holstein-Gottorp', title: 'King', age: 43 },
    poland: { name: 'Stanisław II', dynasty: 'Poniatowski', title: 'King', age: 57 },
    netherlands: { name: 'William V', dynasty: 'Orange', title: 'Stadtholder', age: 41 },
    persia: { name: 'Agha Mohammad', dynasty: 'Qajar', title: 'Shah', age: 47 },
    portugal: { name: 'Maria I', dynasty: 'Bragança', title: 'Queen', age: 54 },
  },
  '1914': {
    germany: { name: 'Wilhelm II', dynasty: 'Hohenzollern', title: 'Kaiser', age: 55 },
    great_britain: { name: 'George V', dynasty: 'Windsor', title: 'King', age: 49 },
    france: { name: 'Raymond Poincaré', dynasty: 'Third Republic', title: 'President', age: 53 },
    russia: { name: 'Nicholas II', dynasty: 'Romanov', title: 'Tsar', age: 46 },
    usa: { name: 'Woodrow Wilson', dynasty: 'United States', title: 'President', age: 57 },
    austria_hungary: { name: 'Franz Joseph I', dynasty: 'Habsburg-Lorraine', title: 'Emperor', age: 83 },
    ottomans: { name: 'Mehmed V', dynasty: 'Osmanoglu', title: 'Sultan', age: 69 },
    japan: { name: 'Emperor Taishō', dynasty: 'Yamato', title: 'Emperor', age: 34 },
    italy: { name: 'Victor Emmanuel III', dynasty: 'Savoy', title: 'King', age: 44 },
    china: { name: 'Yuan Shikai', dynasty: 'Republic of China', title: 'President', age: 54 },
    brazil: { name: 'Hermes da Fonseca', dynasty: 'First Republic', title: 'President', age: 59 },
    australia: { name: 'Joseph Cook', dynasty: 'Commonwealth', title: 'Prime Minister', age: 53 },
    canada: { name: 'Robert Borden', dynasty: 'Dominion', title: 'Prime Minister', age: 60 },
    spain: { name: 'Alfonso XIII', dynasty: 'de Borbón', title: 'King', age: 28 },
    portugal: { name: 'Manuel de Arriaga', dynasty: 'First Republic', title: 'President', age: 74 },
    netherlands: { name: 'Wilhelmina', dynasty: 'Orange-Nassau', title: 'Queen', age: 33 },
    sweden: { name: 'Gustaf V', dynasty: 'Bernadotte', title: 'King', age: 56 },
    norway: { name: 'Haakon VII', dynasty: 'Glücksburg', title: 'King', age: 41 },
    denmark: { name: 'Christian X', dynasty: 'Glücksburg', title: 'King', age: 43 },
    switzerland: { name: 'Arthur Hoffmann', dynasty: 'Federal Council', title: 'President', age: 57 },
    serbia: { name: 'Peter I', dynasty: 'Karađorđević', title: 'King', age: 70 },
    bulgaria: { name: 'Ferdinand I', dynasty: 'Saxe-Coburg', title: 'Tsar', age: 53 },
    persia: { name: 'Ahmad Shah', dynasty: 'Qajar', title: 'Shah', age: 16 },
    ethiopia: { name: 'Lij Iyasu', dynasty: 'Solomonic', title: 'Emperor', age: 19 },
    mexico: { name: 'Venustiano Carranza', dynasty: 'Constitutionalist', title: 'First Chief', age: 54 },
    argentina: { name: 'Roque Sáenz Peña', dynasty: 'Republic', title: 'President', age: 63 },
    siam: { name: 'Vajiravudh (Rama VI)', dynasty: 'Chakri', title: 'King', age: 33 },
  },
  '2026': {
    usa: { name: 'Donald Trump', dynasty: 'United States', title: 'President', age: 79 },
    china: { name: 'Xi Jinping', dynasty: 'People’s Republic', title: 'President', age: 72 },
    russia: { name: 'Vladimir Putin', dynasty: 'Russian Federation', title: 'President', age: 73 },
    great_britain: { name: 'Keir Starmer', dynasty: 'Westminster', title: 'Prime Minister', age: 63 },
    france: { name: 'Emmanuel Macron', dynasty: 'Fifth Republic', title: 'President', age: 48 },
    germany: { name: 'Friedrich Merz', dynasty: 'Federal Republic', title: 'Chancellor', age: 70 },
    india: { name: 'Narendra Modi', dynasty: 'Republic of India', title: 'Prime Minister', age: 75 },
    mexico: { name: 'Claudia Sheinbaum', dynasty: 'United Mexican States', title: 'President', age: 63 },
    canada: { name: 'Mark Carney', dynasty: 'Parliament of Canada', title: 'Prime Minister', age: 60 },
    brazil: { name: 'Luiz Inácio Lula da Silva', dynasty: 'Federative Republic', title: 'President', age: 80 },
    ukraine: { name: 'Volodymyr Zelenskyy', dynasty: 'Ukraine', title: 'President', age: 48 },
    israel: { name: 'Benjamin Netanyahu', dynasty: 'State of Israel', title: 'Prime Minister', age: 76 },
    iran: { name: 'Masoud Pezeshkian', dynasty: 'Islamic Republic', title: 'President', age: 71 },
    taiwan: { name: 'Lai Ching-te', dynasty: 'Republic of China', title: 'President', age: 66 },
    cuba: { name: 'Miguel Díaz-Canel', dynasty: 'Republic of Cuba', title: 'President', age: 65 },
    north_korea: { name: 'Kim Jong Un', dynasty: 'DPRK', title: 'Supreme Leader', age: 42 },
    italy: { name: 'Giorgia Meloni', dynasty: 'Italian Republic', title: 'Prime Minister', age: 49 },
    spain: { name: 'Pedro Sánchez', dynasty: 'Kingdom of Spain', title: 'Prime Minister', age: 53 },
    turkey: { name: 'Recep Tayyip Erdoğan', dynasty: 'Republic of Türkiye', title: 'President', age: 71 },
    saudi_arabia: { name: 'Mohammed bin Salman', dynasty: 'Al Saud', title: 'Crown Prince', age: 40 },
    japan: { name: 'Shigeru Ishiba', dynasty: 'National Diet', title: 'Prime Minister', age: 68 },
    south_korea: { name: 'Lee Jae-myung', dynasty: 'Republic of Korea', title: 'President', age: 62 },
    australia: { name: 'Anthony Albanese', dynasty: 'Commonwealth', title: 'Prime Minister', age: 62 },
    poland: { name: 'Donald Tusk', dynasty: 'Third Republic', title: 'Prime Minister', age: 68 },
    egypt: { name: 'Abdel Fattah el-Sisi', dynasty: 'Arab Republic', title: 'President', age: 71 },
    nigeria: { name: 'Bola Tinubu', dynasty: 'Federal Republic', title: 'President', age: 73 },
    indonesia: { name: 'Prabowo Subianto', dynasty: 'Republic of Indonesia', title: 'President', age: 74 },
    south_africa: { name: 'Cyril Ramaphosa', dynasty: 'Republic of South Africa', title: 'President', age: 73 },
    argentina: { name: 'Javier Milei', dynasty: 'Argentine Republic', title: 'President', age: 55 },
    pakistan: { name: 'Shehbaz Sharif', dynasty: 'Islamic Republic', title: 'Prime Minister', age: 74 },
  },
};

function applyBookmarkRuler(bookmarkId: StartDateId, country: Country): void {
  if (bookmarkId === '2026') {
    const gov = MODERN_GOV_2026[country.id];
    if (gov) {
      if (gov.rulerName) country.ruler.name = gov.rulerName;
      if (gov.rulerTitle) country.ruler.title = gov.rulerTitle;
      if (gov.rulerAge !== undefined) country.ruler.age = gov.rulerAge;
      country.ruler.dynasty = gov.rulingPartyName;
      if (gov.portraitKey) country.ruler.portraitKey = gov.portraitKey;
      country.governmentType = gov.governmentType;
      country.rulingPartyName = gov.rulingPartyName;
      country.nextElectionYear = gov.nextElectionYear;
      country.approvalRating = gov.approvalRating;
      country.parliamentSeats = gov.parliamentSeats ? { ...gov.parliamentSeats } : undefined;
      return;
    }
  }

  const override = BOOKMARK_RULERS[bookmarkId]?.[country.id];
  if (override) {
    country.ruler.name = override.name;
    country.ruler.dynasty = override.dynasty;
    country.ruler.title = override.title;
    if (override.age !== undefined) country.ruler.age = override.age;
    return;
  }

  if (bookmarkId === '2026') {
    country.ruler.name = `Head of State (${country.name})`;
    country.ruler.dynasty = 'Modern Republic';
    country.ruler.title = 'President';
    country.ruler.age = 54;
  } else if (bookmarkId === '1914') {
    country.ruler.name = `Cabinet of ${country.name}`;
    country.ruler.dynasty = 'National Assembly';
    country.ruler.title = 'Premier';
    country.ruler.age = 54;
  }
}

// ----------------------------------------------------------------------------
// Master Bookmark Builder — Populates Countries, Armies, Navies & Ownership
// ----------------------------------------------------------------------------
export function buildBookmarkWorld(
  bookmarkId: StartDateId,
  locations: Record<string, Location>,
  modernIsoByLoc: Record<string, string>
): {
  countries: Record<string, Country>;
  armies: Record<string, Army>;
  navies: Record<string, Navy>;
  spawnedInstitutionIds: string[];
} {
  applyOwnershipForBookmark(bookmarkId, locations, modernIsoByLoc);

  const activeCountryIds = new Set<string>();
  for (const loc of Object.values(locations)) {
    if (!loc.isSea && loc.ownerId && GLOBAL_COUNTRY_DEFS[loc.ownerId]) {
      activeCountryIds.add(loc.ownerId);
    }
  }

  const bm = START_BOOKMARKS_BY_ID[bookmarkId];
  for (const fid of bm.featuredCountryIds) {
    const def = GLOBAL_COUNTRY_DEFS[fid];
    if (!def) continue;
    activeCountryIds.add(fid);
    const cap = locations[def.capitalLocationId];
    if (cap && !cap.isSea && cap.ownerId !== fid) {
      cap.ownerId = fid;
      cap.controllerId = fid;
      cap.isColonizable = false;
      cap.colonizationProgress = 100;
      cap.coreIds = [fid];
      cap.integratedBy = [fid];
    }
  }

  const tech = getEraStartingTech(bookmarkId);
  const countries: Record<string, Country> = {};
  const armies: Record<string, Army> = {};
  const navies: Record<string, Navy> = {};

  let idx = 0;
  for (const cid of activeCountryIds) {
    const def = GLOBAL_COUNTRY_DEFS[cid];
    if (!def) continue;

    const owned = Object.values(locations).filter((l) => !l.isSea && l.ownerId === cid);
    if (owned.length === 0) continue;

    let capitalId = def.capitalLocationId;
    if ((bookmarkId === '1914' || bookmarkId === '2026') && cid === 'japan' && locations['tokyo']?.ownerId === cid) {
      capitalId = 'tokyo';
    }
    if (bookmarkId === '2026' && cid === 'brazil' && locations['brasilia']?.ownerId === cid) {
      capitalId = 'brasilia';
    }
    if (!locations[capitalId] || locations[capitalId].ownerId !== cid) {
      owned.sort((a, b) => b.development - a.development);
      capitalId = owned[0].id;
    }

    const effectiveDef = capitalId === def.capitalLocationId ? def : { ...def, capitalLocationId: capitalId };
    const { country, army, navy } = instantiateCountry(
      effectiveDef,
      idx++,
      bookmarkId,
      tech.advances,
      tech.institutions
    );
    applyBookmarkRuler(bookmarkId, country);

    countries[cid] = country;
    armies[army.id] = army;
    if (navy && locations[navy.locationId]?.isSea) {
      navies[navy.id] = navy;
    }
  }

  if (bookmarkId === '2026') {
    apply2026SuperpowerForces(countries, armies, navies, locations);
  }

  applyBookmarkDiplomacy(bookmarkId, countries);

  return {
    countries,
    armies,
    navies,
    spawnedInstitutionIds: tech.spawnedInstitutions,
  };
}

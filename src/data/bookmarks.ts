// ============================================================================
// Rulers & Ruin — 7 Historical & Modern Start Date Bookmarks (1337 -> 2026)
// Applies realistic borders, active countries, era tech/institutions, rulers,
// diplomacy, and colonizable frontiers for every StartDateId across 6 continents.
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
import { GLOBAL_COUNTRY_DEFS, instantiateCountry } from './countriesGlobal';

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

  // Grant all advances from strictly earlier ages + starter advances of current age
  const advances = ADVANCES_LIST.filter((adv) => {
    const aIdx = AGE_ORDER.indexOf(adv.ageId);
    if (aIdx < ageIdx) return true;
    if (aIdx === ageIdx && adv.prerequisites.length === 0) return true;
    // In 2026, unlock modern core infrastructure & proto-AGI readiness (keeping orbital_colonization & AGI just 1-2 techs away!)
    if (bookmarkId === '2026' && ['global_fiber_net', 'automated_logistics', 'autonomous_drones', 'renewable_fusion_grid'].includes(adv.id)) {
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
// Modern ISO-3166 Numeric ID -> Playable Country ID (for 2026 real Earth borders)
// ----------------------------------------------------------------------------
const ISO_TO_2026_COUNTRY: Record<string, string> = {
  // North America
  '840': 'usa', '124': 'canada', '484': 'mexico', '304': 'denmark',
  '192': 'mexico', '214': 'mexico', '332': 'mexico', '388': 'mexico', '630': 'usa',
  '320': 'mexico', '340': 'mexico', '558': 'mexico', '188': 'mexico', '591': 'colombia',
  // South America
  '076': 'brazil', '032': 'argentina', '858': 'argentina', '600': 'argentina',
  '170': 'colombia', '862': 'colombia', '328': 'brazil', '740': 'brazil',
  '604': 'peru', '218': 'peru', '068': 'peru', '152': 'chile', '238': 'great_britain',
  // Europe
  '826': 'great_britain', '372': 'ireland', '352': 'norway',
  '250': 'france', '724': 'spain', '620': 'portugal',
  '056': 'netherlands', '528': 'netherlands', '442': 'france',
  '276': 'germany', '756': 'switzerland', '040': 'austria', '203': 'poland',
  '380': 'italy', '208': 'denmark', '752': 'sweden', '578': 'norway', '246': 'sweden',
  '616': 'poland', '440': 'poland', '428': 'poland', '233': 'poland',
  '112': 'russia', '804': 'ukraine', '643': 'russia',
  '348': 'hungary', '703': 'hungary', '191': 'austria', '705': 'austria',
  '688': 'serbia', '070': 'serbia', '008': 'serbia', '807': 'serbia',
  '100': 'bulgaria', '642': 'bulgaria', '498': 'ukraine', '300': 'italy',
  // Middle East & Asia
  '792': 'turkey', '196': 'turkey', '760': 'turkey', '422': 'egypt', '376': 'egypt', '275': 'egypt', '400': 'saudi_arabia',
  '368': 'iran', '682': 'saudi_arabia', '887': 'saudi_arabia', '512': 'saudi_arabia', '784': 'saudi_arabia', '414': 'saudi_arabia',
  '268': 'turkey', '051': 'iran', '031': 'iran', '364': 'iran', '004': 'pakistan',
  '398': 'russia', '860': 'russia', '795': 'iran', '417': 'russia', '762': 'russia',
  '586': 'pakistan', '356': 'india', '050': 'india', '524': 'india', '144': 'india',
  '156': 'china', '158': 'china', '496': 'china',
  '410': 'south_korea', '408': 'south_korea', '392': 'japan',
  '704': 'vietnam', '764': 'siam', '116': 'siam', '418': 'siam', '104': 'siam',
  '458': 'indonesia', '360': 'indonesia', '096': 'indonesia', '608': 'philippines',
  // Africa
  '818': 'egypt', '434': 'egypt', '788': 'tunis', '012': 'morocco', '504': 'morocco', '732': 'morocco',
  '729': 'egypt', '728': 'ethiopia', '231': 'ethiopia', '232': 'ethiopia', '706': 'ethiopia',
  '566': 'nigeria', '562': 'nigeria', '466': 'nigeria', '686': 'nigeria', '478': 'morocco',
  '288': 'nigeria', '384': 'nigeria', '854': 'nigeria', '324': 'nigeria', '694': 'nigeria', '430': 'nigeria', '148': 'nigeria',
  '120': 'kongo', '140': 'kongo', '266': 'kongo', '178': 'kongo', '180': 'kongo', '024': 'kongo', '894': 'zimbabwe',
  '404': 'kenya', '800': 'kenya', '646': 'kenya', '834': 'kenya', '454': 'zimbabwe', '508': 'zimbabwe',
  '716': 'zimbabwe', '072': 'south_africa', '516': 'south_africa', '710': 'south_africa', '450': 'south_africa',
  // Oceania
  '036': 'australia', '598': 'australia', '554': 'new_zealand',
};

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
    // WorldSeeds already carries exact 1337 ownership!
    return;
  }

  if (bookmarkId === '1444') {
    for (const loc of landLocs) {
      // Ming replaces Yuan across China & Manchuria
      if (loc.ownerId === 'yuan') {
        setOwner(loc, loc.provinceId === 'prov_mongolia' ? 'golden_horde' : 'ming');
      }
      // Timurids rule Persia, Transoxiana, Mesopotamia
      if (loc.ownerId === 'persia') setOwner(loc, 'timurids');
      // Ottomans absorb Macedonia, Bulgaria, Thessaloniki, Ankara, Konya
      if (['thessaloniki', 'tarnovo', 'skopje', 'diyarbakir'].includes(loc.id)) {
        setOwner(loc, 'ottomans');
      }
      // France reconquers Normandy & Poitou; England still holds Calais & Bordeaux
      if (['rouen', 'orleans'].includes(loc.id)) setOwner(loc, 'france');
      // Burgundy holds Flanders & Holland
      if (loc.ownerId === 'flanders' || loc.ownerId === 'holland') setOwner(loc, 'burgundy');
      // Songhai expands along the Niger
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
      if (['hispaniola', 'havana'].includes(loc.id)) setOwner(loc, 'spain');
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
      if (loc.ownerId === 'teutonic_order') setOwner(loc, 'poland');
      if (loc.ownerId === 'lithuania') setOwner(loc, 'poland');
      if (loc.ownerId === 'ireland') setOwner(loc, 'england');
      // Colonial Americas & Asia (1618)
      if (loc.areaId === 'area_mesoamerica_caribbean' || loc.areaId === 'area_andes_north' || ['manila', 'buenos_aires', 'santiago_chile', 'miami'].includes(loc.id)) {
        setOwner(loc, 'spain');
      }
      if (['salvador', 'recife', 'rio_de_janeiro', 'sao_paulo', 'luanda', 'sofala', 'malacca'].includes(loc.id)) {
        setOwner(loc, 'portugal');
      }
      if (['washington', 'richmond', 'boston', 'newfoundland'].includes(loc.id)) setOwner(loc, 'england');
      if (['quebec', 'montreal', 'halifax'].includes(loc.id)) setOwner(loc, 'france');
      if (['new_york', 'jakarta', 'cape_town', 'ceylon'].includes(loc.id)) setOwner(loc, 'netherlands');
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
      if (loc.ownerId === 'burgundy' || loc.id === 'calais' || loc.id === 'bordeaux' || loc.id === 'corsica' || loc.id === 'marseille') {
        setOwner(loc, 'france');
      }
      if (loc.ownerId === 'holland') setOwner(loc, 'netherlands');
      if (loc.ownerId === 'flanders' || loc.ownerId === 'bohemia' || loc.ownerId === 'hungary' || loc.ownerId === 'milan') {
        setOwner(loc, 'austria');
      }
      if (loc.ownerId === 'brandenburg' || loc.ownerId === 'teutonic_order' || loc.id === 'wroclaw') setOwner(loc, 'prussia');
      if (loc.ownerId === 'muscovy' || loc.ownerId === 'novgorod' || loc.ownerId === 'golden_horde' || loc.ownerId === 'lithuania') {
        setOwner(loc, 'russia');
      }
      if (loc.areaId === 'area_siberia_mongolia' && loc.provinceId !== 'prov_mongolia') setOwner(loc, 'russia');
      if (loc.id === 'anchorage') setOwner(loc, 'russia');
      if (loc.ownerId === 'byzantium' || loc.ownerId === 'serbia' || loc.ownerId === 'bulgaria' || loc.ownerId === 'mamluks' || loc.ownerId === 'tunis') {
        setOwner(loc, 'ottomans');
      }
      // India 1789: British Bengal/Madras + Maratha Confederacy
      if (loc.ownerId === 'bengal' || ['madras', 'bombay'].includes(loc.id)) setOwner(loc, 'great_britain');
      else if (loc.ownerId === 'delhi' || loc.ownerId === 'vijayanagara') setOwner(loc, 'maratha');
      // Americas & Oceania 1789
      if (['boston', 'maine', 'new_york', 'onondaga', 'philadelphia', 'pittsburgh', 'washington', 'richmond', 'charleston', 'atlanta', 'ohio', 'nashville', 'detroit', 'chicago'].includes(loc.id)) {
        setOwner(loc, 'usa');
      }
      if (['quebec', 'montreal', 'toronto', 'halifax', 'newfoundland', 'jamaica', 'sydney'].includes(loc.id)) {
        setOwner(loc, 'great_britain');
      }
      if (loc.areaId === 'area_mesoamerica_caribbean' && loc.id !== 'jamaica' && loc.id !== 'hispaniola') setOwner(loc, 'spain');
      if (loc.id === 'hispaniola') setOwner(loc, 'france');
      if (['new_orleans', 'miami', 'houston', 'dallas', 'phoenix', 'los_angeles', 'san_francisco', 'manila'].includes(loc.id)) {
        setOwner(loc, 'spain');
      }
      if (loc.areaId === 'area_andes_north' || loc.areaId === 'area_southern_cone') setOwner(loc, 'spain');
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

      // Map 1914 Great War empires cleanly over real modern geography!
      if (loc.continent === 'europe') {
        if (['great_britain', 'ireland'].includes(base2026 ?? '')) setOwner(loc, 'great_britain');
        else if (['germany'].includes(base2026 ?? '') || ['poznan', 'wroclaw', 'gdansk'].includes(loc.id)) setOwner(loc, 'germany');
        else if (['austria', 'hungary'].includes(base2026 ?? '') || ['prague', 'brno', 'zagreb', 'sarajevo', 'lwov'].includes(loc.id)) setOwner(loc, 'austria_hungary');
        else if (['russia', 'ukraine', 'poland'].includes(base2026 ?? '') || ['abo', 'lapland', 'riga', 'reval', 'wilno', 'minsk'].includes(loc.id)) setOwner(loc, 'russia');
        else setOwner(loc, base2026 ?? 'france');
      } else if (loc.continent === 'asia') {
        if (['turkey'].includes(base2026 ?? '') || ['aleppo', 'damascus', 'jerusalem', 'mosul', 'baghdad', 'basra', 'mecca', 'medina'].includes(loc.id)) setOwner(loc, 'ottomans');
        else if (['india', 'pakistan'].includes(base2026 ?? '') || ['mandalay', 'rangoon', 'malacca', 'kuala_lumpur', 'aden'].includes(loc.id)) setOwner(loc, 'great_britain');
        else if (['vietnam'].includes(base2026 ?? '') || ['angkor', 'luang_prabang'].includes(loc.id)) setOwner(loc, 'france');
        else if (['indonesia'].includes(base2026 ?? '')) setOwner(loc, 'netherlands');
        else if (['philippines'].includes(base2026 ?? '')) setOwner(loc, 'usa');
        else if (['japan', 'south_korea'].includes(base2026 ?? '') || loc.id === 'taiwan') setOwner(loc, 'japan');
        else if (['iran'].includes(base2026 ?? '')) setOwner(loc, 'persia');
        else setOwner(loc, base2026 ?? 'china');
      } else if (loc.continent === 'africa') {
        if (['egypt', 'nigeria', 'kenya', 'south_africa', 'zimbabwe'].includes(base2026 ?? '') || ['accra', 'freetown', 'dongola', 'khartoum', 'juba'].includes(loc.id)) setOwner(loc, 'great_britain');
        else if (['morocco', 'tunis'].includes(base2026 ?? '') || ['dakar', 'niani', 'timbuktu', 'gao', 'niamey', 'abidjan', 'ouagadougou', 'ndjamena', 'bangui', 'libreville', 'antananarivo', 'mahajanga', 'toliara', 'mauritania', 'conakry', 'djenne', 'sahara_algeria'].includes(loc.id)) setOwner(loc, 'france');
        else if (['tripoli_libya', 'cyrenaica', 'fezzan', 'massawa', 'mogadishu'].includes(loc.id)) setOwner(loc, 'italy');
        else if (['windhoek', 'douala', 'kilwa', 'dodoma'].includes(loc.id)) setOwner(loc, 'germany');
        else if (['luanda', 'benguela', 'sofala', 'nampula', 'maputo'].includes(loc.id)) setOwner(loc, 'portugal');
        else if (['ethiopia'].includes(base2026 ?? '')) setOwner(loc, 'ethiopia');
        else setOwner(loc, 'france');
      } else if (loc.continent === 'oceania') {
        setOwner(loc, base2026 === 'new_zealand' ? 'new_zealand' : 'australia');
      } else {
        // Americas 1914: modern independent republics + Dominion of Canada
        setOwner(loc, base2026 ?? (loc.continent === 'north_america' ? 'usa' : 'brazil'));
      }
    }
    return;
  }

  // 2026: Modern Earth using exact Natural Earth ISO borders!
  for (const loc of landLocs) {
    const iso = modernIsoByLoc[loc.id];
    const owner = (iso ? ISO_TO_2026_COUNTRY[iso] : undefined) ??
      (loc.continent === 'europe' ? 'france' :
        loc.continent === 'asia' ? 'china' :
          loc.continent === 'africa' ? 'nigeria' :
            loc.continent === 'north_america' ? 'usa' :
              loc.continent === 'south_america' ? 'brazil' : 'australia');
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
    countries[a].relations[b] = -125;
    countries[b].relations[a] = -125;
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
    // 2026 Multipolar Earth
    ally('usa', 'great_britain'); ally('usa', 'france'); ally('usa', 'germany'); ally('usa', 'japan'); ally('usa', 'south_korea'); ally('usa', 'australia'); ally('usa', 'canada');
    ally('france', 'germany'); ally('china', 'russia'); ally('india', 'japan');
    rival('usa', 'china'); rival('usa', 'russia'); rival('india', 'china'); rival('india', 'pakistan');
    addCB('usa', { id: 'cb_2026_orb', type: 'orbital_supremacy', targetCountryId: 'china', label: 'Orbital & Compute Supremacy', expiresYear: 2150, antagonismFactor: 0.65 });
    addCB('china', { id: 'cb_2026_chn', type: 'orbital_supremacy', targetCountryId: 'usa', label: 'Pacific & Lunar Hegemony', expiresYear: 2150, antagonismFactor: 0.65 });
  }
}

// ----------------------------------------------------------------------------
// Era-Appropriate Rulers Across All 7 Bookmarks (1444..2026)
// Prevents 1337/1789 default rulers from appearing in later start dates!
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
    usa: { name: 'President of the USA', dynasty: 'Federal Republic', title: 'President', age: 58 },
    china: { name: 'President of China', dynasty: 'State Council', title: 'President', age: 62 },
    india: { name: 'Prime Minister of India', dynasty: 'Union Republic', title: 'Prime Minister', age: 60 },
    france: { name: 'President of France', dynasty: 'Fifth Republic', title: 'President', age: 48 },
    germany: { name: 'Federal Chancellor', dynasty: 'Federal Republic', title: 'Chancellor', age: 56 },
    great_britain: { name: 'Prime Minister of the UK', dynasty: 'Westminster', title: 'Prime Minister', age: 55 },
    japan: { name: 'Prime Minister of Japan', dynasty: 'National Diet', title: 'Prime Minister', age: 58 },
    brazil: { name: 'President of Brazil', dynasty: 'Federative Republic', title: 'President', age: 57 },
    russia: { name: 'President of Russia', dynasty: 'Russian Federation', title: 'President', age: 61 },
    nigeria: { name: 'President of Nigeria', dynasty: 'Federal Republic', title: 'President', age: 59 },
    south_korea: { name: 'President of South Korea', dynasty: 'Republic of Korea', title: 'President', age: 56 },
    australia: { name: 'Prime Minister of Australia', dynasty: 'Commonwealth', title: 'Prime Minister', age: 54 },
    canada: { name: 'Prime Minister of Canada', dynasty: 'Parliament', title: 'Prime Minister', age: 52 },
    mexico: { name: 'President of Mexico', dynasty: 'Federal Republic', title: 'President', age: 55 },
    italy: { name: 'Prime Minister of Italy', dynasty: 'Italian Republic', title: 'Prime Minister', age: 50 },
    spain: { name: 'Prime Minister of Spain', dynasty: 'Cortes Generales', title: 'Prime Minister', age: 53 },
    poland: { name: 'Prime Minister of Poland', dynasty: 'Third Republic', title: 'Prime Minister', age: 54 },
    ukraine: { name: 'President of Ukraine', dynasty: 'Kyiv Republic', title: 'President', age: 48 },
    turkey: { name: 'President of Turkey', dynasty: 'Grand Assembly', title: 'President', age: 58 },
    egypt: { name: 'President of Egypt', dynasty: 'Arab Republic', title: 'President', age: 60 },
    saudi_arabia: { name: 'Crown Council', dynasty: 'Al Saud', title: 'Monarch', age: 46 },
    iran: { name: 'President of Iran', dynasty: 'Tehran Council', title: 'President', age: 59 },
    indonesia: { name: 'President of Indonesia', dynasty: 'Nusantara Republic', title: 'President', age: 57 },
    south_africa: { name: 'President of South Africa', dynasty: 'Union Parliament', title: 'President', age: 58 },
    argentina: { name: 'President of Argentina', dynasty: 'Argentine Republic', title: 'President', age: 53 },
  },
};

function applyBookmarkRuler(bookmarkId: StartDateId, country: Country): void {
  const override = BOOKMARK_RULERS[bookmarkId]?.[country.id];
  if (override) {
    country.ruler.name = override.name;
    country.ruler.dynasty = override.dynasty;
    country.ruler.title = override.title;
    if (override.age !== undefined) country.ruler.age = override.age;
    return;
  }

  // Clean 2026 modern fallback so zero medieval rulers ever appear in 2026!
  if (bookmarkId === '2026') {
    country.ruler.name = `Head of State (${country.name})`;
    country.ruler.dynasty = 'Modern Republic';
    country.ruler.title = 'President';
    country.ruler.age = 52;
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

  // Discover all countries that actually own at least 1 land location in this bookmark
  const activeCountryIds = new Set<string>();
  for (const loc of Object.values(locations)) {
    if (!loc.isSea && loc.ownerId && GLOBAL_COUNTRY_DEFS[loc.ownerId]) {
      activeCountryIds.add(loc.ownerId);
    }
  }

  // Ensure every featured country in this bookmark owns its capital!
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

    // Verify country owns its nominal capital; if not, pick its highest-dev owned location
    const owned = Object.values(locations).filter((l) => !l.isSea && l.ownerId === cid);
    if (owned.length === 0) continue;

    let capitalId = def.capitalLocationId;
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

  applyBookmarkDiplomacy(bookmarkId, countries);

  return {
    countries,
    armies,
    navies,
    spawnedInstitutionIds: tech.spawnedInstitutions,
  };
}

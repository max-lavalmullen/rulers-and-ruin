// ============================================================================
// Rulers & Ruin v4 — Complete 167-Nation Real 2026 Sovereign World Atlas Data
// - Zero giant merged blobs: EVERY sovereign nation in countries-50m.json is
//   independently playable in 2026 with accurate iso2, real FlagSpec, authentic
//   governmentType, rulingPartyName, election cycle, ruler & portraitKey!
// ============================================================================

import type {
  CountryFlag,
  FlagEmblem,
  FlagLayout,
  FlagPattern,
  FlagSpec,
  GovernmentType,
} from '../shared/types';
import type { GlobalCountryDef } from './countriesGlobal';

export interface ModernGovProfile {
  governmentType: GovernmentType;
  rulingPartyName: string;
  nextElectionYear?: number;
  approvalRating: number;
  parliamentSeats?: { ruling: number; opposition: number };
  rulerName?: string;
  rulerTitle?: string;
  rulerAge?: number;
  portraitKey?: string;
}

function spec(
  iso2: string,
  layout: FlagLayout,
  colors: string[],
  emblem?: string,
  useModernFlag = true
): FlagSpec {
  return { iso2, layout, colors, emblem, useModernFlag };
}

function legacyFlag(
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  emblem: FlagEmblem,
  pattern: FlagPattern
): CountryFlag {
  return { primaryColor, secondaryColor, accentColor, emblem, pattern };
}

// ============================================================================
// Master FlagSpec & ISO2 Registry for ALL Core & Historical Countries
// ============================================================================
export const CORE_COUNTRY_FLAGS: Record<string, { iso2: string; flagSpec: FlagSpec }> = {
  // Western & Northern Europe
  usa: { iso2: 'US', flagSpec: spec('US', 'canton_stripes', ['#b22234', '#ffffff', '#3c3b6e'], 'stars') },
  canada: { iso2: 'CA', flagSpec: spec('CA', 'triband_center', ['#d80621', '#ffffff', '#d80621'], 'maple') },
  mexico: { iso2: 'MX', flagSpec: spec('MX', 'tricolor_v', ['#006847', '#ffffff', '#ce1126'], 'eagle') },
  great_britain: { iso2: 'GB', flagSpec: spec('GB', 'union_jack', ['#012169', '#ffffff', '#c8102e']) },
  england: { iso2: 'GB', flagSpec: spec('GB', 'historical', ['#ffffff', '#c8102e'], 'cross', false) },
  scotland: { iso2: 'GB', flagSpec: spec('GB', 'saltire', ['#005eb8', '#ffffff'], undefined, false) },
  ireland: { iso2: 'IE', flagSpec: spec('IE', 'tricolor_v', ['#169b62', '#ffffff', '#ff883e']) },
  france: { iso2: 'FR', flagSpec: spec('FR', 'tricolor_v', ['#002395', '#ffffff', '#ed2939']) },
  spain: { iso2: 'ES', flagSpec: spec('ES', 'triband_center', ['#aa151b', '#f1bf00', '#aa151b'], 'coat') },
  castile: { iso2: 'ES', flagSpec: spec('ES', 'historical', ['#d94b4b', '#f5c74c'], 'castle', false) },
  aragon: { iso2: 'ES', flagSpec: spec('ES', 'historical', ['#f2c84b', '#d9483b'], 'crown', false) },
  granada: { iso2: 'ES', flagSpec: spec('ES', 'historical', ['#c94b4b', '#f2d06b'], 'crescent', false) },
  portugal: { iso2: 'PT', flagSpec: spec('PT', 'bicolor_v', ['#006600', '#ff0000'], 'coat') },
  netherlands: { iso2: 'NL', flagSpec: spec('NL', 'tricolor_h', ['#ae1c28', '#ffffff', '#21468b']) },
  holland: { iso2: 'NL', flagSpec: spec('NL', 'historical', ['#eb8634', '#ffffff', '#3d7ac9'], 'lion', false) },
  flanders: { iso2: 'BE', flagSpec: spec('BE', 'historical', ['#f2c84b', '#2b2b2b'], 'lion', false) },
  burgundy: { iso2: 'FR', flagSpec: spec('FR', 'historical', ['#8c2d42', '#f2c84b'], 'cross', false) },
  germany: { iso2: 'DE', flagSpec: spec('DE', 'tricolor_h', ['#000000', '#dd0000', '#ffce00']) },
  prussia: { iso2: 'DE', flagSpec: spec('DE', 'historical', ['#2b2b2b', '#ffffff'], 'eagle', false) },
  bavaria: { iso2: 'DE', flagSpec: spec('DE', 'historical', ['#5299d9', '#ffffff'], 'eagle', false) },
  brandenburg: { iso2: 'DE', flagSpec: spec('DE', 'historical', ['#ffffff', '#d14949'], 'eagle', false) },
  saxony: { iso2: 'DE', flagSpec: spec('DE', 'historical', ['#2d2d2d', '#f2c84b'], 'crown', false) },
  hanseatic_league: { iso2: 'DE', flagSpec: spec('DE', 'historical', ['#ffffff', '#d94848'], 'ship', false) },
  switzerland: { iso2: 'CH', flagSpec: spec('CH', 'solid_emblem', ['#d52b1e', '#ffffff'], 'plus') },
  austria: { iso2: 'AT', flagSpec: spec('AT', 'tricolor_h', ['#ed2939', '#ffffff', '#ed2939']) },
  austria_hungary: { iso2: 'AT', flagSpec: spec('AT', 'bicolor_h', ['#d94848', '#ffffff', '#4fa866'], 'eagle') },
  bohemia: { iso2: 'CZ', flagSpec: spec('CZ', 'historical', ['#d14b4b', '#ffffff'], 'lion', false) },
  italy: { iso2: 'IT', flagSpec: spec('IT', 'tricolor_v', ['#009246', '#ffffff', '#ce2b37']) },
  venice: { iso2: 'IT', flagSpec: spec('IT', 'historical', ['#c94444', '#f2c84b'], 'lion', false) },
  genoa: { iso2: 'IT', flagSpec: spec('IT', 'historical', ['#ffffff', '#d94848'], 'cross', false) },
  milan: { iso2: 'IT', flagSpec: spec('IT', 'historical', ['#ffffff', '#5299d9'], 'dragon', false) },
  florence: { iso2: 'IT', flagSpec: spec('IT', 'historical', ['#ffffff', '#d94545'], 'fleur', false) },
  papal_states: { iso2: 'VA', flagSpec: spec('VA', 'bicolor_v', ['#ffe000', '#ffffff'], 'keys', false) },
  naples: { iso2: 'IT', flagSpec: spec('IT', 'historical', ['#4674c9', '#f2c84b'], 'fleur', false) },
  denmark: { iso2: 'DK', flagSpec: spec('DK', 'nordic_cross', ['#c60c30', '#ffffff']) },
  sweden: { iso2: 'SE', flagSpec: spec('SE', 'nordic_cross', ['#006aa7', '#fecc00']) },
  norway: { iso2: 'NO', flagSpec: spec('NO', 'nordic_cross', ['#ba0c2f', '#ffffff', '#00205b']) },
  poland: { iso2: 'PL', flagSpec: spec('PL', 'bicolor_h', ['#ffffff', '#dc143c']) },
  teutonic_order: { iso2: 'PL', flagSpec: spec('PL', 'historical', ['#ffffff', '#2b2b2b'], 'cross', false) },
  lithuania: { iso2: 'LT', flagSpec: spec('LT', 'tricolor_h', ['#fdb913', '#006a44', '#c1272d']) },
  novgorod: { iso2: 'RU', flagSpec: spec('RU', 'historical', ['#ffffff', '#4a8cd4'], 'bear', false) },
  muscovy: { iso2: 'RU', flagSpec: spec('RU', 'historical', ['#c94848', '#f2c84b'], 'horse', false) },
  russia: { iso2: 'RU', flagSpec: spec('RU', 'tricolor_h', ['#ffffff', '#0039a6', '#d52b1e']) },
  ukraine: { iso2: 'UA', flagSpec: spec('UA', 'bicolor_h', ['#005bbb', '#ffd500']) },
  golden_horde: { iso2: 'KZ', flagSpec: spec('KZ', 'historical', ['#d4a33b', '#2b2b2b'], 'crescent', false) },
  hungary: { iso2: 'HU', flagSpec: spec('HU', 'tricolor_h', ['#ce2939', '#ffffff', '#477050']) },
  serbia: { iso2: 'RS', flagSpec: spec('RS', 'tricolor_h', ['#c6363c', '#0c4076', '#ffffff'], 'eagle') },
  bulgaria: { iso2: 'BG', flagSpec: spec('BG', 'tricolor_h', ['#ffffff', '#00966e', '#d62612']) },
  byzantium: { iso2: 'GR', flagSpec: spec('GR', 'historical', ['#8c2d6b', '#f2c84b'], 'eagle', false) },

  // Middle East & Asia
  ottomans: { iso2: 'TR', flagSpec: spec('TR', 'solid_emblem', ['#e30a17', '#ffffff'], 'crescent', false) },
  turkey: { iso2: 'TR', flagSpec: spec('TR', 'solid_emblem', ['#e30a17', '#ffffff'], 'crescent') },
  israel: { iso2: 'IL', flagSpec: spec('IL', 'triband_center', ['#0038b8', '#ffffff', '#0038b8'], 'star_david') },
  persia: { iso2: 'IR', flagSpec: spec('IR', 'historical', ['#3d9973', '#f2c84b'], 'sun', false) },
  timurids: { iso2: 'UZ', flagSpec: spec('UZ', 'historical', ['#2b2b2b', '#c94c4c'], 'star', false) },
  iran: { iso2: 'IR', flagSpec: spec('IR', 'tricolor_h', ['#239f40', '#ffffff', '#da0000'], 'emblem') },
  saudi_arabia: { iso2: 'SA', flagSpec: spec('SA', 'solid_emblem', ['#006c35', '#ffffff'], 'sword') },
  delhi: { iso2: 'IN', flagSpec: spec('IN', 'historical', ['#4fa866', '#f2c84b'], 'crescent', false) },
  mughals: { iso2: 'IN', flagSpec: spec('IN', 'historical', ['#3b8c5c', '#f2c84b'], 'sun', false) },
  maratha: { iso2: 'IN', flagSpec: spec('IN', 'historical', ['#eb7e2f', '#f2c84b'], 'sun', false) },
  vijayanagara: { iso2: 'IN', flagSpec: spec('IN', 'historical', ['#e6a83b', '#c94848'], 'sun', false) },
  bengal: { iso2: 'BD', flagSpec: spec('BD', 'historical', ['#3d9e85', '#ffffff'], 'crescent', false) },
  india: { iso2: 'IN', flagSpec: spec('IN', 'tricolor_h', ['#ff9933', '#ffffff', '#138808'], 'chakra') },
  pakistan: { iso2: 'PK', flagSpec: spec('PK', 'bicolor_v', ['#ffffff', '#01411c'], 'crescent') },
  yuan: { iso2: 'CN', flagSpec: spec('CN', 'historical', ['#c93b3b', '#f2c84b'], 'dragon', false) },
  ming: { iso2: 'CN', flagSpec: spec('CN', 'historical', ['#d9633b', '#f2c84b'], 'dragon', false) },
  qing: { iso2: 'CN', flagSpec: spec('CN', 'historical', ['#f2c84b', '#3b6cb7'], 'dragon', false) },
  china: { iso2: 'CN', flagSpec: spec('CN', 'solid_emblem', ['#de2910', '#ffde00'], 'stars_cn') },
  taiwan: { iso2: 'TW', flagSpec: spec('TW', 'canton_stripes', ['#fe0000', '#000095', '#ffffff'], 'sun_tw') },
  korea: { iso2: 'KR', flagSpec: spec('KR', 'historical', ['#467cc9', '#ffffff'], 'sun', false) },
  north_korea: { iso2: 'KP', flagSpec: spec('KP', 'triband_center', ['#024fa2', '#ed1c27', '#024fa2'], 'star_kp') },
  south_korea: { iso2: 'KR', flagSpec: spec('KR', 'solid_emblem', ['#ffffff', '#cd2e3a', '#0047a0'], 'taegeuk') },
  japan: { iso2: 'JP', flagSpec: spec('JP', 'solid_emblem', ['#ffffff', '#bc002d'], 'disc') },
  khmer: { iso2: 'KH', flagSpec: spec('KH', 'historical', ['#4ea373', '#f2c84b'], 'castle', false) },
  siam: { iso2: 'TH', flagSpec: spec('TH', 'triband_center', ['#a51931', '#2d2a4a', '#a51931'], 'stripe') },
  vietnam: { iso2: 'VN', flagSpec: spec('VN', 'solid_emblem', ['#da251d', '#ffff00'], 'star') },
  majapahit: { iso2: 'ID', flagSpec: spec('ID', 'historical', ['#d94b4b', '#ffffff'], 'sun', false) },
  indonesia: { iso2: 'ID', flagSpec: spec('ID', 'bicolor_h', ['#ce1126', '#ffffff']) },
  philippines: { iso2: 'PH', flagSpec: spec('PH', 'chevron', ['#0038a8', '#ce1126', '#ffffff'], 'sun') },

  // Africa
  mamluks: { iso2: 'EG', flagSpec: spec('EG', 'historical', ['#e0b543', '#ffffff'], 'crescent', false) },
  egypt: { iso2: 'EG', flagSpec: spec('EG', 'tricolor_h', ['#ce1126', '#ffffff', '#000000'], 'eagle') },
  morocco: { iso2: 'MA', flagSpec: spec('MA', 'solid_emblem', ['#c1272d', '#006233'], 'star') },
  tunis: { iso2: 'TN', flagSpec: spec('TN', 'solid_emblem', ['#e70013', '#ffffff'], 'crescent') },
  mali: { iso2: 'ML', flagSpec: spec('ML', 'tricolor_v', ['#14b53a', '#fcd116', '#ce1126']) },
  songhai: { iso2: 'ML', flagSpec: spec('ML', 'historical', ['#3f9c9c', '#f2c84b'], 'crescent', false) },
  nigeria: { iso2: 'NG', flagSpec: spec('NG', 'tricolor_v', ['#008751', '#ffffff', '#008751']) },
  ethiopia: { iso2: 'ET', flagSpec: spec('ET', 'tricolor_h', ['#078930', '#fcdd09', '#da121a'], 'star') },
  kilwa: { iso2: 'TZ', flagSpec: spec('TZ', 'historical', ['#3d8ca3', '#f2c84b'], 'ship', false) },
  kenya: { iso2: 'KE', flagSpec: spec('KE', 'tricolor_h', ['#000000', '#bb0000', '#006600'], 'shield') },
  kongo: { iso2: 'CD', flagSpec: spec('CD', 'historical', ['#b86d38', '#f2c84b'], 'cross', false) },
  zimbabwe: { iso2: 'ZW', flagSpec: spec('ZW', 'chevron', ['#006400', '#ffd200', '#d40000'], 'star') },
  south_africa: { iso2: 'ZA', flagSpec: spec('ZA', 'y_pall', ['#007749', '#e03c31', '#001489', '#ffb81c']) },

  // Americas & Oceania
  aztec: { iso2: 'MX', flagSpec: spec('MX', 'historical', ['#489c5c', '#f2c84b'], 'eagle', false) },
  maya: { iso2: 'GT', flagSpec: spec('GT', 'historical', ['#3d9c8e', '#f2c84b'], 'sun', false) },
  iroquois: { iso2: 'US', flagSpec: spec('US', 'historical', ['#528ab0', '#ffffff'], 'star', false) },
  cahokia: { iso2: 'US', flagSpec: spec('US', 'historical', ['#7e5ea8', '#f2c84b'], 'sun', false) },
  cuba: { iso2: 'CU', flagSpec: spec('CU', 'chevron', ['#002a8f', '#ffffff', '#cf142b'], 'star') },
  inca: { iso2: 'PE', flagSpec: spec('PE', 'historical', ['#f0c442', '#d94848'], 'sun', false) },
  brazil: { iso2: 'BR', flagSpec: spec('BR', 'solid_emblem', ['#009c3b', '#ffdf00', '#002776'], 'diamond') },
  argentina: { iso2: 'AR', flagSpec: spec('AR', 'tricolor_h', ['#74acdf', '#ffffff', '#74acdf'], 'sun') },
  colombia: { iso2: 'CO', flagSpec: spec('CO', 'tricolor_h', ['#fcd116', '#003893', '#ce1126']) },
  peru: { iso2: 'PE', flagSpec: spec('PE', 'tricolor_v', ['#d91023', '#ffffff', '#d91023']) },
  chile: { iso2: 'CL', flagSpec: spec('CL', 'bicolor_h', ['#ffffff', '#d52b1e', '#0039a6'], 'canton_star') },
  australia: { iso2: 'AU', flagSpec: spec('AU', 'union_jack', ['#00008b', '#ffffff', '#ff0000'], 'stars_au') },
  new_zealand: { iso2: 'NZ', flagSpec: spec('NZ', 'union_jack', ['#00247d', '#ffffff', '#cc142b'], 'stars_nz') },
};

// ============================================================================
// ~106 Additional Sovereign 2026 Nations (making ~167 Independent Nations!)
// ============================================================================
interface ModernNationSeed {
  id: string;
  name: string;
  adj: string;
  tag: string;
  isoNum: string;
  iso2: string;
  color: string;
  cap: string;
  culture: string;
  religion: string;
  gov: GovernmentType;
  party: string;
  elec?: number;
  ruler: string;
  title: string;
  age: number;
  portraitKey?: string;
  flagSpec: FlagSpec;
  sea?: string;
}

const MODERN_NATION_SEEDS: ModernNationSeed[] = [
  // ---- EUROPE (21 additional -> ~40 total European nations) ----
  { id: 'finland', name: 'Finland', adj: 'Finnish', tag: 'FIN', isoNum: '246', iso2: 'FI', color: '#e6edf5', cap: 'abo', culture: 'swedish', religion: 'protestant', gov: 'parliamentary_republic', party: 'National Coalition', elec: 2027, ruler: 'Alexander Stubb', title: 'President', age: 57, portraitKey: 'stubb', flagSpec: spec('FI', 'nordic_cross', ['#ffffff', '#003580']), sea: 'sea_baltic_n' },
  { id: 'iceland', name: 'Iceland', adj: 'Icelandic', tag: 'ISL', isoNum: '352', iso2: 'IS', color: '#8ab8e6', cap: 'iceland', culture: 'norwegian', religion: 'protestant', gov: 'parliamentary_republic', party: 'Independence Coalition', elec: 2028, ruler: 'Halla Tómasdóttir', title: 'President', age: 57, portraitKey: 'tomasdottir', flagSpec: spec('IS', 'nordic_cross', ['#02529c', '#ffffff', '#dc1e35']), sea: 'sea_iceland_s' },
  { id: 'belgium', name: 'Belgium', adj: 'Belgian', tag: 'BEL', isoNum: '056', iso2: 'BE', color: '#e8c458', cap: 'antwerp', culture: 'flemish', religion: 'catholic', gov: 'constitutional_monarchy', party: 'N-VA Coalition', elec: 2029, ruler: 'Bart De Wever', title: 'Prime Minister', age: 55, flagSpec: spec('BE', 'tricolor_v', ['#000000', '#fae042', '#ed2939']), sea: 'sea_north_s' },
  { id: 'luxembourg', name: 'Luxembourg', adj: 'Luxembourgish', tag: 'LUX', isoNum: '442', iso2: 'LU', color: '#80c8e8', cap: 'luxembourg', culture: 'rhenish', religion: 'catholic', gov: 'constitutional_monarchy', party: 'CSV-DP Coalition', elec: 2028, ruler: 'Luc Frieden', title: 'Prime Minister', age: 62, flagSpec: spec('LU', 'tricolor_h', ['#ed2939', '#ffffff', '#00a1de']) },
  { id: 'czechia', name: 'Czechia', adj: 'Czech', tag: 'CZE', isoNum: '203', iso2: 'CZ', color: '#d48c6a', cap: 'prague', culture: 'czech', religion: 'catholic', gov: 'parliamentary_republic', party: 'SPOLU', elec: 2029, ruler: 'Petr Pavel', title: 'President', age: 64, flagSpec: spec('CZ', 'chevron', ['#ffffff', '#d7141a', '#11457e']) },
  { id: 'slovakia', name: 'Slovakia', adj: 'Slovak', tag: 'SVK', isoNum: '703', iso2: 'SK', color: '#7ea2d9', cap: 'pressburg', culture: 'hungarian', religion: 'catholic', gov: 'parliamentary_republic', party: 'Smer-SD', elec: 2027, ruler: 'Robert Fico', title: 'Prime Minister', age: 61, flagSpec: spec('SK', 'tricolor_h', ['#ffffff', '#0b4ea2', '#ee1c25'], 'coat') },
  { id: 'belarus', name: 'Belarus', adj: 'Belarusian', tag: 'BLR', isoNum: '112', iso2: 'BY', color: '#9ec478', cap: 'minsk', culture: 'russian', religion: 'orthodox', gov: 'one_party_state', party: 'Belaya Rus', ruler: 'Alexander Lukashenko', title: 'President', age: 71, flagSpec: spec('BY', 'bicolor_h', ['#d22730', '#007a3d']) },
  { id: 'latvia', name: 'Latvia', adj: 'Latvian', tag: 'LVA', isoNum: '428', iso2: 'LV', color: '#a84e64', cap: 'riga', culture: 'lithuanian', religion: 'protestant', gov: 'parliamentary_republic', party: 'New Unity', elec: 2026, ruler: 'Edgars Rinkēvičs', title: 'President', age: 52, flagSpec: spec('LV', 'triband_center', ['#9e3039', '#ffffff', '#9e3039']), sea: 'sea_baltic_s' },
  { id: 'estonia', name: 'Estonia', adj: 'Estonian', tag: 'EST', isoNum: '233', iso2: 'EE', color: '#5c94d9', cap: 'reval', culture: 'swedish', religion: 'protestant', gov: 'parliamentary_republic', party: 'Reform Party', elec: 2027, ruler: 'Alar Karis', title: 'President', age: 67, flagSpec: spec('EE', 'tricolor_h', ['#0072ce', '#000000', '#ffffff']), sea: 'sea_baltic_n' },
  { id: 'romania', name: 'Romania', adj: 'Romanian', tag: 'ROU', isoNum: '642', iso2: 'RO', color: '#e6c24c', cap: 'targoviste', culture: 'romanian', religion: 'orthodox', gov: 'parliamentary_republic', party: 'National Coalition', elec: 2028, ruler: 'Ilie Bolojan', title: 'President', age: 56, flagSpec: spec('RO', 'tricolor_v', ['#002b7f', '#fcd116', '#ce1126']), sea: 'sea_black_w' },
  { id: 'moldova', name: 'Moldova', adj: 'Moldovan', tag: 'MDA', isoNum: '498', iso2: 'MD', color: '#b584c9', cap: 'chisinau', culture: 'romanian', religion: 'orthodox', gov: 'parliamentary_republic', party: 'PAS', elec: 2028, ruler: 'Maia Sandu', title: 'President', age: 53, flagSpec: spec('MD', 'tricolor_v', ['#003da5', '#ffd200', '#cc092f'], 'eagle') },
  { id: 'greece', name: 'Greece', adj: 'Greek', tag: 'GRC', isoNum: '300', iso2: 'GR', color: '#6ba8e6', cap: 'athens', culture: 'greek', religion: 'orthodox', gov: 'parliamentary_republic', party: 'New Democracy', elec: 2027, ruler: 'Kyriakos Mitsotakis', title: 'Prime Minister', age: 57, flagSpec: spec('GR', 'canton_stripes', ['#0d5eaf', '#ffffff', '#0d5eaf'], 'cross'), sea: 'sea_aegean' },
  { id: 'croatia', name: 'Croatia', adj: 'Croatian', tag: 'HRV', isoNum: '191', iso2: 'HR', color: '#d97268', cap: 'zagreb', culture: 'serbian', religion: 'catholic', gov: 'parliamentary_republic', party: 'HDZ', elec: 2028, ruler: 'Andrej Plenković', title: 'Prime Minister', age: 55, flagSpec: spec('HR', 'tricolor_h', ['#ff0000', '#ffffff', '#171796'], 'coat'), sea: 'sea_adriatic' },
  { id: 'slovenia', name: 'Slovenia', adj: 'Slovenian', tag: 'SVN', isoNum: '705', iso2: 'SI', color: '#6ec49e', cap: 'ljubljana', culture: 'austrian', religion: 'catholic', gov: 'parliamentary_republic', party: 'Freedom Movement', elec: 2026, ruler: 'Robert Golob', title: 'Prime Minister', age: 59, flagSpec: spec('SI', 'tricolor_h', ['#ffffff', '#005da4', '#ed1c24'], 'coat') },
  { id: 'bosnia', name: 'Bosnia & Herzegovina', adj: 'Bosnian', tag: 'BIH', isoNum: '070', iso2: 'BA', color: '#6c8cd9', cap: 'sarajevo', culture: 'serbian', religion: 'sunni', gov: 'parliamentary_republic', party: 'State Presidency', elec: 2026, ruler: 'Željka Cvijanović', title: 'Chairwoman', age: 58, flagSpec: spec('BA', 'diagonal', ['#002395', '#fecb00', '#ffffff'], 'stars') },
  { id: 'albania', name: 'Albania', adj: 'Albanian', tag: 'ALB', isoNum: '008', iso2: 'AL', color: '#c44b52', cap: 'tirana', culture: 'serbian', religion: 'sunni', gov: 'parliamentary_republic', party: 'Socialist Party', elec: 2029, ruler: 'Edi Rama', title: 'Prime Minister', age: 61, flagSpec: spec('AL', 'solid_emblem', ['#e41e20', '#000000'], 'eagle'), sea: 'sea_adriatic' },
  { id: 'north_macedonia', name: 'North Macedonia', adj: 'Macedonian', tag: 'MKD', isoNum: '807', iso2: 'MK', color: '#e6a84c', cap: 'skopje', culture: 'bulgarian', religion: 'orthodox', gov: 'parliamentary_republic', party: 'VMRO-DPMNE', elec: 2028, ruler: 'Hristijan Mickoski', title: 'Prime Minister', age: 48, flagSpec: spec('MK', 'solid_emblem', ['#d20000', '#ffe600'], 'sun') },
  { id: 'montenegro', name: 'Montenegro', adj: 'Montenegrin', tag: 'MNE', isoNum: '499', iso2: 'ME', color: '#c95c4c', cap: 'montenegro', culture: 'serbian', religion: 'orthodox', gov: 'parliamentary_republic', party: 'Europe Now', elec: 2027, ruler: 'Milojko Spajić', title: 'Prime Minister', age: 38, flagSpec: spec('ME', 'solid_emblem', ['#c40308', '#d4af37'], 'eagle') },
  { id: 'kosovo', name: 'Kosovo', adj: 'Kosovar', tag: 'KOS', isoNum: 'XKX', iso2: 'XK', color: '#5c82c9', cap: 'kosovo', culture: 'serbian', religion: 'sunni', gov: 'parliamentary_republic', party: 'Vetëvendosje', elec: 2029, ruler: 'Albin Kurti', title: 'Prime Minister', age: 50, flagSpec: spec('XK', 'solid_emblem', ['#244aa5', '#d0a650'], 'stars') },
  { id: 'cyprus', name: 'Cyprus', adj: 'Cypriot', tag: 'CYP', isoNum: '196', iso2: 'CY', color: '#e8b672', cap: 'cyprus', culture: 'greek', religion: 'orthodox', gov: 'presidential_republic', party: 'Democratic Center', elec: 2028, ruler: 'Nikos Christodoulides', title: 'President', age: 52, flagSpec: spec('CY', 'solid_emblem', ['#ffffff', '#d57800'], 'island'), sea: 'sea_levant' },

  // ---- MIDDLE EAST & CENTRAL ASIA (18 additional -> 23 total) ----
  { id: 'iraq', name: 'Iraq', adj: 'Iraqi', tag: 'IRQ', isoNum: '368', iso2: 'IQ', color: '#d99e63', cap: 'baghdad', culture: 'levantine_arabic', religion: 'shia', gov: 'parliamentary_republic', party: 'Coordination Framework', elec: 2029, ruler: 'Mohammed Shia al-Sudani', title: 'Prime Minister', age: 55, flagSpec: spec('IQ', 'tricolor_h', ['#ce1126', '#ffffff', '#000000'], 'stars'), sea: 'sea_persian_gulf' },
  { id: 'syria', name: 'Syria', adj: 'Syrian', tag: 'SYR', isoNum: '760', iso2: 'SY', color: '#c4a86e', cap: 'damascus', culture: 'levantine_arabic', religion: 'sunni', gov: 'presidential_republic', party: 'Transitional Government', elec: 2028, ruler: 'Ahmed al-Sharaa', title: 'President', age: 43, flagSpec: spec('SY', 'tricolor_h', ['#007a3d', '#ffffff', '#000000'], 'stars'), sea: 'sea_levant' },
  { id: 'lebanon', name: 'Lebanon', adj: 'Lebanese', tag: 'LBN', isoNum: '422', iso2: 'LB', color: '#d96c82', cap: 'beirut', culture: 'levantine_arabic', religion: 'sunni', gov: 'parliamentary_republic', party: 'National Unity', elec: 2026, ruler: 'Joseph Aoun', title: 'President', age: 62, flagSpec: spec('LB', 'triband_center', ['#ee161f', '#ffffff', '#ee161f'], 'cedar'), sea: 'sea_levant' },
  { id: 'jordan', name: 'Jordan', adj: 'Jordanian', tag: 'JOR', isoNum: '400', iso2: 'JO', color: '#c9885c', cap: 'amman', culture: 'levantine_arabic', religion: 'sunni', gov: 'constitutional_monarchy', party: 'Hashemite Crown', ruler: 'Abdullah II', title: 'King', age: 63, flagSpec: spec('JO', 'chevron', ['#000000', '#ffffff', '#007a3d', '#ce1126'], 'star') },
  { id: 'yemen', name: 'Yemen', adj: 'Yemeni', tag: 'YEM', isoNum: '887', iso2: 'YE', color: '#c96c59', cap: 'aden', culture: 'levantine_arabic', religion: 'sunni', gov: 'presidential_republic', party: 'Leadership Council', ruler: 'Rashad al-Alimi', title: 'Chairman', age: 71, flagSpec: spec('YE', 'tricolor_h', ['#ce1126', '#ffffff', '#000000']), sea: 'sea_gulf_aden' },
  { id: 'oman', name: 'Oman', adj: 'Omani', tag: 'OMN', isoNum: '512', iso2: 'OM', color: '#d97a6c', cap: 'muscat', culture: 'levantine_arabic', religion: 'sunni', gov: 'absolute_monarchy', party: 'Al Said Dynasty', ruler: 'Haitham bin Tariq', title: 'Sultan', age: 71, flagSpec: spec('OM', 'tricolor_h', ['#ffffff', '#db161b', '#008000']), sea: 'sea_arabian_w' },
  { id: 'uae', name: 'United Arab Emirates', adj: 'Emirati', tag: 'ARE', isoNum: '784', iso2: 'AE', color: '#e6b85c', cap: 'dubai', culture: 'levantine_arabic', religion: 'sunni', gov: 'absolute_monarchy', party: 'Federal Supreme Council', ruler: 'Mohamed bin Zayed', title: 'President', age: 64, flagSpec: spec('AE', 'tricolor_h', ['#00732f', '#ffffff', '#000000', '#ff0000']), sea: 'sea_persian_gulf' },
  { id: 'qatar', name: 'Qatar', adj: 'Qatari', tag: 'QAT', isoNum: '634', iso2: 'QA', color: '#9c3b5c', cap: 'qatar', culture: 'levantine_arabic', religion: 'sunni', gov: 'absolute_monarchy', party: 'House of Thani', ruler: 'Tamim bin Hamad', title: 'Emir', age: 45, flagSpec: spec('QA', 'bicolor_v', ['#ffffff', '#8d1b3d']), sea: 'sea_persian_gulf' },
  { id: 'kuwait', name: 'Kuwait', adj: 'Kuwaiti', tag: 'KWT', isoNum: '414', iso2: 'KW', color: '#68b8a8', cap: 'kuwait', culture: 'levantine_arabic', religion: 'sunni', gov: 'constitutional_monarchy', party: 'Al Sabah', ruler: 'Mishal Al-Ahmad', title: 'Emir', age: 85, flagSpec: spec('KW', 'tricolor_h', ['#007a3d', '#ffffff', '#ce1126', '#000000']), sea: 'sea_persian_gulf' },
  { id: 'georgia', name: 'Georgia', adj: 'Georgian', tag: 'GEO', isoNum: '268', iso2: 'GE', color: '#e0829c', cap: 'tbilisi', culture: 'georgian', religion: 'orthodox', gov: 'parliamentary_republic', party: 'Georgian Dream', elec: 2028, ruler: 'Irakli Kobakhidze', title: 'Prime Minister', age: 47, flagSpec: spec('GE', 'solid_emblem', ['#ffffff', '#ff0000'], 'cross_ge'), sea: 'sea_black_e' },
  { id: 'armenia', name: 'Armenia', adj: 'Armenian', tag: 'ARM', isoNum: '051', iso2: 'AM', color: '#e09452', cap: 'yerevan', culture: 'armenian', religion: 'orthodox', gov: 'parliamentary_republic', party: 'Civil Contract', elec: 2026, ruler: 'Nikol Pashinyan', title: 'Prime Minister', age: 50, flagSpec: spec('AM', 'tricolor_h', ['#d90012', '#0033a0', '#f2a800']) },
  { id: 'azerbaijan', name: 'Azerbaijan', adj: 'Azerbaijani', tag: 'AZE', isoNum: '031', iso2: 'AZ', color: '#4cb8b8', cap: 'baku', culture: 'turkish', religion: 'shia', gov: 'presidential_republic', party: 'New Azerbaijan', ruler: 'Ilham Aliyev', title: 'President', age: 64, flagSpec: spec('AZ', 'tricolor_h', ['#00b5e2', '#ef3340', '#509e2f'], 'crescent') },
  { id: 'kazakhstan', name: 'Kazakhstan', adj: 'Kazakh', tag: 'KAZ', isoNum: '398', iso2: 'KZ', color: '#d4a84e', cap: 'astana', culture: 'tatar', religion: 'sunni', gov: 'presidential_republic', party: 'Amanat', elec: 2029, ruler: 'Kassym-Jomart Tokayev', title: 'President', age: 72, flagSpec: spec('KZ', 'solid_emblem', ['#00afca', '#fec50c'], 'sun') },
  { id: 'uzbekistan', name: 'Uzbekistan', adj: 'Uzbek', tag: 'UZB', isoNum: '860', iso2: 'UZ', color: '#78c49e', cap: 'samarkand', culture: 'tatar', religion: 'sunni', gov: 'presidential_republic', party: 'UzLiDeP', elec: 2030, ruler: 'Shavkat Mirziyoyev', title: 'President', age: 68, flagSpec: spec('UZ', 'tricolor_h', ['#0099b5', '#ffffff', '#1eb53a'], 'crescent') },
  { id: 'turkmenistan', name: 'Turkmenistan', adj: 'Turkmen', tag: 'TKM', isoNum: '795', iso2: 'TM', color: '#9cc468', cap: 'khiva', culture: 'tatar', religion: 'sunni', gov: 'one_party_state', party: 'Democratic Party', ruler: 'Serdar Berdimuhamedow', title: 'President', age: 44, flagSpec: spec('TM', 'solid_emblem', ['#00843d', '#d22630'], 'crescent') },
  { id: 'kyrgyzstan', name: 'Kyrgyzstan', adj: 'Kyrgyz', tag: 'KGZ', isoNum: '417', iso2: 'KG', color: '#d97268', cap: 'bishkek', culture: 'tatar', religion: 'sunni', gov: 'presidential_republic', party: 'Mekenchil', elec: 2027, ruler: 'Sadyr Japarov', title: 'President', age: 57, flagSpec: spec('KG', 'solid_emblem', ['#e8112d', '#ffef00'], 'sun') },
  { id: 'tajikistan', name: 'Tajikistan', adj: 'Tajik', tag: 'TJK', isoNum: '762', iso2: 'TJ', color: '#c9a65c', cap: 'dushanbe', culture: 'persian', religion: 'sunni', gov: 'presidential_republic', party: 'People’s Democratic', ruler: 'Emomali Rahmon', title: 'President', age: 73, flagSpec: spec('TJ', 'tricolor_h', ['#cc0000', '#ffffff', '#006600'], 'crown') },
  { id: 'afghanistan', name: 'Afghanistan', adj: 'Afghan', tag: 'AFG', isoNum: '004', iso2: 'AF', color: '#b59468', cap: 'kabul', culture: 'persian', religion: 'sunni', gov: 'theocratic_republic', party: 'Islamic Emirate', ruler: 'Hibatullah Akhundzada', title: 'Supreme Leader', age: 64, flagSpec: spec('AF', 'tricolor_v', ['#000000', '#bf0000', '#009900'], 'emblem') },

  // ---- ASIA & OCEANIA (15 additional -> 26 total) ----
  { id: 'mongolia', name: 'Mongolia', adj: 'Mongolian', tag: 'MNG2', isoNum: '496', iso2: 'MN', color: '#6b9ed9', cap: 'karakoram', culture: 'mongol', religion: 'buddhist', gov: 'parliamentary_republic', party: 'Mongolian People’s Party', elec: 2027, ruler: 'Ukhnaagiin Khürelsükh', title: 'President', age: 57, flagSpec: spec('MN', 'tricolor_v', ['#da2032', '#0066b3', '#da2032'], 'soyombo') },
  { id: 'bangladesh', name: 'Bangladesh', adj: 'Bangladeshi', tag: 'BGD', isoNum: '050', iso2: 'BD', color: '#3ea882', cap: 'dhaka', culture: 'bengali', religion: 'sunni', gov: 'parliamentary_republic', party: 'National Parliament', elec: 2026, ruler: 'Muhammad Yunus', title: 'Chief Adviser', age: 85, flagSpec: spec('BD', 'solid_emblem', ['#006a4e', '#f42a41'], 'disc'), sea: 'sea_bengal' },
  { id: 'sri_lanka', name: 'Sri Lanka', adj: 'Sri Lankan', tag: 'LKA', isoNum: '144', iso2: 'LK', color: '#d9984c', cap: 'ceylon', culture: 'tamil', religion: 'buddhist', gov: 'presidential_republic', party: 'NPP', elec: 2029, ruler: 'Anura Kumara Dissanayake', title: 'President', age: 57, flagSpec: spec('LK', 'solid_emblem', ['#8d153a', '#ffbe29'], 'lion'), sea: 'sea_laccadive' },
  { id: 'nepal', name: 'Nepal', adj: 'Nepali', tag: 'NPL', isoNum: '524', iso2: 'NP', color: '#c95c78', cap: 'kathmandu', culture: 'hindustani', religion: 'hindu', gov: 'parliamentary_republic', party: 'UML Coalition', elec: 2027, ruler: 'KP Sharma Oli', title: 'Prime Minister', age: 73, flagSpec: spec('NP', 'solid_emblem', ['#dc143c', '#003893', '#ffffff'], 'sun') },
  { id: 'bhutan', name: 'Bhutan', adj: 'Bhutanese', tag: 'BTN', isoNum: '064', iso2: 'BT', color: '#f0b848', cap: 'bhutan', culture: 'tibetan', religion: 'buddhist', gov: 'constitutional_monarchy', party: 'PDP', elec: 2029, ruler: 'Jigme Khesar Namgyel', title: 'King', age: 45, flagSpec: spec('BT', 'diagonal', ['#ffd520', '#ff4e12', '#ffffff'], 'dragon') },
  { id: 'myanmar', name: 'Myanmar', adj: 'Burmese', tag: 'MMR', isoNum: '104', iso2: 'MM', color: '#c9a452', cap: 'rangoon', culture: 'khmer', religion: 'buddhist', gov: 'one_party_state', party: 'State Council', ruler: 'Min Aung Hlaing', title: 'Chairman', age: 69, flagSpec: spec('MM', 'tricolor_h', ['#fecb00', '#34b233', '#ea2839'], 'star'), sea: 'sea_andaman' },
  { id: 'thailand', name: 'Thailand', adj: 'Thai', tag: 'THA', isoNum: '764', iso2: 'TH', color: '#a46ec9', cap: 'bangkok', culture: 'khmer', religion: 'buddhist', gov: 'constitutional_monarchy', party: 'Pheu Thai', elec: 2027, ruler: 'Paetongtarn Shinawatra', title: 'Prime Minister', age: 39, flagSpec: spec('TH', 'triband_center', ['#a51931', '#2d2a4a', '#a51931']), sea: 'sea_andaman' },
  { id: 'laos', name: 'Laos', adj: 'Lao', tag: 'LAO', isoNum: '418', iso2: 'LA', color: '#7eb878', cap: 'luang_prabang', culture: 'khmer', religion: 'buddhist', gov: 'one_party_state', party: 'LPRP', ruler: 'Thongloun Sisoulith', title: 'President', age: 80, flagSpec: spec('LA', 'triband_center', ['#ce1126', '#002868', '#ce1126'], 'disc') },
  { id: 'cambodia', name: 'Cambodia', adj: 'Cambodian', tag: 'KHM2', isoNum: '116', iso2: 'KH', color: '#d97a94', cap: 'angkor', culture: 'khmer', religion: 'buddhist', gov: 'constitutional_monarchy', party: 'CPP', elec: 2028, ruler: 'Hun Manet', title: 'Prime Minister', age: 48, flagSpec: spec('KH', 'triband_center', ['#032ea1', '#e00025', '#032ea1'], 'castle') },
  { id: 'malaysia', name: 'Malaysia', adj: 'Malaysian', tag: 'MYS', isoNum: '458', iso2: 'MY', color: '#6b8ce0', cap: 'kuala_lumpur', culture: 'malay', religion: 'sunni', gov: 'constitutional_monarchy', party: 'Pakatan Harapan', elec: 2027, ruler: 'Anwar Ibrahim', title: 'Prime Minister', age: 78, flagSpec: spec('MY', 'canton_stripes', ['#cc0001', '#ffffff', '#010066'], 'crescent'), sea: 'sea_malacca_strait' },
  { id: 'brunei', name: 'Brunei', adj: 'Bruneian', tag: 'BRN', isoNum: '096', iso2: 'BN', color: '#f0cf4c', cap: 'bandar_seri', culture: 'malay', religion: 'sunni', gov: 'absolute_monarchy', party: 'House of Bolkiah', ruler: 'Hassanal Bolkiah', title: 'Sultan', age: 79, flagSpec: spec('BN', 'diagonal', ['#f7e017', '#ffffff', '#000000'], 'crescent'), sea: 'sea_south_china' },
  { id: 'timor_leste', name: 'Timor-Leste', adj: 'Timorese', tag: 'TLS', isoNum: '626', iso2: 'TL', color: '#e07a52', cap: 'dili', culture: 'malay', religion: 'catholic', gov: 'parliamentary_republic', party: 'CNRT', elec: 2028, ruler: 'José Ramos-Horta', title: 'President', age: 76, flagSpec: spec('TL', 'chevron', ['#dc241f', '#ffc726', '#000000'], 'star'), sea: 'sea_timor' },
  { id: 'papua_new_guinea', name: 'Papua New Guinea', adj: 'Papuan', tag: 'PNG', isoNum: '598', iso2: 'PG', color: '#c4885c', cap: 'port_moresby', culture: 'polynesian', religion: 'protestant', gov: 'constitutional_monarchy', party: 'Pangu Pati', elec: 2027, ruler: 'James Marape', title: 'Prime Minister', age: 54, flagSpec: spec('PG', 'diagonal', ['#000000', '#ce1126', '#fcd116'], 'bird'), sea: 'sea_coral' },
  { id: 'fiji', name: 'Fiji', adj: 'Fijian', tag: 'FJI', isoNum: '242', iso2: 'FJ', color: '#6ec4c4', cap: 'suva', culture: 'polynesian', religion: 'protestant', gov: 'parliamentary_republic', party: 'People’s Alliance', elec: 2026, ruler: 'Sitiveni Rabuka', title: 'Prime Minister', age: 77, flagSpec: spec('FJ', 'union_jack', ['#68bfe5', '#ffffff', '#c8102e']), sea: 'sea_fiji' },
  { id: 'solomon_islands', name: 'Solomon Islands', adj: 'Solomon Islander', tag: 'SLB', isoNum: '090', iso2: 'SB', color: '#5cb88a', cap: 'honiara', culture: 'polynesian', religion: 'protestant', gov: 'constitutional_monarchy', party: 'OUR Party', elec: 2028, ruler: 'Jeremiah Manele', title: 'Prime Minister', age: 57, flagSpec: spec('SB', 'diagonal', ['#0051ba', '#215b33', '#fcd116'], 'stars'), sea: 'sea_solomon' },

  // ---- AFRICA (42 additional -> 50 total African nations!) ----
  { id: 'algeria', name: 'Algeria', adj: 'Algerian', tag: 'DZA', isoNum: '012', iso2: 'DZ', color: '#63b87e', cap: 'algiers', culture: 'maghrebi_arabic', religion: 'sunni', gov: 'presidential_republic', party: 'FLN Coalition', elec: 2029, ruler: 'Abdelmadjid Tebboune', title: 'President', age: 80, flagSpec: spec('DZ', 'bicolor_v', ['#006233', '#ffffff'], 'crescent'), sea: 'sea_balearic' },
  { id: 'tunisia', name: 'Tunisia', adj: 'Tunisian', tag: 'TUN2', isoNum: '788', iso2: 'TN', color: '#d96c6c', cap: 'tunis', culture: 'maghrebi_arabic', religion: 'sunni', gov: 'presidential_republic', party: 'Independent', elec: 2029, ruler: 'Kais Saied', title: 'President', age: 67, flagSpec: spec('TN', 'solid_emblem', ['#e70013', '#ffffff'], 'crescent'), sea: 'sea_tyrrhenian' },
  { id: 'libya', name: 'Libya', adj: 'Libyan', tag: 'LBY', isoNum: '434', iso2: 'LY', color: '#d4a862', cap: 'tripoli_libya', culture: 'maghrebi_arabic', religion: 'sunni', gov: 'presidential_republic', party: 'National Unity', elec: 2027, ruler: 'Abdul Hamid Dbeibeh', title: 'Prime Minister', age: 66, flagSpec: spec('LY', 'triband_center', ['#e70013', '#000000', '#239e46'], 'crescent'), sea: 'sea_ionian' },
  { id: 'western_sahara', name: 'Western Sahara', adj: 'Sahrawi', tag: 'ESH', isoNum: '732', iso2: 'EH', color: '#e0c482', cap: 'western_sahara', culture: 'maghrebi_arabic', religion: 'sunni', gov: 'presidential_republic', party: 'Sahrawi Council', ruler: 'Brahim Ghali', title: 'President', age: 76, flagSpec: spec('EH', 'chevron', ['#000000', '#ffffff', '#007a3d', '#c4111b'], 'crescent') },
  { id: 'sudan', name: 'Sudan', adj: 'Sudanese', tag: 'SDN', isoNum: '729', iso2: 'SD', color: '#c48e68', cap: 'khartoum', culture: 'egyptian_arabic', religion: 'sunni', gov: 'one_party_state', party: 'Sovereignty Council', ruler: 'Abdel Fattah al-Burhan', title: 'Chairman', age: 65, flagSpec: spec('SD', 'chevron', ['#d21034', '#ffffff', '#000000', '#007229']), sea: 'sea_red' },
  { id: 'south_sudan', name: 'South Sudan', adj: 'South Sudanese', tag: 'SSD', isoNum: '728', iso2: 'SS', color: '#6b94c9', cap: 'juba', culture: 'ethiopian', religion: 'protestant', gov: 'presidential_republic', party: 'SPLM', elec: 2026, ruler: 'Salva Kiir Mayardit', title: 'President', age: 74, flagSpec: spec('SS', 'chevron', ['#000000', '#da121a', '#078930', '#0f47af'], 'star') },
  { id: 'eritrea', name: 'Eritrea', adj: 'Eritrean', tag: 'ERI', isoNum: '232', iso2: 'ER', color: '#c96c78', cap: 'massawa', culture: 'ethiopian', religion: 'orthodox', gov: 'one_party_state', party: 'PFDJ', ruler: 'Isaias Afwerki', title: 'President', age: 79, flagSpec: spec('ER', 'chevron', ['#12ad2b', '#4189dd', '#ea0437'], 'wreath'), sea: 'sea_red' },
  { id: 'djibouti', name: 'Djibouti', adj: 'Djiboutian', tag: 'DJI', isoNum: '262', iso2: 'DJ', color: '#7ec4e0', cap: 'djibouti', culture: 'swahili', religion: 'sunni', gov: 'presidential_republic', party: 'RPP', elec: 2026, ruler: 'Ismaïl Omar Guelleh', title: 'President', age: 78, flagSpec: spec('DJ', 'chevron', ['#6ab2e7', '#12ad2b', '#ffffff'], 'star'), sea: 'sea_gulf_aden' },
  { id: 'somalia', name: 'Somalia', adj: 'Somali', tag: 'SOM', isoNum: '706', iso2: 'SO', color: '#78b0e0', cap: 'mogadishu', culture: 'swahili', religion: 'sunni', gov: 'parliamentary_republic', party: 'UDP', elec: 2026, ruler: 'Hassan Sheikh Mohamud', title: 'President', age: 70, flagSpec: spec('SO', 'solid_emblem', ['#4189dd', '#ffffff'], 'star'), sea: 'sea_somali' },
  { id: 'tanzania', name: 'Tanzania', adj: 'Tanzanian', tag: 'TZA', isoNum: '834', iso2: 'TZ', color: '#5cb8c9', cap: 'kilwa', culture: 'swahili', religion: 'sunni', gov: 'presidential_republic', party: 'CCM', elec: 2030, ruler: 'Samia Suluhu Hassan', title: 'President', age: 65, flagSpec: spec('TZ', 'diagonal', ['#1eb53a', '#00a3dd', '#000000', '#fcd116']), sea: 'sea_mozambique' },
  { id: 'uganda', name: 'Uganda', adj: 'Ugandan', tag: 'UGA', isoNum: '800', iso2: 'UG', color: '#e6b24c', cap: 'kampala', culture: 'swahili', religion: 'protestant', gov: 'presidential_republic', party: 'NRM', elec: 2026, ruler: 'Yoweri Museveni', title: 'President', age: 81, flagSpec: spec('UG', 'tricolor_h', ['#000000', '#fcdc04', '#d90000'], 'bird') },
  { id: 'rwanda', name: 'Rwanda', adj: 'Rwandan', tag: 'RWA', isoNum: '646', iso2: 'RW', color: '#6ec4e6', cap: 'kigali', culture: 'swahili', religion: 'catholic', gov: 'presidential_republic', party: 'RPF', elec: 2029, ruler: 'Paul Kagame', title: 'President', age: 68, flagSpec: spec('RW', 'tricolor_h', ['#00a1de', '#fad201', '#20603d'], 'sun') },
  { id: 'burundi', name: 'Burundi', adj: 'Burundian', tag: 'BDI', isoNum: '108', iso2: 'BI', color: '#d96c6c', cap: 'bujumbura', culture: 'swahili', religion: 'catholic', gov: 'presidential_republic', party: 'CNDD-FDD', elec: 2027, ruler: 'Évariste Ndayishimiye', title: 'President', age: 57, flagSpec: spec('BI', 'saltire', ['#ce1126', '#1eb53a', '#ffffff'], 'stars') },
  { id: 'dr_congo', name: 'DR Congo', adj: 'Congolese', tag: 'COD', isoNum: '180', iso2: 'CD', color: '#5c94d9', cap: 'kinshasa', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'UDPS', elec: 2028, ruler: 'Félix Tshisekedi', title: 'President', age: 62, flagSpec: spec('CD', 'diagonal', ['#007fff', '#ce1021', '#f7d618'], 'star') },
  { id: 'republic_congo', name: 'Republic of Congo', adj: 'Congolese', tag: 'COG', isoNum: '178', iso2: 'CG', color: '#8ac963', cap: 'brazzaville', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'PCT', elec: 2026, ruler: 'Denis Sassou Nguesso', title: 'President', age: 82, flagSpec: spec('CG', 'diagonal', ['#009543', '#fbde4a', '#dc241f']) },
  { id: 'cameroon', name: 'Cameroon', adj: 'Cameroonian', tag: 'CMR', isoNum: '120', iso2: 'CM', color: '#e08b5c', cap: 'douala', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'CPDM', elec: 2032, ruler: 'Paul Biya', title: 'President', age: 92, flagSpec: spec('CM', 'tricolor_v', ['#007a5e', '#ce1126', '#fcd116'], 'star'), sea: 'sea_gulf_guinea' },
  { id: 'ghana', name: 'Ghana', adj: 'Ghanaian', tag: 'GHA', isoNum: '288', iso2: 'GH', color: '#e8b648', cap: 'accra', culture: 'yoruba', religion: 'protestant', gov: 'presidential_republic', party: 'NDC', elec: 2028, ruler: 'John Mahama', title: 'President', age: 67, flagSpec: spec('GH', 'tricolor_h', ['#ce1126', '#fcd116', '#006b3f'], 'star'), sea: 'sea_gulf_guinea' },
  { id: 'ivory_coast', name: 'Côte d’Ivoire', adj: 'Ivorian', tag: 'CIV', isoNum: '384', iso2: 'CI', color: '#eb964c', cap: 'abidjan', culture: 'mande', religion: 'sunni', gov: 'presidential_republic', party: 'RHDP', elec: 2030, ruler: 'Alassane Ouattara', title: 'President', age: 84, flagSpec: spec('CI', 'tricolor_v', ['#f77f00', '#ffffff', '#009e60']), sea: 'sea_gulf_guinea' },
  { id: 'senegal', name: 'Senegal', adj: 'Senegalese', tag: 'SEN', isoNum: '686', iso2: 'SN', color: '#78b863', cap: 'dakar', culture: 'mande', religion: 'sunni', gov: 'presidential_republic', party: 'PASTEF', elec: 2029, ruler: 'Bassirou Diomaye Faye', title: 'President', age: 45, flagSpec: spec('SN', 'tricolor_v', ['#00853f', '#fdef42', '#e31b23'], 'star'), sea: 'sea_cape_verde' },
  { id: 'niger', name: 'Niger', adj: 'Nigerien', tag: 'NER', isoNum: '562', iso2: 'NE', color: '#e69852', cap: 'niamey', culture: 'mande', religion: 'sunni', gov: 'one_party_state', party: 'CNSP', ruler: 'Abdourahamane Tchiani', title: 'President', age: 62, flagSpec: spec('NE', 'tricolor_h', ['#e05206', '#ffffff', '#0db02b'], 'disc') },
  { id: 'burkina_faso', name: 'Burkina Faso', adj: 'Burkinabé', tag: 'BFA', isoNum: '854', iso2: 'BF', color: '#c95c5c', cap: 'ouagadougou', culture: 'mande', religion: 'sunni', gov: 'one_party_state', party: 'Patriotic Movement', ruler: 'Ibrahim Traoré', title: 'President', age: 37, flagSpec: spec('BF', 'bicolor_h', ['#ef2b2d', '#009e49'], 'star') },
  { id: 'chad', name: 'Chad', adj: 'Chadian', tag: 'TCD', isoNum: '148', iso2: 'TD', color: '#d9c459', cap: 'ndjamena', culture: 'yoruba', religion: 'sunni', gov: 'presidential_republic', party: 'MPS', elec: 2029, ruler: 'Mahamat Déby', title: 'President', age: 41, flagSpec: spec('TD', 'tricolor_v', ['#002664', '#fecb00', '#c60c30']) },
  { id: 'central_african_republic', name: 'Central African Rep.', adj: 'Central African', tag: 'CAF', isoNum: '140', iso2: 'CF', color: '#9c78c9', cap: 'bangui', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'MCU', elec: 2029, ruler: 'Faustin-Archange Touadéra', title: 'President', age: 68, flagSpec: spec('CF', 'tricolor_h', ['#003082', '#ffffff', '#289728', '#ffce00'], 'star') },
  { id: 'gabon', name: 'Gabon', adj: 'Gabonese', tag: 'GAB', isoNum: '266', iso2: 'GA', color: '#6ec48a', cap: 'libreville', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'Transition Assembly', elec: 2029, ruler: 'Brice Oligui Nguema', title: 'President', age: 50, flagSpec: spec('GA', 'tricolor_h', ['#009e60', '#fcd116', '#3a75c4']), sea: 'sea_gulf_guinea' },
  { id: 'equatorial_guinea', name: 'Equatorial Guinea', adj: 'Equatoguinean', tag: 'GNQ', isoNum: '226', iso2: 'GQ', color: '#d97a9e', cap: 'malabo', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'PDGE', ruler: 'Teodoro Obiang', title: 'President', age: 83, flagSpec: spec('GQ', 'chevron', ['#3e9a00', '#ffffff', '#e32118', '#0073ce']) },
  { id: 'angola', name: 'Angola', adj: 'Angolan', tag: 'AGO', isoNum: '024', iso2: 'AO', color: '#d96352', cap: 'luanda', culture: 'kongolese', religion: 'catholic', gov: 'presidential_republic', party: 'MPLA', elec: 2027, ruler: 'João Lourenço', title: 'President', age: 71, flagSpec: spec('AO', 'bicolor_h', ['#cc092f', '#000000'], 'gear'), sea: 'sea_angola_basin' },
  { id: 'zambia', name: 'Zambia', adj: 'Zambian', tag: 'ZMB', isoNum: '894', iso2: 'ZM', color: '#5eb870', cap: 'lusaka', culture: 'kongolese', religion: 'protestant', gov: 'presidential_republic', party: 'UPND', elec: 2026, ruler: 'Hakainde Hichilema', title: 'President', age: 63, flagSpec: spec('ZM', 'solid_emblem', ['#198a00', '#ef7d00'], 'eagle') },
  { id: 'mozambique', name: 'Mozambique', adj: 'Mozambican', tag: 'MOZ', isoNum: '508', iso2: 'MZ', color: '#5ca894', cap: 'maputo', culture: 'swahili', religion: 'catholic', gov: 'presidential_republic', party: 'FRELIMO', elec: 2029, ruler: 'Daniel Chapo', title: 'President', age: 49, flagSpec: spec('MZ', 'chevron', ['#007168', '#000000', '#fce100', '#d21034'], 'star'), sea: 'sea_mozambique' },
  { id: 'madagascar', name: 'Madagascar', adj: 'Malagasy', tag: 'MDG', isoNum: '450', iso2: 'MG', color: '#e0826c', cap: 'antananarivo', culture: 'swahili', religion: 'protestant', gov: 'presidential_republic', party: 'TGV', elec: 2028, ruler: 'Andry Rajoelina', title: 'President', age: 51, flagSpec: spec('MG', 'bicolor_v', ['#ffffff', '#fc3d32', '#007e3a']), sea: 'sea_madagascar_e' },
  { id: 'namibia', name: 'Namibia', adj: 'Namibian', tag: 'NAM', isoNum: '516', iso2: 'NA', color: '#d4a468', cap: 'windhoek', culture: 'zulu', religion: 'protestant', gov: 'presidential_republic', party: 'SWAPO', elec: 2029, ruler: 'Netumbo Nandi-Ndaitwah', title: 'President', age: 73, flagSpec: spec('NA', 'diagonal', ['#003580', '#009543', '#d21034'], 'sun'), sea: 'sea_angola_basin' },
  { id: 'botswana', name: 'Botswana', adj: 'Motswana', tag: 'BWA', isoNum: '072', iso2: 'BW', color: '#78bce6', cap: 'botswana', culture: 'zulu', religion: 'protestant', gov: 'parliamentary_republic', party: 'UDC', elec: 2029, ruler: 'Duma Boko', title: 'President', age: 56, flagSpec: spec('BW', 'triband_center', ['#75aadb', '#000000', '#75aadb']) },
  { id: 'malawi', name: 'Malawi', adj: 'Malawian', tag: 'MWI', isoNum: '454', iso2: 'MW', color: '#c46c78', cap: 'lilongwe', culture: 'swahili', religion: 'protestant', gov: 'presidential_republic', party: 'MCP', elec: 2030, ruler: 'Lazarus Chakwera', title: 'President', age: 70, flagSpec: spec('MW', 'tricolor_h', ['#000000', '#ce1126', '#339e35'], 'sun') },
  { id: 'mauritania', name: 'Mauritania', adj: 'Mauritanian', tag: 'MRT', isoNum: '478', iso2: 'MR', color: '#b5b868', cap: 'mauritania', culture: 'mande', religion: 'sunni', gov: 'presidential_republic', party: 'El Insaf', elec: 2029, ruler: 'Mohamed Ould Ghazouani', title: 'President', age: 69, flagSpec: spec('MR', 'triband_center', ['#d01c1f', '#00a95c', '#d01c1f'], 'crescent') },
  { id: 'guinea', name: 'Guinea', adj: 'Guinean', tag: 'GIN', isoNum: '324', iso2: 'GN', color: '#d98c5c', cap: 'conakry', culture: 'mande', religion: 'sunni', gov: 'one_party_state', party: 'CNRD', ruler: 'Mamady Doumbouya', title: 'President', age: 45, flagSpec: spec('GN', 'tricolor_v', ['#ce1126', '#fcd116', '#009460']) },
  { id: 'guinea_bissau', name: 'Guinea-Bissau', adj: 'Bissau-Guinean', tag: 'GNB', isoNum: '624', iso2: 'GW', color: '#c9a64c', cap: 'bissau', culture: 'mande', religion: 'sunni', gov: 'presidential_republic', party: 'MADEM', elec: 2028, ruler: 'Umaro Sissoco Embaló', title: 'President', age: 53, flagSpec: spec('GW', 'bicolor_v', ['#ce1126', '#fcd116', '#009e49'], 'star') },
  { id: 'sierra_leone', name: 'Sierra Leone', adj: 'Sierra Leonean', tag: 'SLE', isoNum: '694', iso2: 'SL', color: '#68b8c9', cap: 'freetown', culture: 'mande', religion: 'sunni', gov: 'presidential_republic', party: 'SLPP', elec: 2028, ruler: 'Julius Maada Bio', title: 'President', age: 61, flagSpec: spec('SL', 'tricolor_h', ['#1eb53a', '#ffffff', '#0072c6']) },
  { id: 'liberia', name: 'Liberia', adj: 'Liberian', tag: 'LBR', isoNum: '430', iso2: 'LR', color: '#7a8cd9', cap: 'monrovia', culture: 'mande', religion: 'protestant', gov: 'presidential_republic', party: 'Unity Party', elec: 2029, ruler: 'Joseph Boakai', title: 'President', age: 81, flagSpec: spec('LR', 'canton_stripes', ['#bf0a30', '#ffffff', '#002868'], 'star') },
  { id: 'benin', name: 'Benin', adj: 'Beninese', tag: 'BEN', isoNum: '204', iso2: 'BJ', color: '#9c78b8', cap: 'cotonou', culture: 'yoruba', religion: 'catholic', gov: 'presidential_republic', party: 'Progressive Union', elec: 2026, ruler: 'Patrice Talon', title: 'President', age: 67, flagSpec: spec('BJ', 'bicolor_v', ['#008751', '#fcd116', '#e8112d']) },
  { id: 'togo', name: 'Togo', adj: 'Togolese', tag: 'TGO', isoNum: '768', iso2: 'TG', color: '#d96c8c', cap: 'lome', culture: 'yoruba', religion: 'catholic', gov: 'parliamentary_republic', party: 'UNIR', elec: 2028, ruler: 'Faure Gnassingbé', title: 'President', age: 59, flagSpec: spec('TG', 'canton_stripes', ['#006a4e', '#ffce00', '#d21034'], 'star') },
  { id: 'gambia', name: 'The Gambia', adj: 'Gambian', tag: 'GMB', isoNum: '270', iso2: 'GM', color: '#c4725c', cap: 'banjul', culture: 'mande', religion: 'sunni', gov: 'presidential_republic', party: 'NPP', elec: 2026, ruler: 'Adama Barrow', title: 'President', age: 60, flagSpec: spec('GM', 'tricolor_h', ['#ce1126', '#0c1c8c', '#3a7728']) },
  { id: 'lesotho', name: 'Lesotho', adj: 'Basotho', tag: 'LSO', isoNum: '426', iso2: 'LS', color: '#6b94d9', cap: 'maseru', culture: 'zulu', religion: 'catholic', gov: 'constitutional_monarchy', party: 'RFP', elec: 2027, ruler: 'Sam Matekane', title: 'Prime Minister', age: 67, flagSpec: spec('LS', 'tricolor_h', ['#00209f', '#ffffff', '#009543'], 'hat') },
  { id: 'eswatini', name: 'Eswatini', adj: 'Swazi', tag: 'SWZ', isoNum: '748', iso2: 'SZ', color: '#d9986c', cap: 'mbabane', culture: 'zulu', religion: 'protestant', gov: 'absolute_monarchy', party: 'House of Dlamini', ruler: 'Mswati III', title: 'King', age: 57, flagSpec: spec('SZ', 'triband_center', ['#3e5eb9', '#b10c0c', '#3e5eb9'], 'shield') },

  // ---- LATIN AMERICA & CARIBBEAN (19 additional -> 26 total!) ----
  { id: 'guatemala', name: 'Guatemala', adj: 'Guatemalan', tag: 'GTM', isoNum: '320', iso2: 'GT', color: '#68b8d9', cap: 'guatemala', culture: 'maya', religion: 'catholic', gov: 'presidential_republic', party: 'Semilla', elec: 2027, ruler: 'Bernardo Arévalo', title: 'President', age: 67, flagSpec: spec('GT', 'tricolor_v', ['#4997d0', '#ffffff', '#4997d0'], 'coat') },
  { id: 'belize', name: 'Belize', adj: 'Belizean', tag: 'BLZ', isoNum: '084', iso2: 'BZ', color: '#7a8cd9', cap: 'belize_city', culture: 'maya', religion: 'catholic', gov: 'constitutional_monarchy', party: 'PUP', elec: 2030, ruler: 'Johnny Briceño', title: 'Prime Minister', age: 65, flagSpec: spec('BZ', 'triband_center', ['#d90f19', '#171696', '#d90f19'], 'coat') },
  { id: 'honduras', name: 'Honduras', adj: 'Honduran', tag: 'HND', isoNum: '340', iso2: 'HN', color: '#5ca8e0', cap: 'tegucigalpa', culture: 'mexican', religion: 'catholic', gov: 'presidential_republic', party: 'Libre', elec: 2029, ruler: 'Xiomara Castro', title: 'President', age: 66, flagSpec: spec('HN', 'tricolor_h', ['#00bce4', '#ffffff', '#00bce4'], 'stars') },
  { id: 'el_salvador', name: 'El Salvador', adj: 'Salvadoran', tag: 'SLV', isoNum: '222', iso2: 'SV', color: '#5c82c9', cap: 'san_salvador', culture: 'mexican', religion: 'catholic', gov: 'presidential_republic', party: 'Nuevas Ideas', elec: 2029, ruler: 'Nayib Bukele', title: 'President', age: 44, flagSpec: spec('SV', 'tricolor_h', ['#0f47af', '#ffffff', '#0f47af'], 'coat') },
  { id: 'nicaragua', name: 'Nicaragua', adj: 'Nicaraguan', tag: 'NIC', isoNum: '558', iso2: 'NI', color: '#8ab8e6', cap: 'nicaragua', culture: 'mexican', religion: 'catholic', gov: 'one_party_state', party: 'FSLN', ruler: 'Daniel Ortega', title: 'President', age: 80, flagSpec: spec('NI', 'tricolor_h', ['#0067c6', '#ffffff', '#0067c6'], 'coat') },
  { id: 'costa_rica', name: 'Costa Rica', adj: 'Costa Rican', tag: 'CRI', isoNum: '188', iso2: 'CR', color: '#d97a72', cap: 'costa_rica', culture: 'mexican', religion: 'catholic', gov: 'presidential_republic', party: 'PPSD', elec: 2026, ruler: 'Rodrigo Chaves', title: 'President', age: 64, flagSpec: spec('CR', 'triband_center', ['#002b7f', '#ce1126', '#002b7f']) },
  { id: 'panama', name: 'Panama', adj: 'Panamanian', tag: 'PAN', isoNum: '591', iso2: 'PA', color: '#e08c68', cap: 'panama', culture: 'mexican', religion: 'catholic', gov: 'presidential_republic', party: 'RM', elec: 2029, ruler: 'José Raúl Mulino', title: 'President', age: 66, flagSpec: spec('PA', 'canton_stripes', ['#ffffff', '#da121a', '#072357'], 'stars'), sea: 'sea_panama_pac' },
  { id: 'jamaica', name: 'Jamaica', adj: 'Jamaican', tag: 'JAM', isoNum: '388', iso2: 'JM', color: '#63b86c', cap: 'jamaica', culture: 'mexican', religion: 'protestant', gov: 'constitutional_monarchy', party: 'JLP', elec: 2030, ruler: 'Andrew Holness', title: 'Prime Minister', age: 53, flagSpec: spec('JM', 'saltire', ['#009b3a', '#000000', '#fed100']), sea: 'sea_caribbean_w' },
  { id: 'haiti', name: 'Haiti', adj: 'Haitian', tag: 'HTI', isoNum: '332', iso2: 'HT', color: '#7a72c9', cap: 'port_au_prince', culture: 'french', religion: 'catholic', gov: 'presidential_republic', party: 'Transitional Council', elec: 2026, ruler: 'Leslie Voltaire', title: 'Chairman', age: 76, flagSpec: spec('HT', 'bicolor_h', ['#00209f', '#d21034'], 'coat'), sea: 'sea_caribbean_e' },
  { id: 'dominican_republic', name: 'Dominican Republic', adj: 'Dominican', tag: 'DOM', isoNum: '214', iso2: 'DO', color: '#e07282', cap: 'hispaniola', culture: 'mexican', religion: 'catholic', gov: 'presidential_republic', party: 'PRM', elec: 2028, ruler: 'Luis Abinader', title: 'President', age: 58, flagSpec: spec('DO', 'nordic_cross', ['#002d62', '#ffffff', '#ce1126']), sea: 'sea_caribbean_e' },
  { id: 'bahamas', name: 'The Bahamas', adj: 'Bahamian', tag: 'BHS', isoNum: '044', iso2: 'BS', color: '#58c9c9', cap: 'nassau', culture: 'english', religion: 'protestant', gov: 'constitutional_monarchy', party: 'PLP', elec: 2026, ruler: 'Philip Davis', title: 'Prime Minister', age: 74, flagSpec: spec('BS', 'chevron', ['#00778b', '#ffc72c', '#000000']), sea: 'sea_sargasso' },
  { id: 'trinidad_tobago', name: 'Trinidad & Tobago', adj: 'Trinidadian', tag: 'TTO', isoNum: '780', iso2: 'TT', color: '#c95252', cap: 'port_of_spain', culture: 'english', religion: 'protestant', gov: 'parliamentary_republic', party: 'PNM', elec: 2030, ruler: 'Stuart Young', title: 'Prime Minister', age: 50, flagSpec: spec('TT', 'diagonal', ['#da1a35', '#000000', '#ffffff']), sea: 'sea_caribbean_e' },
  { id: 'venezuela', name: 'Venezuela', adj: 'Venezuelan', tag: 'VEN2', isoNum: '862', iso2: 'VE', color: '#c97294', cap: 'caracas', culture: 'mexican', religion: 'catholic', gov: 'presidential_republic', party: 'PSUV', elec: 2030, ruler: 'Nicolás Maduro', title: 'President', age: 63, flagSpec: spec('VE', 'tricolor_h', ['#ffcc00', '#00247d', '#cf142b'], 'stars'), sea: 'sea_caribbean_e' },
  { id: 'guyana', name: 'Guyana', adj: 'Guyanese', tag: 'GUY', isoNum: '328', iso2: 'GY', color: '#7ec468', cap: 'georgetown', culture: 'english', religion: 'protestant', gov: 'presidential_republic', party: 'PPP', elec: 2030, ruler: 'Irfaan Ali', title: 'President', age: 45, flagSpec: spec('GY', 'chevron', ['#009e49', '#fcd116', '#ce1126']), sea: 'sea_guiana_current' },
  { id: 'suriname', name: 'Suriname', adj: 'Surinamese', tag: 'SUR', isoNum: '740', iso2: 'SR', color: '#c4886c', cap: 'guiana', culture: 'dutch', religion: 'protestant', gov: 'presidential_republic', party: 'VHP', elec: 2030, ruler: 'Chan Santokhi', title: 'President', age: 66, flagSpec: spec('SR', 'triband_center', ['#377e3f', '#b40a2d', '#377e3f'], 'star'), sea: 'sea_guiana_current' },
  { id: 'ecuador', name: 'Ecuador', adj: 'Ecuadorian', tag: 'ECU', isoNum: '218', iso2: 'EC', color: '#e6b84c', cap: 'quito', culture: 'quechua', religion: 'catholic', gov: 'presidential_republic', party: 'ADN', elec: 2029, ruler: 'Daniel Noboa', title: 'President', age: 38, flagSpec: spec('EC', 'tricolor_h', ['#ffd100', '#0072ce', '#ef3340'], 'coat'), sea: 'sea_peru_current' },
  { id: 'bolivia', name: 'Bolivia', adj: 'Bolivian', tag: 'BOL', isoNum: '068', iso2: 'BO', color: '#9c88c9', cap: 'la_paz', culture: 'quechua', religion: 'catholic', gov: 'presidential_republic', party: 'MAS', elec: 2030, ruler: 'Luis Arce', title: 'President', age: 62, flagSpec: spec('BO', 'tricolor_h', ['#d52b1e', '#f9e300', '#007934']) },
  { id: 'paraguay', name: 'Paraguay', adj: 'Paraguayan', tag: 'PRY', isoNum: '600', iso2: 'PY', color: '#d98878', cap: 'asuncion', culture: 'platinean', religion: 'catholic', gov: 'presidential_republic', party: 'Colorado Party', elec: 2028, ruler: 'Santiago Peña', title: 'President', age: 47, flagSpec: spec('PY', 'tricolor_h', ['#d52b1e', '#ffffff', '#0038a8'], 'coat') },
  { id: 'uruguay', name: 'Uruguay', adj: 'Uruguayan', tag: 'URY', isoNum: '858', iso2: 'UY', color: '#68b0d9', cap: 'montevideo', culture: 'platinean', religion: 'catholic', gov: 'presidential_republic', party: 'Broad Front', elec: 2029, ruler: 'Yamandú Orsi', title: 'President', age: 58, flagSpec: spec('UY', 'canton_stripes', ['#ffffff', '#0038a8', '#fcd116'], 'sun'), sea: 'sea_argentine' },
];

// ============================================================================
// Build GlobalCountryDef entries for all ~106 additional modern nations
// ============================================================================
export const MODERN_2026_COUNTRY_LIST: GlobalCountryDef[] = MODERN_NATION_SEEDS.map((n) => {
  const seed = n.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 13, 100) % 900 + 100;
  const c0 = n.flagSpec.colors[0] ?? n.color;
  const c1 = n.flagSpec.colors[1] ?? '#ffffff';
  const c2 = n.flagSpec.colors[2] ?? '#f2c84b';
  return {
    id: n.id,
    name: n.name,
    adjective: n.adj,
    tag: n.tag,
    countryType: 'settled',
    rank: 'kingdom',
    color: n.color,
    flag: legacyFlag(c0, c1, c2, 'star', 'stripe'),
    iso2: n.iso2,
    flagSpec: n.flagSpec,
    capitalLocationId: n.cap,
    primaryCultureId: n.culture,
    religionId: n.religion,
    description: `Sovereign nation of ${n.name} competing in the multipolar 2026 global order.`,
    ruler: {
      name: n.ruler,
      dynasty: n.party,
      title: n.title,
      admin: 66 + (seed % 20),
      diplo: 66 + ((seed * 3) % 20),
      mil: 64 + ((seed * 7) % 20),
      age: n.age,
      portraitSeed: seed,
      portraitKey: n.portraitKey,
      traits: ['Statesman'],
    },
    treasury: 260,
    crownPower: 42,
    prestige: 28,
    ageFocus: 'admin',
    army: { inf: 4, cav: 2, art: 1 },
    navy: n.sea ? { light: 2, transport: 2, seaZoneId: n.sea } : undefined,
  };
});

// ============================================================================
// Complete 2026 ISO-3166 Numeric -> Independent Country ID Map (ZERO Blobs!)
// ============================================================================
export const ISO_TO_2026_COUNTRY_FULL: Record<string, string> = {
  // Core countries already in countriesGlobal.ts
  '840': 'usa', '630': 'usa',
  '124': 'canada', '484': 'mexico', '192': 'cuba',
  '076': 'brazil', '032': 'argentina', '170': 'colombia', '604': 'peru', '152': 'chile',
  '826': 'great_britain', '238': 'great_britain',
  '372': 'ireland', '250': 'france', '724': 'spain', '620': 'portugal',
  '528': 'netherlands', '276': 'germany', '756': 'switzerland', '040': 'austria',
  '380': 'italy', '208': 'denmark', '304': 'denmark', '752': 'sweden', '578': 'norway',
  '616': 'poland', '440': 'lithuania', '804': 'ukraine', '643': 'russia',
  '348': 'hungary', '688': 'serbia', '100': 'bulgaria',
  '792': 'turkey', '376': 'israel', '275': 'israel', '364': 'iran', '682': 'saudi_arabia',
  '586': 'pakistan', '356': 'india', '156': 'china', '158': 'taiwan',
  '408': 'north_korea', '410': 'south_korea', '392': 'japan',
  '704': 'vietnam', '360': 'indonesia', '608': 'philippines',
  '818': 'egypt', '504': 'morocco', '466': 'mali', '566': 'nigeria',
  '231': 'ethiopia', '404': 'kenya', '716': 'zimbabwe', '710': 'south_africa',
  '036': 'australia', '554': 'new_zealand',
  // All ~106 additional sovereign nations
  ...Object.fromEntries(MODERN_NATION_SEEDS.map((n) => [n.isoNum, n.id])),
};

// ============================================================================
// Authentic 2026 Government Profiles (Party, Election Year, Seats & Portraits)
// ============================================================================
export const MODERN_GOV_2026: Record<string, ModernGovProfile> = {
  // Core 2026 Powers
  usa: { governmentType: 'presidential_republic', rulingPartyName: 'Republican Party', nextElectionYear: 2028, approvalRating: 52, parliamentSeats: { ruling: 274, opposition: 261 }, rulerName: 'Donald Trump', rulerTitle: 'President', rulerAge: 79, portraitKey: 'trump' },
  china: { governmentType: 'one_party_state', rulingPartyName: 'CCP Central Committee', approvalRating: 70, parliamentSeats: { ruling: 2977, opposition: 0 }, rulerName: 'Xi Jinping', rulerTitle: 'President', rulerAge: 72, portraitKey: 'xi' },
  russia: { governmentType: 'presidential_republic', rulingPartyName: 'United Russia', nextElectionYear: 2030, approvalRating: 64, parliamentSeats: { ruling: 324, opposition: 126 }, rulerName: 'Vladimir Putin', rulerTitle: 'President', rulerAge: 73, portraitKey: 'putin' },
  great_britain: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Labour Party', nextElectionYear: 2029, approvalRating: 48, parliamentSeats: { ruling: 411, opposition: 239 }, rulerName: 'Keir Starmer', rulerTitle: 'Prime Minister', rulerAge: 63, portraitKey: 'starmer' },
  france: { governmentType: 'presidential_republic', rulingPartyName: 'Ensemble', nextElectionYear: 2027, approvalRating: 44, parliamentSeats: { ruling: 212, opposition: 365 }, rulerName: 'Emmanuel Macron', rulerTitle: 'President', rulerAge: 48, portraitKey: 'macron' },
  germany: { governmentType: 'parliamentary_republic', rulingPartyName: 'CDU/CSU Coalition', nextElectionYear: 2029, approvalRating: 51, parliamentSeats: { ruling: 328, opposition: 302 }, rulerName: 'Friedrich Merz', rulerTitle: 'Chancellor', rulerAge: 70, portraitKey: 'merz' },
  india: { governmentType: 'parliamentary_republic', rulingPartyName: 'NDA (BJP)', nextElectionYear: 2029, approvalRating: 68, parliamentSeats: { ruling: 293, opposition: 250 }, rulerName: 'Narendra Modi', rulerTitle: 'Prime Minister', rulerAge: 75, portraitKey: 'modi' },
  mexico: { governmentType: 'presidential_republic', rulingPartyName: 'Morena', nextElectionYear: 2030, approvalRating: 66, parliamentSeats: { ruling: 364, opposition: 136 }, rulerName: 'Claudia Sheinbaum', rulerTitle: 'President', rulerAge: 63, portraitKey: 'sheinbaum' },
  canada: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Liberal Party', nextElectionYear: 2029, approvalRating: 54, parliamentSeats: { ruling: 170, opposition: 173 }, rulerName: 'Mark Carney', rulerTitle: 'Prime Minister', rulerAge: 60, portraitKey: 'carney' },
  brazil: { governmentType: 'presidential_republic', rulingPartyName: 'Workers’ Party (PT)', nextElectionYear: 2026, approvalRating: 50, parliamentSeats: { ruling: 270, opposition: 243 }, rulerName: 'Luiz Inácio Lula da Silva', rulerTitle: 'President', rulerAge: 80, portraitKey: 'lula' },
  ukraine: { governmentType: 'presidential_republic', rulingPartyName: 'Servant of the People', nextElectionYear: 2027, approvalRating: 62, parliamentSeats: { ruling: 241, opposition: 162 }, rulerName: 'Volodymyr Zelenskyy', rulerTitle: 'President', rulerAge: 48, portraitKey: 'zelenskyy' },
  israel: { governmentType: 'parliamentary_republic', rulingPartyName: 'Likud Coalition', nextElectionYear: 2026, approvalRating: 48, parliamentSeats: { ruling: 68, opposition: 52 }, rulerName: 'Benjamin Netanyahu', rulerTitle: 'Prime Minister', rulerAge: 76, portraitKey: 'netanyahu' },
  iran: { governmentType: 'theocratic_republic', rulingPartyName: 'Islamic Consultative', nextElectionYear: 2028, approvalRating: 46, parliamentSeats: { ruling: 210, opposition: 80 }, rulerName: 'Masoud Pezeshkian', rulerTitle: 'President', rulerAge: 71, portraitKey: 'pezeshkian' },
  taiwan: { governmentType: 'presidential_republic', rulingPartyName: 'Democratic Progressive', nextElectionYear: 2028, approvalRating: 56, parliamentSeats: { ruling: 51, opposition: 62 }, rulerName: 'Lai Ching-te', rulerTitle: 'President', rulerAge: 66, portraitKey: 'lai' },
  cuba: { governmentType: 'one_party_state', rulingPartyName: 'Communist Party of Cuba', approvalRating: 44, parliamentSeats: { ruling: 470, opposition: 0 }, rulerName: 'Miguel Díaz-Canel', rulerTitle: 'President', rulerAge: 65, portraitKey: 'diaz_canel' },
  north_korea: { governmentType: 'one_party_state', rulingPartyName: 'Workers’ Party of Korea', approvalRating: 60, parliamentSeats: { ruling: 687, opposition: 0 }, rulerName: 'Kim Jong Un', rulerTitle: 'Supreme Leader', rulerAge: 42, portraitKey: 'kim' },
  italy: { governmentType: 'parliamentary_republic', rulingPartyName: 'Brothers of Italy', nextElectionYear: 2027, approvalRating: 55, parliamentSeats: { ruling: 237, opposition: 163 }, rulerName: 'Giorgia Meloni', rulerTitle: 'Prime Minister', rulerAge: 49, portraitKey: 'meloni' },
  spain: { governmentType: 'constitutional_monarchy', rulingPartyName: 'PSOE Coalition', nextElectionYear: 2027, approvalRating: 47, parliamentSeats: { ruling: 179, opposition: 171 }, rulerName: 'Pedro Sánchez', rulerTitle: 'Prime Minister', rulerAge: 53, portraitKey: 'sanchez' },
  turkey: { governmentType: 'presidential_republic', rulingPartyName: 'AK Party', nextElectionYear: 2028, approvalRating: 50, parliamentSeats: { ruling: 323, opposition: 277 }, rulerName: 'Recep Tayyip Erdoğan', rulerTitle: 'President', rulerAge: 71, portraitKey: 'erdogan' },
  saudi_arabia: { governmentType: 'absolute_monarchy', rulingPartyName: 'House of Saud', approvalRating: 72, rulerName: 'Mohammed bin Salman', rulerTitle: 'Crown Prince', rulerAge: 40, portraitKey: 'mbs' },
  japan: { governmentType: 'constitutional_monarchy', rulingPartyName: 'LDP Coalition', nextElectionYear: 2028, approvalRating: 49, parliamentSeats: { ruling: 245, opposition: 220 }, rulerName: 'Shigeru Ishiba', rulerTitle: 'Prime Minister', rulerAge: 68, portraitKey: 'ishiba' },
  south_korea: { governmentType: 'presidential_republic', rulingPartyName: 'Democratic Party', nextElectionYear: 2030, approvalRating: 54, parliamentSeats: { ruling: 175, opposition: 125 }, rulerName: 'Lee Jae-myung', rulerTitle: 'President', rulerAge: 62 },
  australia: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Australian Labor', nextElectionYear: 2028, approvalRating: 53, parliamentSeats: { ruling: 82, opposition: 68 }, rulerName: 'Anthony Albanese', rulerTitle: 'Prime Minister', rulerAge: 62, portraitKey: 'albanese' },
  new_zealand: { governmentType: 'constitutional_monarchy', rulingPartyName: 'National Coalition', nextElectionYear: 2026, approvalRating: 51, parliamentSeats: { ruling: 68, opposition: 55 }, rulerName: 'Christopher Luxon', rulerTitle: 'Prime Minister', rulerAge: 55 },
  poland: { governmentType: 'parliamentary_republic', rulingPartyName: 'Civic Coalition', nextElectionYear: 2027, approvalRating: 52, parliamentSeats: { ruling: 248, opposition: 212 }, rulerName: 'Donald Tusk', rulerTitle: 'Prime Minister', rulerAge: 68 },
  sweden: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Moderate Coalition', nextElectionYear: 2026, approvalRating: 52, parliamentSeats: { ruling: 176, opposition: 173 }, rulerName: 'Ulf Kristersson', rulerTitle: 'Prime Minister', rulerAge: 62 },
  norway: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Labour Coalition', nextElectionYear: 2029, approvalRating: 54, parliamentSeats: { ruling: 89, opposition: 80 }, rulerName: 'Jonas Gahr Støre', rulerTitle: 'Prime Minister', rulerAge: 65 },
  denmark: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Social Democrats', nextElectionYear: 2026, approvalRating: 54, parliamentSeats: { ruling: 90, opposition: 89 }, rulerName: 'Mette Frederiksen', rulerTitle: 'Prime Minister', rulerAge: 48 },
  netherlands: { governmentType: 'constitutional_monarchy', rulingPartyName: 'Coalition Cabinet', nextElectionYear: 2027, approvalRating: 50, parliamentSeats: { ruling: 88, opposition: 62 }, rulerName: 'Dick Schoof', rulerTitle: 'Prime Minister', rulerAge: 68 },
  ireland: { governmentType: 'parliamentary_republic', rulingPartyName: 'Fianna Fáil Coalition', nextElectionYear: 2029, approvalRating: 55, parliamentSeats: { ruling: 95, opposition: 79 }, rulerName: 'Micheál Martin', rulerTitle: 'Taoiseach', rulerAge: 65 },
  portugal: { governmentType: 'parliamentary_republic', rulingPartyName: 'Democratic Alliance', nextElectionYear: 2028, approvalRating: 53, parliamentSeats: { ruling: 120, opposition: 110 }, rulerName: 'Luís Montenegro', rulerTitle: 'Prime Minister', rulerAge: 52 },
  switzerland: { governmentType: 'parliamentary_republic', rulingPartyName: 'Federal Council', nextElectionYear: 2027, approvalRating: 72, parliamentSeats: { ruling: 145, opposition: 55 }, rulerName: 'Karin Keller-Sutter', rulerTitle: 'President', rulerAge: 62 },
  austria: { governmentType: 'parliamentary_republic', rulingPartyName: 'ÖVP Coalition', nextElectionYear: 2029, approvalRating: 50, parliamentSeats: { ruling: 110, opposition: 73 }, rulerName: 'Christian Stocker', rulerTitle: 'Chancellor', rulerAge: 65 },
  hungary: { governmentType: 'parliamentary_republic', rulingPartyName: 'Fidesz', nextElectionYear: 2026, approvalRating: 52, parliamentSeats: { ruling: 135, opposition: 64 }, rulerName: 'Viktor Orbán', rulerTitle: 'Prime Minister', rulerAge: 62 },
  lithuania: { governmentType: 'parliamentary_republic', rulingPartyName: 'Social Democrats', nextElectionYear: 2028, approvalRating: 56, parliamentSeats: { ruling: 86, opposition: 55 }, rulerName: 'Gitanas Nausėda', rulerTitle: 'President', rulerAge: 61 },
  serbia: { governmentType: 'parliamentary_republic', rulingPartyName: 'SNS', nextElectionYear: 2027, approvalRating: 54, parliamentSeats: { ruling: 129, opposition: 121 }, rulerName: 'Aleksandar Vučić', rulerTitle: 'President', rulerAge: 55 },
  bulgaria: { governmentType: 'parliamentary_republic', rulingPartyName: 'GERB Coalition', nextElectionYear: 2028, approvalRating: 48, parliamentSeats: { ruling: 126, opposition: 114 }, rulerName: 'Rosen Zhelyazkov', rulerTitle: 'Prime Minister', rulerAge: 57 },
  egypt: { governmentType: 'presidential_republic', rulingPartyName: 'Nation’s Future', nextElectionYear: 2030, approvalRating: 56, parliamentSeats: { ruling: 420, opposition: 176 }, rulerName: 'Abdel Fattah el-Sisi', rulerTitle: 'President', rulerAge: 71, portraitKey: 'sisi' },
  morocco: { governmentType: 'constitutional_monarchy', rulingPartyName: 'RNI Coalition', nextElectionYear: 2026, approvalRating: 64, parliamentSeats: { ruling: 270, opposition: 125 }, rulerName: 'Mohammed VI', rulerTitle: 'King', rulerAge: 62 },
  nigeria: { governmentType: 'presidential_republic', rulingPartyName: 'APC', nextElectionYear: 2027, approvalRating: 52, parliamentSeats: { ruling: 198, opposition: 162 }, rulerName: 'Bola Tinubu', rulerTitle: 'President', rulerAge: 73, portraitKey: 'tinubu' },
  mali: { governmentType: 'one_party_state', rulingPartyName: 'Transition Council', approvalRating: 52, rulerName: 'Assimi Goïta', rulerTitle: 'President', rulerAge: 42 },
  ethiopia: { governmentType: 'parliamentary_republic', rulingPartyName: 'Prosperity Party', nextElectionYear: 2026, approvalRating: 54, parliamentSeats: { ruling: 410, opposition: 137 }, rulerName: 'Abiy Ahmed', rulerTitle: 'Prime Minister', rulerAge: 49 },
  kenya: { governmentType: 'presidential_republic', rulingPartyName: 'Kenya Kwanza', nextElectionYear: 2027, approvalRating: 51, parliamentSeats: { ruling: 192, opposition: 157 }, rulerName: 'William Ruto', rulerTitle: 'President', rulerAge: 59 },
  zimbabwe: { governmentType: 'presidential_republic', rulingPartyName: 'ZANU-PF', nextElectionYear: 2028, approvalRating: 48, parliamentSeats: { ruling: 176, opposition: 104 }, rulerName: 'Emmerson Mnangagwa', rulerTitle: 'President', rulerAge: 83 },
  south_africa: { governmentType: 'parliamentary_republic', rulingPartyName: 'GNU (ANC Coalition)', nextElectionYear: 2029, approvalRating: 54, parliamentSeats: { ruling: 287, opposition: 113 }, rulerName: 'Cyril Ramaphosa', rulerTitle: 'President', rulerAge: 73, portraitKey: 'ramaphosa' },
  pakistan: { governmentType: 'parliamentary_republic', rulingPartyName: 'PML-N Coalition', nextElectionYear: 2029, approvalRating: 48, parliamentSeats: { ruling: 209, opposition: 127 }, rulerName: 'Shehbaz Sharif', rulerTitle: 'Prime Minister', rulerAge: 74 },
  vietnam: { governmentType: 'one_party_state', rulingPartyName: 'Communist Party of Vietnam', approvalRating: 68, parliamentSeats: { ruling: 499, opposition: 0 }, rulerName: 'Tô Lâm', rulerTitle: 'General Secretary', rulerAge: 68 },
  indonesia: { governmentType: 'presidential_republic', rulingPartyName: 'Gerindra Coalition', nextElectionYear: 2029, approvalRating: 66, parliamentSeats: { ruling: 470, opposition: 110 }, rulerName: 'Prabowo Subianto', rulerTitle: 'President', rulerAge: 74 },
  philippines: { governmentType: 'presidential_republic', rulingPartyName: 'PFP Coalition', nextElectionYear: 2028, approvalRating: 56, parliamentSeats: { ruling: 250, opposition: 66 }, rulerName: 'Ferdinand Marcos Jr.', rulerTitle: 'President', rulerAge: 68 },
  argentina: { governmentType: 'presidential_republic', rulingPartyName: 'La Libertad Avanza', nextElectionYear: 2027, approvalRating: 54, parliamentSeats: { ruling: 132, opposition: 125 }, rulerName: 'Javier Milei', rulerTitle: 'President', rulerAge: 55, portraitKey: 'milei' },
  colombia: { governmentType: 'presidential_republic', rulingPartyName: 'Historic Pact', nextElectionYear: 2026, approvalRating: 48, parliamentSeats: { ruling: 98, opposition: 90 }, rulerName: 'Gustavo Petro', rulerTitle: 'President', rulerAge: 65 },
  peru: { governmentType: 'presidential_republic', rulingPartyName: 'National Coalition', nextElectionYear: 2026, approvalRating: 44, parliamentSeats: { ruling: 72, opposition: 58 }, rulerName: 'Dina Boluarte', rulerTitle: 'President', rulerAge: 63 },
  chile: { governmentType: 'presidential_republic', rulingPartyName: 'Frente Amplio', nextElectionYear: 2029, approvalRating: 50, parliamentSeats: { ruling: 81, opposition: 74 }, rulerName: 'Gabriel Boric', rulerTitle: 'President', rulerAge: 39 },

  // All ~106 additional sovereign nations
  ...Object.fromEntries(
    MODERN_NATION_SEEDS.map((n) => [
      n.id,
      {
        governmentType: n.gov,
        rulingPartyName: n.party,
        nextElectionYear: n.elec,
        approvalRating: 56,
        parliamentSeats:
          n.gov === 'absolute_monarchy'
            ? undefined
            : n.gov === 'one_party_state'
              ? { ruling: 200, opposition: 0 }
              : { ruling: 118, opposition: 82 },
        rulerName: n.ruler,
        rulerTitle: n.title,
        rulerAge: n.age,
        portraitKey: n.portraitKey,
      } satisfies ModernGovProfile,
    ])
  ),
};

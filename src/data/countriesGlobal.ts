// ============================================================================
// Rulers & Ruin (1337–2500+) — Global Playable Nations Catalog (~92 Nations)
// Covers all 6 continents & all 7 Start Dates (1337..2026) with authentic
// pastel-heraldic colors, flags, rulers, estates, societal values & fleets.
// ============================================================================

import { SOCIETAL_VALUES } from '../shared/constants';
import type {
  AgeFocus,
  Army,
  CabinetSlot,
  Country,
  CountryFlag,
  CountryRank,
  CountryType,
  EstateId,
  EstateState,
  FlagEmblem,
  FlagPattern,
  FlagSpec,
  GovernmentType,
  MonthlyBalance,
  Navy,
  Regiment,
  Ruler,
  ShipGroup,
  SocietalValueId,
  SocietalValueState,
  StartDateId,
  UnitType,
} from '../shared/types';

import {
  CORE_COUNTRY_FLAGS,
  MODERN_2026_COUNTRY_LIST,
  MODERN_GOV_2026,
} from './modernCountries2026';

export interface GlobalCountryDef {
  id: string;
  name: string;
  adjective: string;
  tag: string;
  countryType?: CountryType;
  rank: CountryRank;
  color: string;
  flag: CountryFlag;
  iso2?: string;
  flagSpec?: FlagSpec;
  capitalLocationId: string;
  primaryCultureId: string;
  acceptedCultureIds?: string[];
  religionId: string;
  description: string;
  ruler: Omit<Ruler, 'id' | 'cultureId' | 'religionId'>;
  treasury: number;
  crownPower?: number;
  prestige?: number;
  societalBias?: Partial<Record<SocietalValueId, number>>;
  ageFocus?: AgeFocus;
  army?: { inf: number; cav: number; art?: number; modern?: UnitType; general?: string };
  navy?: { heavy?: number; light?: number; galley?: number; transport?: number; seaZoneId: string };
}

function F(
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  emblem: FlagEmblem,
  pattern: FlagPattern
): CountryFlag {
  return { primaryColor, secondaryColor, accentColor, emblem, pattern };
}

function C(
  id: string,
  name: string,
  adjective: string,
  tag: string,
  rank: CountryRank,
  color: string,
  flag: CountryFlag,
  capitalLocationId: string,
  primaryCultureId: string,
  religionId: string,
  rulerName: string,
  dynasty: string,
  title: string,
  description: string,
  extra: Partial<GlobalCountryDef> = {}
): GlobalCountryDef {
  const seed = id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 13, 100) % 900 + 100;
  return {
    id,
    name,
    adjective,
    tag,
    rank,
    color,
    flag,
    capitalLocationId,
    primaryCultureId,
    religionId,
    description,
    ruler: extra.ruler ?? {
      name: rulerName,
      dynasty,
      title,
      admin: 68 + (seed % 18),
      diplo: 66 + ((seed * 3) % 18),
      mil: 68 + ((seed * 7) % 18),
      age: 30 + (seed % 26),
      portraitSeed: seed,
      traits: ['Statesman'],
    },
    treasury: extra.treasury ?? 220,
    countryType: extra.countryType ?? 'settled',
    acceptedCultureIds: extra.acceptedCultureIds,
    crownPower: extra.crownPower ?? 36,
    prestige: extra.prestige ?? 28,
    societalBias: extra.societalBias,
    ageFocus: extra.ageFocus ?? 'admin',
    army: extra.army ?? { inf: 4, cav: 2 },
    navy: extra.navy,
  };
}

// ============================================================================
// Master Global Nation Catalog (~92 Nations Spanning 1337 -> 2026)
// ============================================================================
export const GLOBAL_COUNTRY_LIST: GlobalCountryDef[] = [
  // ==================== EUROPE ====================
  C('france', 'France', 'French', 'FRA', 'kingdom', '#5a8fd6', F('#3b6cb7', '#f5d259', '#ffffff', 'fleur', 'solid'), 'paris', 'french', 'catholic', 'Philip VI', 'de Valois', 'King', 'The jewel of Western Europe — from Valois chivalry and Napoleonic corps to modern orbital ambition.', { acceptedCultureIds: ['occitan', 'breton'], treasury: 340, prestige: 44, ageFocus: 'mil', army: { inf: 8, cav: 4, general: 'Constable Raoul' }, navy: { heavy: 2, light: 4, transport: 4, seaZoneId: 'sea_channel' } }),
  C('england', 'England', 'English', 'ENG', 'kingdom', '#e06363', F('#d14949', '#f5c74c', '#ffffff', 'lion', 'quarters'), 'london', 'english', 'catholic', 'Edward III', 'Plantagenet', 'King', 'Island monarchy of longbowmen, wool cogs, and bold continental claims.', { acceptedCultureIds: ['welsh'], treasury: 310, prestige: 40, ageFocus: 'mil', army: { inf: 7, cav: 3, general: 'Edward III' }, navy: { heavy: 4, light: 5, transport: 6, seaZoneId: 'sea_channel' } }),
  C('great_britain', 'United Kingdom', 'British', 'GBR', 'empire', '#dc5964', F('#2b4c8c', '#d14949', '#ffffff', 'crown', 'cross'), 'london', 'english', 'protestant', 'George III', 'Hanover', 'Monarch', 'Global maritime empire and industrial pioneer ruling the waves from London.', { acceptedCultureIds: ['scottish', 'welsh', 'irish'], treasury: 520, prestige: 56, ageFocus: 'diplo', army: { inf: 9, cav: 3, art: 3 }, navy: { heavy: 8, light: 8, transport: 8, seaZoneId: 'sea_channel' } }),
  C('scotland', 'Scotland', 'Scottish', 'SCO', 'kingdom', '#e6b84c', F('#4682b4', '#ffffff', '#f2c84b', 'lion', 'saltire'), 'edinburgh', 'scottish', 'catholic', 'David II', 'Bruce', 'King', 'Proud northern kingdom guarding the Highlands and the Auld Alliance.', { treasury: 140, navy: { light: 2, transport: 2, seaZoneId: 'sea_north_n' } }),
  C('ireland', 'Ireland', 'Irish', 'IRE', 'kingdom', '#6ec47e', F('#3d9959', '#f2c84b', '#ffffff', 'crown', 'solid'), 'dublin', 'irish', 'catholic', 'Aedh Remhar', 'Ó Néill', 'High King', 'Emerald Isle of Gaelic earldoms, scholars, and Atlantic harbors.', { treasury: 125, navy: { light: 2, transport: 2, seaZoneId: 'sea_irish' } }),
  C('castile', 'Castile', 'Castilian', 'CAS', 'kingdom', '#e8c454', F('#d94b4b', '#f5c74c', '#ffffff', 'castle', 'quarters'), 'toledo', 'castilian', 'catholic', 'Alfonso XI', 'de Ivrea', 'King', 'Mighty Iberian heartland of steel, merino wool, and Reconquista knights.', { acceptedCultureIds: ['basque'], treasury: 290, ageFocus: 'mil', army: { inf: 7, cav: 3 }, navy: { heavy: 2, light: 4, transport: 4, seaZoneId: 'sea_iberia_w' } }),
  C('aragon', 'Aragon', 'Aragonese', 'ARA', 'kingdom', '#d96c59', F('#f2c84b', '#d9483b', '#ffffff', 'crown', 'stripe'), 'barcelona', 'catalan', 'catholic', 'Peter IV', 'de Barcelona', 'King', 'Mediterranean crown linking Barcelona, Valencia, Sardinia, and Sicily.', { acceptedCultureIds: ['castilian', 'sicilian'], treasury: 250, navy: { heavy: 2, galley: 6, transport: 4, seaZoneId: 'sea_balearic' } }),
  C('spain', 'Spain', 'Spanish', 'SPA', 'empire', '#f0c442', F('#d9483b', '#f2c84b', '#ffffff', 'crown', 'stripe'), 'toledo', 'castilian', 'catholic', 'Ferdinand & Isabella', 'Trastámara', 'Sovereigns', 'United Iberian crown launching oceanic voyages across the Americas and Pacific.', { acceptedCultureIds: ['catalan', 'basque'], treasury: 440, prestige: 52, ageFocus: 'diplo', army: { inf: 8, cav: 3, art: 2 }, navy: { heavy: 6, light: 6, transport: 8, seaZoneId: 'sea_iberia_w' } }),
  C('portugal', 'Portugal', 'Portuguese', 'POR', 'kingdom', '#5eb07a', F('#4ca86c', '#ffffff', '#3b6cb7', 'cross', 'solid'), 'lisboa', 'portuguese', 'catholic', 'Afonso IV', 'de Borgonha', 'King', 'Atlantic navigators charting Africa, Brazil, and the spice routes of India.', { treasury: 240, ageFocus: 'diplo', navy: { heavy: 3, light: 6, transport: 5, seaZoneId: 'sea_iberia_w' } }),
  C('granada', 'Granada', 'Granadan', 'GRA', 'duchy', '#88c994', F('#c94b4b', '#f2d06b', '#4fa866', 'crescent', 'bicolor_v'), 'granada', 'andalusian', 'sunni', 'Yusuf I', 'Nasrid', 'Sultan', 'Alhambra’s sunlit emirate of silk looms and Sierra Nevada citadels.', { treasury: 170 }),
  C('flanders', 'Flanders', 'Flemish', 'FLA', 'county', '#f0c451', F('#f2c84b', '#2b2b2b', '#d94c4c', 'lion', 'solid'), 'bruges', 'flemish', 'catholic', 'Louis I', 'de Dampierre', 'Count', 'Cloth-weaving powerhouse of Bruges and Antwerp.', { treasury: 250, navy: { light: 3, transport: 2, seaZoneId: 'sea_north_s' } }),
  C('holland', 'Holland', 'Dutch', 'HOL', 'county', '#ed974c', F('#eb8634', '#f7f5f0', '#3d7ac9', 'lion', 'stripe'), 'amsterdam', 'dutch', 'catholic', 'William IV', 'Avesnes', 'Count', 'Windmill-dotted polders and North Sea herring fleets.', { treasury: 210, navy: { light: 4, transport: 3, seaZoneId: 'sea_north_s' } }),
  C('netherlands', 'Netherlands', 'Dutch', 'NED', 'kingdom', '#f29438', F('#eb8634', '#ffffff', '#3b6cb7', 'lion', 'stripe'), 'amsterdam', 'dutch', 'protestant', 'Maurice', 'of Orange', 'Stadtholder', 'Global maritime trading republic connecting Amsterdam to the Spice Islands.', { acceptedCultureIds: ['flemish'], treasury: 420, prestige: 42, ageFocus: 'diplo', navy: { heavy: 5, light: 8, transport: 6, seaZoneId: 'sea_north_s' } }),
  C('burgundy', 'Burgundy', 'Burgundian', 'BUR', 'duchy', '#a8475c', F('#8c2d42', '#f2c84b', '#4d7ac9', 'cross', 'saltire'), 'dijon', 'french', 'catholic', 'Odo IV', 'Capet-Burgundy', 'Duke', 'Splendid vineyards and proud knightly courts between France and the Rhine.', { treasury: 195 }),
  C('bavaria', 'Bavaria', 'Bavarian', 'BAV', 'empire', '#73b3e6', F('#5299d9', '#ffffff', '#f2c84b', 'eagle', 'quarters'), 'munich', 'bavarian', 'catholic', 'Louis IV', 'von Wittelsbach', 'Emperor', 'Imperial Wittelsbach realm bridging the Danube and Rhine.', { acceptedCultureIds: ['swabian', 'rhenish'], treasury: 265, prestige: 44 }),
  C('bohemia', 'Bohemia', 'Bohemian', 'BOH', 'kingdom', '#c9a66b', F('#d14b4b', '#ffffff', '#f2c84b', 'lion', 'bicolor_h'), 'prague', 'czech', 'catholic', 'John I', 'of Luxembourg', 'King', 'Silver-rich jewel of Central Europe and premier HRE Electorate.', { acceptedCultureIds: ['polish'], treasury: 280, prestige: 40 }),
  C('austria', 'Austria', 'Austrian', 'HAB', 'empire', '#e8e4dc', F('#d94848', '#ffffff', '#f2c84b', 'eagle', 'stripe'), 'vienna', 'austrian', 'catholic', 'Albert II', 'von Habsburg', 'Archduke', 'Habsburg Danube powerhouse uniting Alps, Bohemia, and Hungary through diplomacy.', { acceptedCultureIds: ['czech', 'hungarian'], treasury: 300, prestige: 44 }),
  C('austria_hungary', 'Austria-Hungary', 'Austro-Hungarian', 'AUH', 'empire', '#ded5c5', F('#d94848', '#ffffff', '#4fa866', 'eagle', 'bicolor_h'), 'vienna', 'austrian', 'catholic', 'Franz Joseph I', 'Habsburg-Lorraine', 'Emperor', 'Dual Monarchy spanning Vienna, Prague, Budapest, and the Adriatic.', { acceptedCultureIds: ['hungarian', 'czech', 'serbian'], treasury: 440, army: { inf: 9, cav: 3, art: 3 } }),
  C('brandenburg', 'Brandenburg', 'Brandenburgian', 'BRA', 'duchy', '#8c7e73', F('#ffffff', '#d14949', '#f2c84b', 'eagle', 'solid'), 'berlin', 'saxon', 'catholic', 'Louis V', 'von Wittelsbach', 'Margrave', 'Northern HRE Elector forging disciplined legions on the Elbe.', { treasury: 175 }),
  C('prussia', 'Prussia', 'Prussian', 'PRU', 'kingdom', '#6e7a8c', F('#2b2b2b', '#ffffff', '#f2c84b', 'eagle', 'stripe'), 'berlin', 'saxon', 'protestant', 'Frederick William II', 'Hohenzollern', 'King', 'Iron-disciplined military kingdom rising across Northern Germany.', { acceptedCultureIds: ['rhenish', 'bavarian'], treasury: 360, ageFocus: 'mil', army: { inf: 8, cav: 3, art: 3 } }),
  C('germany', 'Germany', 'German', 'GER', 'empire', '#788494', F('#2b2b2b', '#d94848', '#f2c84b', 'eagle', 'stripe'), 'berlin', 'saxon', 'protestant', 'Wilhelm II', 'Hohenzollern', 'Kaiser', 'Industrial engineering titan at the heart of Europe.', { acceptedCultureIds: ['bavarian', 'rhenish', 'swabian'], treasury: 540, prestige: 52, ageFocus: 'admin', army: { inf: 10, cav: 2, art: 4 }, navy: { heavy: 5, light: 6, transport: 4, seaZoneId: 'sea_north_s' } }),
  C('saxony', 'Saxony', 'Saxon', 'SAX', 'duchy', '#b8b068', F('#2d2d2d', '#f2c84b', '#4fa866', 'crown', 'stripe'), 'dresden', 'saxon', 'catholic', 'Rudolf I', 'Ascania', 'Elector', 'Silver mines, guilds, and scholarly towns of Central Germany.', { treasury: 195 }),
  C('hanseatic_league', 'Hanseatic League', 'Hanseatic', 'HSA', 'duchy', '#7ac49a', F('#ffffff', '#d94848', '#f2c84b', 'ship', 'bicolor_h'), 'lubeck', 'saxon', 'catholic', 'Hinrich Pleskow', 'Rat der Hanse', 'Bürgermeister', 'Extraterritorial league of northern merchant towns commanding Baltic commerce.', { countryType: 'extraterritorial', treasury: 340, ageFocus: 'diplo', navy: { heavy: 2, light: 7, transport: 4, seaZoneId: 'sea_baltic_s' } }),
  C('switzerland', 'Switzerland', 'Swiss', 'SWI', 'duchy', '#e06969', F('#d94545', '#ffffff', '#f2c84b', 'cross', 'cross'), 'zurich', 'swabian', 'catholic', 'Rudolf Brun', 'Tagsatzung', 'Chancellor', 'Snow-crowned Alpine confederacy famed for neutrality, banks, and halberdiers.', { acceptedCultureIds: ['french', 'lombard'], treasury: 230 }),
  C('venice', 'Venice', 'Venetian', 'VEN', 'kingdom', '#4ec4c4', F('#c94444', '#f2c84b', '#4ec4c4', 'lion', 'solid'), 'venice', 'venetian', 'catholic', 'Francesco Dandolo', 'Dandolo', 'Doge', 'La Serenissima — Adriatic maritime republic of glass, spices, and galleys.', { acceptedCultureIds: ['greek'], treasury: 360, prestige: 46, ageFocus: 'diplo', navy: { heavy: 3, light: 5, galley: 9, transport: 5, seaZoneId: 'sea_adriatic' } }),
  C('genoa', 'Genoa', 'Genoese', 'GEN', 'duchy', '#e8d482', F('#ffffff', '#d94848', '#f2c84b', 'cross', 'cross'), 'genoa', 'lombard', 'catholic', 'Raffaele Doria', 'Doria', 'Doge', 'Ligurian naval bankers linking Italy to Corsica and the Mediterranean.', { treasury: 290, navy: { heavy: 2, galley: 7, transport: 4, seaZoneId: 'sea_tyrrhenian' } }),
  C('milan', 'Milan', 'Milanese', 'MLO', 'duchy', '#b078c9', F('#ffffff', '#5299d9', '#d94848', 'dragon', 'quarters'), 'milan', 'lombard', 'catholic', 'Azzone Visconti', 'Visconti', 'Duke', 'Armory and industrial powerhouse of Northern Italy.', { treasury: 270 }),
  C('florence', 'Florence', 'Florentine', 'FLO', 'duchy', '#d95b5b', F('#ffffff', '#d94545', '#f2c84b', 'fleur', 'solid'), 'florence', 'tuscan', 'catholic', 'Signoria', 'Medici-Peruzzi', 'Gonfaloniere', 'Cradle of European banking and the radiant Italian Renaissance.', { treasury: 320 }),
  C('papal_states', 'Papal States', 'Papal', 'PAP', 'kingdom', '#f2e8b3', F('#f5e48e', '#ffffff', '#d4a13c', 'keys', 'bicolor_v'), 'rome', 'tuscan', 'catholic', 'Benedict XII', 'Curia', 'Pope', 'Spiritual heart of Catholic Christendom seated in eternal Rome.', { treasury: 310, prestige: 52 }),
  C('naples', 'Naples', 'Neapolitan', 'NAP', 'kingdom', '#9c78c9', F('#4674c9', '#f2c84b', '#d94848', 'fleur', 'solid'), 'naples', 'neapolitan', 'catholic', 'Robert I', 'd’Anjou', 'King', 'Sun-kissed kingdom of Southern Italy and Provence.', { acceptedCultureIds: ['occitan'], treasury: 235, navy: { galley: 6, transport: 3, seaZoneId: 'sea_tyrrhenian' } }),
  C('italy', 'Italy', 'Italian', 'ITA', 'kingdom', '#68b878', F('#4fa866', '#ffffff', '#d94848', 'crown', 'bicolor_v'), 'rome', 'tuscan', 'catholic', 'Victor Emmanuel III', 'Savoy', 'King', 'Unified Mediterranean peninsula uniting Renaissance artistry with modern industry.', { acceptedCultureIds: ['lombard', 'venetian', 'neapolitan', 'sicilian'], treasury: 410, navy: { heavy: 4, light: 6, transport: 5, seaZoneId: 'sea_tyrrhenian' } }),
  C('denmark', 'Denmark', 'Danish', 'DAN', 'kingdom', '#d96c78', F('#d14545', '#ffffff', '#f2c84b', 'cross', 'cross'), 'copenhagen', 'danish', 'catholic', 'Valdemar IV', 'Estridsen', 'King', 'Guardian of the Baltic Sound and Nordic sea lanes.', { treasury: 205, navy: { heavy: 2, light: 5, transport: 4, seaZoneId: 'sea_danish_straits' } }),
  C('sweden', 'Sweden', 'Swedish', 'SWE', 'kingdom', '#4c8cd9', F('#3b7ac9', '#f2c84b', '#ffffff', 'crown', 'cross'), 'stockholm', 'swedish', 'catholic', 'Magnus IV', 'Bjälbo', 'King', 'Iron-rich Nordic powerhouse projecting influence across the Baltic.', { treasury: 235, navy: { heavy: 2, light: 4, transport: 4, seaZoneId: 'sea_baltic_s' } }),
  C('norway', 'Norway', 'Norwegian', 'NOR', 'kingdom', '#7aa8d9', F('#c94444', '#f2c84b', '#3b6cb7', 'lion', 'cross'), 'oslo', 'norwegian', 'catholic', 'Magnus VII', 'Bjälbo', 'King', 'Fjord-carved Atlantic kingdom stretching to Iceland and Greenland.', { treasury: 180, navy: { light: 5, transport: 4, seaZoneId: 'sea_norwegian' } }),
  C('poland', 'Poland', 'Polish', 'POL', 'kingdom', '#e0728f', F('#d94b5e', '#ffffff', '#f2c84b', 'eagle', 'bicolor_h'), 'krakow', 'polish', 'catholic', 'Casimir III', 'Piast', 'King', 'Realm of stone towns, winged hussars, and bustling Vistula trade.', { treasury: 280, army: { inf: 5, cav: 4 } }),
  C('teutonic_order', 'Teutonic Order', 'Teutonic', 'TEU', 'duchy', '#c9c6bf', F('#f7f5f0', '#2b2b2b', '#f2c84b', 'cross', 'cross'), 'gdansk', 'saxon', 'catholic', 'Dietrich von Altenburg', 'Hochmeister', 'Grand Master', 'Monastic crusading order holding Baltic brick fortresses from Danzig to Reval.', { countryType: 'extraterritorial', treasury: 235, army: { inf: 4, cav: 3 }, navy: { light: 3, transport: 2, seaZoneId: 'sea_baltic_s' } }),
  C('lithuania', 'Lithuania', 'Lithuanian', 'LIT', 'kingdom', '#b56e94', F('#a83b4c', '#f2c84b', '#ffffff', 'horse', 'solid'), 'wilno', 'lithuanian', 'romuva', 'Gediminas', 'Gediminid', 'Grand Duke', 'Grand Duchy spanning the Baltic forests down to Kiev.', { acceptedCultureIds: ['russian'], treasury: 245, army: { inf: 5, cav: 4 } }),
  C('novgorod', 'Novgorod', 'Novgorodian', 'NOV', 'duchy', '#7ac47e', F('#ffffff', '#4a8cd4', '#d94848', 'bear', 'bicolor_h'), 'novgorod', 'russian', 'orthodox', 'Feodor Danilovich', 'Veche', 'Posadnik', 'Northern fur-trading republic reaching the Arctic White Sea.', { treasury: 240 }),
  C('muscovy', 'Muscovy', 'Muscovite', 'MOS', 'duchy', '#d99e63', F('#c94848', '#f2c84b', '#4fa866', 'horse', 'solid'), 'moskva', 'russian', 'orthodox', 'Ivan I Kalita', 'Rurikid', 'Grand Prince', 'Rising center of the Rus lands gathering wealth and territory around Moscow.', { treasury: 285, army: { inf: 6, cav: 3 } }),
  C('russia', 'Russia', 'Russian', 'RUS', 'empire', '#4f9c63', F('#ffffff', '#3b6cb7', '#d94848', 'eagle', 'stripe'), 'moskva', 'russian', 'orthodox', 'Ivan III / Tsar', 'Romanov', 'Tsar', 'Transcontinental Eurasian giant spanning from the Baltic to the Pacific.', { acceptedCultureIds: ['tatar', 'ukrainian'], treasury: 480, prestige: 48, army: { inf: 11, cav: 4, art: 3 }, navy: { heavy: 3, light: 5, transport: 4, seaZoneId: 'sea_baltic_n' } }),
  C('ukraine', 'Ukraine', 'Ukrainian', 'UKR', 'kingdom', '#f2cf4e', F('#3b7ac9', '#f2cf4e', '#ffffff', 'star', 'bicolor_h'), 'kiev', 'ukrainian', 'orthodox', 'Volodymyr', 'Kyivan', 'President', 'Breadbasket republic of the Dnieper steppe and Black Sea ports.', { treasury: 320 }),
  C('golden_horde', 'Golden Horde', 'Tatar', 'GLH', 'empire', '#d9b25f', F('#d4a33b', '#2b2b2b', '#c94848', 'crescent', 'solid'), 'sarai', 'tatar', 'sunni', 'Uzbeg Khan', 'Jochid', 'Khan', 'Mighty army-based steppe khanate stretching from Crimea to the Kazakh steppes.', { countryType: 'army_based', treasury: 315, prestige: 46, army: { inf: 3, cav: 9 } }),
  C('hungary', 'Hungary', 'Hungarian', 'HUN', 'kingdom', '#c46c5c', F('#c94848', '#ffffff', '#4fa866', 'cross', 'stripe'), 'buda', 'hungarian', 'catholic', 'Charles I', 'Anjou-Hungary', 'King', 'Gold-minting Danube kingdom guarding the Carpathian basin.', { treasury: 285, army: { inf: 5, cav: 4 } }),
  C('serbia', 'Serbia', 'Serbian', 'SER', 'kingdom', '#c9786c', F('#c94848', '#ffffff', '#f2c84b', 'eagle', 'solid'), 'belgrade', 'serbian', 'orthodox', 'Stefan Dušan', 'Nemanjić', 'King', 'Surging Balkan realm of mountain fortresses and silver mines.', { treasury: 210 }),
  C('bulgaria', 'Bulgaria', 'Bulgarian', 'BUL', 'empire', '#7eb878', F('#52995c', '#f2c84b', '#c94848', 'lion', 'solid'), 'tarnovo', 'bulgarian', 'orthodox', 'Ivan Alexander', 'Sratsimir', 'Tsar', 'Danubian realm linking the Black Sea coast and Carpathian passes.', { acceptedCultureIds: ['romanian'], treasury: 195 }),
  C('byzantium', 'Byzantium', 'Byzantine', 'BYZ', 'empire', '#9e5cb8', F('#8c2d6b', '#f2c84b', '#ffffff', 'eagle', 'cross'), 'constantinople', 'greek', 'orthodox', 'Andronikos III', 'Palaiologos', 'Basileus', 'Heir to Rome standing behind the golden domes and triple walls of Konstantinopolis.', { treasury: 245, prestige: 52, navy: { heavy: 1, galley: 6, transport: 3, seaZoneId: 'sea_marmara' } }),

  // ==================== MIDDLE EAST & ASIA ====================
  C('ottomans', 'Ottoman Empire', 'Ottoman', 'TUR', 'empire', '#6ec47e', F('#c94444', '#f2c84b', '#ffffff', 'crescent', 'solid'), 'bursa', 'turkish', 'sunni', 'Orhan I', 'Osmanoglu', 'Sultan', 'Ambitious Anatolian powerhouse expanding across three continents.', { acceptedCultureIds: ['greek', 'levantine_arabic'], treasury: 320, prestige: 42, ageFocus: 'mil', army: { inf: 8, cav: 4 }, navy: { galley: 7, light: 3, transport: 4, seaZoneId: 'sea_marmara' } }),
  C('turkey', 'Turkey', 'Turkish', 'TRK', 'kingdom', '#e05858', F('#d93b3b', '#ffffff', '#f2c84b', 'crescent', 'solid'), 'ankara', 'turkish', 'sunni', 'Republic Council', 'Anatolia', 'President', 'Modern Anatolian crossroads bridging Europe, the Black Sea, and the Levant.', { treasury: 390, navy: { heavy: 3, light: 5, transport: 4, seaZoneId: 'sea_aegean' } }),
  C('israel', 'Israel', 'Israeli', 'ISR', 'kingdom', '#4b8be0', F('#ffffff', '#3b7ac9', '#3b7ac9', 'star', 'stripe'), 'tel_aviv', 'israeli', 'jewish', 'Benjamin Netanyahu', 'Israel', 'Prime Minister', 'High-tech Levantine democracy with elite armored & air forces, cyber prowess, and strategic deterrence.', { acceptedCultureIds: ['levantine_arabic'], treasury: 440, prestige: 48, ageFocus: 'mil', army: { inf: 6, cav: 4, art: 3, general: 'IDF Chief of Staff' }, navy: { light: 4, transport: 2, seaZoneId: 'sea_levant' } }),
  C('persia', 'Persia', 'Persian', 'PER', 'empire', '#5cb894', F('#3d9973', '#f2c84b', '#ffffff', 'sun', 'solid'), 'tabriz', 'persian', 'shia', 'Hasan Kuchak', 'Safavid-Chobanid', 'Shah', 'Silk Road highland empire of poetry, Isfahan domes, and swift cavalry.', { acceptedCultureIds: ['levantine_arabic', 'armenian'], treasury: 290, army: { inf: 5, cav: 5 } }),
  C('timurids', 'Timurid Empire', 'Timurid', 'TIM', 'empire', '#c94c4c', F('#2b2b2b', '#c94c4c', '#f2c84b', 'star', 'solid'), 'samarkand', 'tatar', 'sunni', 'Shah Rukh', 'Timurid', 'Emir', 'Glittering Renaissance of Samarkand and Herat commanding Persia and Central Asia.', { acceptedCultureIds: ['persian'], treasury: 360, army: { inf: 5, cav: 7 } }),
  C('iran', 'Iran', 'Iranian', 'IRN', 'kingdom', '#8d5fc4', F('#4fa866', '#ffffff', '#d94848', 'sun', 'stripe'), 'tehran', 'persian', 'shia', 'Tehran Council', 'Iran', 'Leader', 'Resource-rich Iranian plateau connecting the Persian Gulf and Caspian Sea.', { treasury: 360 }),
  C('saudi_arabia', 'Saudi Arabia', 'Saudi', 'SAU', 'kingdom', '#48a864', F('#3b9454', '#ffffff', '#f2c84b', 'crescent', 'solid'), 'riyadh', 'levantine_arabic', 'sunni', 'House of Saud', 'Al Saud', 'King', 'Custodian of the Arabian Peninsula and giant of global energy.', { treasury: 440 }),
  C('delhi', 'Delhi Sultanate', 'Delhi', 'DLH', 'empire', '#84ba68', F('#4fa866', '#f2c84b', '#ffffff', 'crescent', 'solid'), 'delhi', 'hindustani', 'sunni', 'Muhammad bin Tughluq', 'Tughluq', 'Sultan', 'Immense Indo-Gangetic sultanate spanning Punjab, Hindustan, and the Deccan.', { acceptedCultureIds: ['marathi', 'bengali'], treasury: 380, prestige: 42, army: { inf: 8, cav: 5 } }),
  C('mughals', 'Mughal Empire', 'Mughal', 'MUG', 'empire', '#4ea876', F('#3b8c5c', '#f2c84b', '#d94848', 'sun', 'solid'), 'delhi', 'hindustani', 'sunni', 'Babur / Akbar', 'Timurid-Mughal', 'Padishah', 'Dazzling gunpowder empire uniting Hindustan’s riches and monumental architecture.', { acceptedCultureIds: ['persian', 'bengali', 'marathi'], treasury: 480, prestige: 52, army: { inf: 10, cav: 5, art: 2 } }),
  C('maratha', 'Maratha Confederacy', 'Maratha', 'MAR', 'empire', '#f08e42', F('#eb7e2f', '#f2c84b', '#ffffff', 'sun', 'solid'), 'pune', 'marathi', 'hindu', 'Peshwa Madhavrao', 'Maratha', 'Peshwa', 'Swift Deccan cavalry confederacy challenging imperial rule across India.', { acceptedCultureIds: ['hindustani'], treasury: 350, army: { inf: 6, cav: 6 } }),
  C('vijayanagara', 'Vijayanagara', 'Vijayanagaran', 'VIJ', 'kingdom', '#e8b648', F('#e6a83b', '#c94848', '#ffffff', 'sun', 'solid'), 'vijayanagara', 'tamil', 'hindu', 'Harihara I', 'Sangama', 'Maharaja', 'Spice-rich Southern Indian empire of granite temples and bustling Coromandel ports.', { acceptedCultureIds: ['telugu'], treasury: 320, navy: { light: 4, galley: 4, transport: 3, seaZoneId: 'sea_laccadive' } }),
  C('bengal', 'Bengal Sultanate', 'Bengali', 'BNG', 'kingdom', '#4cb89c', F('#3d9e85', '#ffffff', '#f2c84b', 'crescent', 'solid'), 'calcutta', 'bengali', 'sunni', 'Shamsuddin Ilyas', 'Ilyas Shahi', 'Sultan', 'Lush delta kingdom famed for muslin cloth, silk, and riverine trade.', { treasury: 300, navy: { light: 3, transport: 3, seaZoneId: 'sea_bengal' } }),
  C('india', 'India', 'Indian', 'IND', 'empire', '#f29848', F('#f08c38', '#ffffff', '#4fa866', 'sun', 'stripe'), 'delhi', 'hindustani', 'hindu', 'Union Parliament', 'Bharat', 'Prime Minister', 'Populous democratic giant and rising tech & space superpower of South Asia.', { acceptedCultureIds: ['bengali', 'marathi', 'tamil', 'telugu'], treasury: 560, prestige: 50, ageFocus: 'admin', army: { inf: 12, cav: 2, art: 3 }, navy: { heavy: 4, light: 6, transport: 5, seaZoneId: 'sea_arabian_e' } }),
  C('pakistan', 'Pakistan', 'Pakistani', 'PAK', 'kingdom', '#4fa86c', F('#3b8c56', '#ffffff', '#f2c84b', 'crescent', 'bicolor_v'), 'lahore', 'hindustani', 'sunni', 'Islamabad Assembly', 'Indus', 'Prime Minister', 'Indus Valley republic stretching from Karachi’s ports to the Karakoram peaks.', { treasury: 310 }),
  C('yuan', 'Great Yuan', 'Yuan', 'YUA', 'empire', '#d95959', F('#c93b3b', '#f2c84b', '#ffffff', 'dragon', 'solid'), 'beijing', 'han', 'buddhist', 'Toghon Temür', 'Borjigin', 'Khagan', 'Vast Mongol-Chinese empire ruling Dadu, Jiangnan’s silk cities, and the steppe.', { acceptedCultureIds: ['mongol', 'manchu', 'tibetan'], treasury: 460, prestige: 54, army: { inf: 9, cav: 6 }, navy: { heavy: 3, light: 5, transport: 5, seaZoneId: 'sea_yellow' } }),
  C('ming', 'Great Ming', 'Ming', 'MNG', 'empire', '#e07a52', F('#d9633b', '#f2c84b', '#ffffff', 'dragon', 'solid'), 'beijing', 'han', 'buddhist', 'Zhengtong', 'Zhu', 'Emperor', 'Prosperous celestial empire of porcelain, grand canals, and treasure fleets.', { treasury: 520, prestige: 56, army: { inf: 11, cav: 4 }, navy: { heavy: 5, light: 6, transport: 6, seaZoneId: 'sea_taiwan_strait' } }),
  C('qing', 'Great Qing', 'Qing', 'QNG', 'empire', '#f0c448', F('#f2c84b', '#3b6cb7', '#d94848', 'dragon', 'solid'), 'beijing', 'manchu', 'buddhist', 'Qianlong', 'Aisin Gioro', 'Emperor', 'Height of Imperial China uniting Manchuria, Tibet, Mongolia, and China proper.', { acceptedCultureIds: ['han', 'mongol', 'tibetan'], treasury: 540, prestige: 56, army: { inf: 11, cav: 5, art: 2 } }),
  C('china', 'China', 'Chinese', 'CHN', 'empire', '#e04e4e', F('#d93838', '#f2c84b', '#ffffff', 'star', 'solid'), 'beijing', 'han', 'buddhist', 'State Council', 'Zhonghua', 'Premier', 'Manufacturing, quantum-tech, and spacefaring titan of East Asia.', { acceptedCultureIds: ['manchu', 'tibetan', 'mongol'], treasury: 620, prestige: 58, ageFocus: 'admin', army: { inf: 12, cav: 2, art: 4 }, navy: { heavy: 6, light: 8, transport: 6, seaZoneId: 'sea_taiwan_strait' } }),
  C('taiwan', 'Taiwan', 'Taiwanese', 'TWN', 'kingdom', '#4cc4b0', F('#d94545', '#2b4c8c', '#ffffff', 'sun', 'quarters'), 'taiwan', 'han', 'buddhist', 'Lai Ching-te', 'Republic of China', 'President', 'Semiconductor fortress island guarding the first island chain and global silicon supply.', { treasury: 460, prestige: 44, ageFocus: 'admin', army: { inf: 6, cav: 3, art: 2 }, navy: { light: 5, transport: 3, seaZoneId: 'sea_taiwan_strait' } }),
  C('korea', 'Korea', 'Korean', 'KOR', 'kingdom', '#5c94d9', F('#467cc9', '#ffffff', '#d94848', 'sun', 'solid'), 'seoul', 'korean', 'buddhist', 'Chungsuk / Sejong', 'Wang-Yi', 'King', 'Scholarly peninsula realm renowned for printing, turtle ships, and resilience.', { treasury: 250, navy: { heavy: 2, light: 4, transport: 3, seaZoneId: 'sea_yellow' } }),
  C('north_korea', 'North Korea', 'North Korean', 'PRK', 'kingdom', '#b84452', F('#d93b3b', '#3b6cb7', '#ffffff', 'star', 'stripe'), 'pyongyang', 'korean', 'buddhist', 'Kim Jong Un', 'Pyongyang', 'Supreme Leader', 'Heavily fortified nuclear garrison state on the northern Korean Peninsula.', { treasury: 220, prestige: 30, ageFocus: 'mil', army: { inf: 8, cav: 3, art: 3 }, navy: { light: 3, transport: 2, seaZoneId: 'sea_yellow' } }),
  C('south_korea', 'South Korea', 'South Korean', 'ROK', 'kingdom', '#62a4eb', F('#ffffff', '#3b7ac9', '#d94848', 'sun', 'solid'), 'seoul', 'korean', 'buddhist', 'National Assembly', 'Hanguk', 'President', 'High-tech semiconductor, robotics, and cultural powerhouse on the Pacific Rim.', { treasury: 440, prestige: 44, ageFocus: 'admin', navy: { heavy: 3, light: 6, transport: 4, seaZoneId: 'sea_japan' } }),
  C('japan', 'Japan', 'Japanese', 'JPN', 'empire', '#e8829e', F('#ffffff', '#d94555', '#f2c84b', 'sun', 'solid'), 'kyoto', 'japanese', 'shinto', 'Ashikaga Takauji', 'Ashikaga', 'Shogun', 'Island empire of samurai honor, bustling ports, and futuristic robotics.', { treasury: 360, prestige: 46, ageFocus: 'mil', army: { inf: 7, cav: 3 }, navy: { heavy: 4, light: 6, transport: 6, seaZoneId: 'sea_japan_e' } }),
  C('khmer', 'Khmer & Siam', 'Khmer', 'KHM', 'kingdom', '#68b88a', F('#4ea373', '#f2c84b', '#ffffff', 'castle', 'solid'), 'angkor', 'khmer', 'buddhist', 'Jayavarman IX', 'Angkor', 'Devaraja', 'Temple-crowned Indochinese realm spanning the Mekong and Chao Phraya deltas.', { acceptedCultureIds: ['vietnamese'], treasury: 250 }),
  C('siam', 'Thailand', 'Thai', 'SIA', 'kingdom', '#a46ec9', F('#d94848', '#ffffff', '#3b6cb7', 'crown', 'stripe'), 'bangkok', 'khmer', 'buddhist', 'Chakri', 'Chakri', 'King', 'Prosperous Gulf of Siam kingdom bridging India and the South China Sea.', { treasury: 320 }),
  C('vietnam', 'Vietnam', 'Vietnamese', 'VIE', 'kingdom', '#e0a843', F('#d94545', '#f2c84b', '#ffffff', 'star', 'solid'), 'hanoi', 'vietnamese', 'buddhist', 'Hanoi Assembly', 'Dai Viet', 'President', 'Resilient coastal nation spanning the Red River and Mekong deltas.', { treasury: 310 }),
  C('majapahit', 'Majapahit', 'Javanese', 'MAJ', 'empire', '#e07a68', F('#d94b4b', '#ffffff', '#f2c84b', 'sun', 'stripe'), 'majapahit', 'malay', 'hindu', 'Tribhuwana', 'Rajasa', 'Rani', 'Thalassocratic Spice Island empire commanding Java, Sumatra, Malaya, and Borneo.', { treasury: 310, prestige: 38, navy: { heavy: 2, light: 6, galley: 6, transport: 6, seaZoneId: 'sea_java' } }),
  C('indonesia', 'Indonesia', 'Indonesian', 'IDN', 'kingdom', '#e0635c', F('#d94545', '#ffffff', '#f2c84b', 'star', 'bicolor_h'), 'jakarta', 'malay', 'sunni', 'Archipelago Assembly', 'Nusantara', 'President', 'Vibrant equatorial archipelago straddling the Indian and Pacific Oceans.', { treasury: 390, navy: { heavy: 2, light: 6, transport: 6, seaZoneId: 'sea_java' } }),
  C('philippines', 'Philippines', 'Filipino', 'PHI', 'kingdom', '#528cd9', F('#3b6cb7', '#d94848', '#f2c84b', 'sun', 'bicolor_h'), 'manila', 'malay', 'catholic', 'Manila Congress', 'Maharlika', 'President', 'Pacific island republic connecting Southeast Asia to the open ocean.', { treasury: 300, navy: { light: 4, transport: 4, seaZoneId: 'sea_philippine' } }),

  // ==================== AFRICA ====================
  C('mamluks', 'Mamluk Sultanate', 'Mamluk', 'MAM', 'empire', '#e8c978', F('#e0b543', '#ffffff', '#4fa866', 'crescent', 'solid'), 'cairo', 'egyptian_arabic', 'sunni', 'Al-Nasir Muhammad', 'Bahri Mamluk', 'Sultan', 'Wealthy Nilotic empire of Cairo, Alexandria, Damascus, and the Red Sea spice lanes.', { acceptedCultureIds: ['levantine_arabic'], treasury: 380, prestige: 50, army: { inf: 6, cav: 6 }, navy: { galley: 6, light: 4, transport: 3, seaZoneId: 'sea_levant' } }),
  C('egypt', 'Egypt', 'Egyptian', 'EGY', 'kingdom', '#e0bd62', F('#d94848', '#ffffff', '#2b2b2b', 'eagle', 'stripe'), 'cairo', 'egyptian_arabic', 'sunni', 'Cairo Republic', 'Nile', 'President', 'Guardian of the Nile Delta and Suez maritime gateway.', { treasury: 360 }),
  C('morocco', 'Morocco', 'Moroccan', 'MOR', 'kingdom', '#d96c52', F('#c94438', '#f2c84b', '#4fa866', 'star', 'solid'), 'fez', 'maghrebi_arabic', 'sunni', 'Abu al-Hasan Ali', 'Marinid', 'Sultan', 'Atlas & Atlantic sultanate linking Europe to trans-Saharan gold.', { treasury: 245, navy: { galley: 5, light: 3, transport: 3, seaZoneId: 'sea_gibraltar' } }),
  C('tunis', 'Tunis', 'Tunisian', 'TUN', 'kingdom', '#c9985c', F('#c95244', '#ffffff', '#f2c84b', 'crescent', 'stripe'), 'tunis', 'maghrebi_arabic', 'sunni', 'Abu Bakr II', 'Hafsid', 'Caliph', 'Central Mediterranean hub of olive groves, ports, and desert caravans.', { treasury: 210, navy: { galley: 5, transport: 2, seaZoneId: 'sea_tyrrhenian' } }),
  C('mali', 'Mali Empire', 'Malian', 'MAL', 'empire', '#f2be42', F('#e6a832', '#4fa866', '#d94848', 'crown', 'stripe'), 'niani', 'mande', 'sunni', 'Mansa Maghan', 'Keita', 'Mansa', 'Legendary West African empire of golden wealth and Timbuktu’s grand libraries.', { acceptedCultureIds: ['yoruba'], treasury: 420, prestige: 48, army: { inf: 6, cav: 4 } }),
  C('songhai', 'Songhai', 'Songhai', 'SON', 'empire', '#5eb8b8', F('#3f9c9c', '#f2c84b', '#ffffff', 'crescent', 'solid'), 'gao', 'mande', 'sunni', 'Sulaiman Mar', 'Sonni', 'Askia', 'Niger River trading empire of Gao, Kano, and trans-Saharan scholars.', { acceptedCultureIds: ['yoruba'], treasury: 290, army: { inf: 5, cav: 4 } }),
  C('nigeria', 'Nigeria', 'Nigerian', 'NGA', 'kingdom', '#48b06c', F('#3b9c5c', '#ffffff', '#f2c84b', 'eagle', 'bicolor_v'), 'lagos', 'yoruba', 'sunni', 'Abuja Assembly', 'Niger', 'President', 'Dynamic West African economic and demographic giant on the Gulf of Guinea.', { acceptedCultureIds: ['mande'], treasury: 410, prestige: 40, navy: { light: 4, transport: 4, seaZoneId: 'sea_gulf_guinea' } }),
  C('ethiopia', 'Ethiopia', 'Ethiopian', 'ETH', 'empire', '#6eb863', F('#4fa866', '#f2c84b', '#d94848', 'lion', 'stripe'), 'gondar', 'ethiopian', 'orthodox', 'Amda Seyon I', 'Solomonic', 'Negus', 'Ancient highland empire of rock-hewn churches guarding the Horn of Africa.', { treasury: 260, army: { inf: 6, cav: 2 } }),
  C('kilwa', 'Kilwa Sultanate', 'Swahili', 'KIL', 'kingdom', '#4ca6b8', F('#3d8ca3', '#f2c84b', '#ffffff', 'ship', 'solid'), 'kilwa', 'swahili', 'sunni', 'Al-Hasan ibn Sulaiman', 'Mahdali', 'Sultan', 'Coral-stone Swahili maritime cities trading gold and spices across the Indian Ocean.', { treasury: 270, navy: { light: 5, galley: 3, transport: 4, seaZoneId: 'sea_mozambique' } }),
  C('kenya', 'Kenya', 'Kenyan', 'KEN', 'kingdom', '#c9524c', F('#2b2b2b', '#c94848', '#4fa866', 'lion', 'stripe'), 'nairobi', 'swahili', 'protestant', 'Nairobi Parliament', 'Rift', 'President', 'Vibrant East African highland & coastal hub linking the Rift to the Indian Ocean.', { treasury: 310 }),
  C('kongo', 'Kingdom of Kongo', 'Kongolese', 'KON', 'kingdom', '#c9884c', F('#b86d38', '#f2c84b', '#ffffff', 'cross', 'solid'), 'mbanza_kongo', 'kongolese', 'animist', 'Lukeni lua Nimi', 'Kilukeni', 'Manikongo', 'Central African forest kingdom of ironwork, ivory, and Atlantic harbors.', { treasury: 225 }),
  C('zimbabwe', 'Great Zimbabwe', 'Zimbabwean', 'ZIM', 'kingdom', '#d9a44c', F('#c99438', '#4fa866', '#d94848', 'castle', 'stripe'), 'great_zimbabwe', 'zulu', 'animist', 'Mutapa', 'Rozvi', 'Mambo', 'Monumental stone-walled gold kingdom overlooking the Zambezi highlands.', { treasury: 240 }),
  C('south_africa', 'South Africa', 'South African', 'ZAF', 'kingdom', '#52a882', F('#3b8c68', '#f2c84b', '#3b6cb7', 'sun', 'bicolor_h'), 'cape_town', 'zulu', 'protestant', 'Cape Parliament', 'Rainbow', 'President', 'Mineral-rich southern cape commanding the vital sea lane between Atlantic and Indian Oceans.', { acceptedCultureIds: ['dutch', 'english'], treasury: 390, navy: { heavy: 2, light: 5, transport: 4, seaZoneId: 'sea_cape_good_hope' } }),

  // ==================== NORTH AMERICA ====================
  C('aztec', 'Aztec Empire', 'Aztec', 'AZT', 'empire', '#5cb870', F('#489c5c', '#f2c84b', '#d94848', 'eagle', 'solid'), 'tenochtitlan', 'nahua', 'mesoamerican', 'Tenoch', 'Mexica', 'Tlatoani', 'Island capital of Tenochtitlan rising in splendor across the Valley of Mexico.', { treasury: 300, prestige: 40, army: { inf: 7, cav: 0 } }),
  C('maya', 'Mayapan League', 'Mayan', 'MAY', 'kingdom', '#4cb8a8', F('#3d9c8e', '#f2c84b', '#ffffff', 'sun', 'solid'), 'merida', 'maya', 'mesoamerican', 'Kukulkan', 'Cocom', 'Halach Uinic', 'Astronomer-kings and jade-carved pyramid cities across Yucatán and Guatemala.', { treasury: 240 }),
  C('iroquois', 'Haudenosaunee', 'Iroquois', 'IRO', 'kingdom', '#6ca8c9', F('#528ab0', '#ffffff', '#9c6ec7', 'star', 'stripe'), 'onondaga', 'iroquois', 'animist', 'Hiawatha', 'Great Law', 'Sachem', 'Confederacy of the Longhouse uniting the eastern forests and Great Lakes.', { treasury: 210 }),
  C('cahokia', 'Cahokia', 'Mississippian', 'CAH', 'kingdom', '#9c7cc4', F('#7e5ea8', '#f2c84b', '#ffffff', 'sun', 'solid'), 'cahokia', 'cahokia', 'animist', 'Great Sun', 'Monks Mound', 'Chief', 'Mound-building river civilization commanding the fertile Mississippi Valley.', { treasury: 215 }),
  C('usa', 'United States', 'American', 'USA', 'empire', '#4c7cc9', F('#3b6cb7', '#d94848', '#ffffff', 'star', 'stripe'), 'washington', 'american', 'protestant', 'George Washington', 'Republic', 'President', 'Two-ocean federal superpower of industry, Silicon compute, and lunar launchpads.', { acceptedCultureIds: ['english', 'mexican'], treasury: 640, prestige: 60, ageFocus: 'admin', army: { inf: 12, cav: 2, art: 4 }, navy: { heavy: 8, light: 10, transport: 8, seaZoneId: 'sea_us_east' } }),
  C('canada', 'Canada', 'Canadian', 'CAN', 'kingdom', '#e0696c', F('#d94848', '#ffffff', '#d94848', 'rose', 'bicolor_v'), 'toronto', 'canadian', 'protestant', 'Ottawa Parliament', 'Dominion', 'Prime Minister', 'Vast northern federation stretching from the Atlantic cod banks to Pacific fjords.', { acceptedCultureIds: ['french'], treasury: 430, navy: { heavy: 2, light: 5, transport: 4, seaZoneId: 'sea_grand_banks' } }),
  C('mexico', 'Mexico', 'Mexican', 'MEX', 'kingdom', '#52ad6c', F('#3f9458', '#ffffff', '#d94848', 'eagle', 'bicolor_v'), 'tenochtitlan', 'mexican', 'catholic', 'Mexico City Congress', 'Anáhuac', 'President', 'Vibrant Mesoamerican republic linking North America, the Gulf, and the Pacific.', { acceptedCultureIds: ['nahua', 'maya'], treasury: 380 }),
  C('cuba', 'Cuba', 'Cuban', 'CUB', 'kingdom', '#d9587a', F('#3b6cb7', '#ffffff', '#d94848', 'star', 'stripe'), 'havana', 'mexican', 'catholic', 'Miguel Díaz-Canel', 'Havana Republic', 'President', 'Strategic Caribbean island republic commanding the Florida Straits and Gulf approaches.', { treasury: 240, prestige: 28, ageFocus: 'mil', army: { inf: 5, cav: 2, art: 1 }, navy: { light: 2, transport: 2, seaZoneId: 'sea_caribbean_w' } }),

  // ==================== SOUTH AMERICA ====================
  C('inca', 'Inca Empire', 'Incan', 'INC', 'empire', '#e8c44c', F('#f0c442', '#d94848', '#4674c9', 'sun', 'stripe'), 'cusco', 'quechua', 'inti', 'Inca Roca', 'Hanan Cusco', 'Sapa Inca', 'Tawantinsuyu — mountain highway empire of golden terraces spanning the Andes.', { treasury: 340, prestige: 44, army: { inf: 8, cav: 0 } }),
  C('brazil', 'Brazil', 'Brazilian', 'BRAZ', 'empire', '#5eb868', F('#48a352', '#f2cf4e', '#3b6cb7', 'star', 'solid'), 'rio_de_janeiro', 'brazilian', 'catholic', 'Pedro / Brasília', 'Bragança', 'President', 'Lush South Atlantic giant uniting Amazonian richness and coastal metropolises.', { acceptedCultureIds: ['portuguese', 'tupi'], treasury: 440, prestige: 44, navy: { heavy: 3, light: 5, transport: 5, seaZoneId: 'sea_brazil_s' } }),
  C('argentina', 'Argentina', 'Argentine', 'ARG', 'kingdom', '#7ec4eb', F('#6ab5e0', '#ffffff', '#f2c84b', 'sun', 'stripe'), 'buenos_aires', 'platinean', 'catholic', 'Buenos Aires Assembly', 'Plata', 'President', 'Pampas agricultural powerhouse reaching from the Río de la Plata to Patagonia.', { treasury: 360 }),
  C('colombia', 'Colombia', 'Colombian', 'COL', 'kingdom', '#f0cf54', F('#f2c84b', '#3b6cb7', '#d94848', 'star', 'stripe'), 'bogota', 'mexican', 'catholic', 'Bogotá Congress', 'Granada', 'President', 'Two-ocean Andean nation connecting the Caribbean and Pacific.', { treasury: 320 }),
  C('peru', 'Peru', 'Peruvian', 'PRU2', 'kingdom', '#d96363', F('#d94848', '#ffffff', '#f2c84b', 'sun', 'bicolor_v'), 'lima', 'quechua', 'catholic', 'Lima Assembly', 'Andes', 'President', 'Mineral-rich Andean republic proud of its Inca heritage and Pacific ports.', { treasury: 310 }),
  C('chile', 'Chile', 'Chilean', 'CHL', 'kingdom', '#528cd9', F('#d94848', '#ffffff', '#3b6cb7', 'star', 'bicolor_h'), 'santiago_chile', 'platinean', 'catholic', 'Santiago Congress', 'Andes', 'President', 'Long Pacific republic stretching from Atacama mines to Magellan’s strait.', { treasury: 310 }),

  // ==================== OCEANIA ====================
  C('australia', 'Australia', 'Australian', 'AUS', 'kingdom', '#4eb8cf', F('#3b6cb7', '#d94848', '#ffffff', 'star', 'quarters'), 'sydney', 'australian', 'protestant', 'Canberra Parliament', 'Commonwealth', 'Prime Minister', 'Continental island powerhouse of minerals, sheep stations, and Southern Cross skies.', { treasury: 440, prestige: 42, navy: { heavy: 3, light: 6, transport: 5, seaZoneId: 'sea_tasman' } }),
  C('new_zealand', 'New Zealand', 'Kiwi', 'NZL', 'kingdom', '#4a9ec4', F('#2b4c8c', '#ffffff', '#d94848', 'star', 'quarters'), 'auckland', 'polynesian', 'protestant', 'Wellington Parliament', 'Aotearoa', 'Prime Minister', 'Lush twin-island maritime nation of emerald fjords and South Pacific horizons.', { acceptedCultureIds: ['australian'], treasury: 310, navy: { light: 4, transport: 3, seaZoneId: 'sea_tasman' } }),

  // ==================== ~106 ADDITIONAL SOVEREIGN 2026 NATIONS ====================
  ...MODERN_2026_COUNTRY_LIST,
];

// Attach real ISO2 + FlagSpec to every core country
for (const c of GLOBAL_COUNTRY_LIST) {
  const meta = CORE_COUNTRY_FLAGS[c.id];
  if (meta) {
    if (!c.iso2) c.iso2 = meta.iso2;
    if (!c.flagSpec) c.flagSpec = meta.flagSpec;
  }
}

export const GLOBAL_COUNTRY_DEFS: Record<string, GlobalCountryDef> = Object.fromEntries(
  GLOBAL_COUNTRY_LIST.map((c) => [c.id, c])
);

// ----------------------------------------------------------------------------
// Country / Army / Navy Instantiation Helper
// ----------------------------------------------------------------------------
function createDefaultBalance(): MonthlyBalance {
  return {
    taxIncome: 0, crownIncome: 0, tradeIncome: 0, goldIncome: 0, vassalIncome: 0, mintingIncome: 0,
    armyMaintenance: 0, navyMaintenance: 0, fortMaintenance: 0, buildingMaintenance: 0,
    courtMaintenance: 0, interestExpense: 0, diplomaticExpense: 0,
    totalIncome: 0, totalExpense: 0, netBalance: 0,
  };
}

function createInitialEstates(def: GlobalCountryDef): Record<EstateId, EstateState> {
  const crownPower = def.crownPower ?? 34;
  const isMerchant = def.countryType === 'extraterritorial' || ['venice', 'genoa', 'florence', 'flanders', 'holland', 'netherlands', 'novgorod'].includes(def.id);
  const nobles = isMerchant ? 14 : 24;
  const clergy = 16;
  const burghers = isMerchant ? 34 : 16;
  const commoners = Math.max(8, 100 - crownPower - nobles - clergy - burghers);

  return {
    crown: { id: 'crown', power: crownPower, satisfaction: 76, targetSatisfaction: 76, taxRate: 0, wealth: def.treasury * 0.4, privileges: [] },
    nobles: { id: 'nobles', power: nobles, satisfaction: 64, targetSatisfaction: 64, taxRate: 0.22, wealth: 85, privileges: isMerchant ? [] : ['priv_noble_levy_rights'] },
    clergy: { id: 'clergy', power: clergy, satisfaction: 68, targetSatisfaction: 68, taxRate: 0.16, wealth: 75, privileges: ['priv_clergy_monastic_schools'] },
    burghers: { id: 'burghers', power: burghers, satisfaction: 66, targetSatisfaction: 66, taxRate: 0.24, wealth: isMerchant ? 180 : 95, privileges: ['priv_burgher_free_fairs'] },
    commoners: { id: 'commoners', power: commoners, satisfaction: 60, targetSatisfaction: 60, taxRate: 0.24, wealth: 50, privileges: [] },
  };
}

function createInitialSocietalValues(
  bias?: Partial<Record<SocietalValueId, number>>
): Record<SocietalValueId, SocietalValueState> {
  const result = {} as Record<SocietalValueId, SocietalValueState>;
  for (const meta of SOCIETAL_VALUES) {
    const val = bias?.[meta.id] ?? 0;
    result[meta.id] = { value: val, target: val };
  }
  return result;
}

const MINISTER_FIRST = ['Guillaume', 'Eleanor', 'Konrad', 'Beatrice', 'Matteo', 'Sofia', 'Tariq', 'Mei', 'Arjun', 'Amina', 'Kenji', 'Mateo'];
const MINISTER_LAST = ['de Montfort', 'Contarini', 'von Falkenberg', 'al-Khatib', 'Chen', 'Sharma', 'Diallo', 'Sato', 'Mendoza', 'Vance', 'Kowalski', 'Sture'];

function createInitialCabinet(def: GlobalCountryDef, idx: number): CabinetSlot[] {
  const estates: EstateId[] = ['nobles', 'burghers', 'clergy'];
  return [0, 1, 2].map((slotIdx) => ({
    id: `cab_${def.id}_${slotIdx + 1}`,
    ministerName: `${MINISTER_FIRST[(idx * 3 + slotIdx * 5) % MINISTER_FIRST.length]} ${MINISTER_LAST[(idx * 2 + slotIdx * 7) % MINISTER_LAST.length]}`,
    portraitSeed: 400 + idx * 11 + slotIdx * 3,
    skill: 54 + ((idx * 7 + slotIdx * 13) % 34),
    estateId: estates[slotIdx],
    mission: slotIdx === 0 ? 'increase_control' : null,
    targetLocationId: slotIdx === 0 ? def.capitalLocationId : null,
    targetCountryId: null,
    progress: 0,
  }));
}

export function instantiateCountry(
  def: GlobalCountryDef,
  idx: number,
  bookmarkId: StartDateId,
  startingAdvances: string[],
  startingInstitutions: string[]
): { country: Country; army: Army; navy?: Navy } {
  const accepted = Array.from(new Set([def.primaryCultureId, ...(def.acceptedCultureIds ?? [])]));
  const yearMult = bookmarkId === '2026' ? 2.4 : bookmarkId === '1914' ? 1.8 : bookmarkId === '1789' ? 1.4 : 1.0;

  // Era-aware real FlagSpec vs medieval heraldry
  const useModernFlag =
    bookmarkId === '2026' ||
    bookmarkId === '1914' ||
    (bookmarkId === '1789' && ['usa', 'france', 'great_britain', 'netherlands'].includes(def.id));
  const resolvedFlagSpec: FlagSpec | undefined = def.flagSpec
    ? { ...def.flagSpec, colors: [...def.flagSpec.colors], useModernFlag: useModernFlag && def.flagSpec.layout !== 'historical' }
    : undefined;

  // Era-aware Government Type, Elections & Parliamentary Seats
  let governmentType: GovernmentType = 'feudal_monarchy';
  let rulingPartyName: string | undefined;
  let nextElectionYear: number | undefined;
  let approvalRating: number | undefined;
  let parliamentSeats: { ruling: number; opposition: number } | undefined;

  if (bookmarkId === '1337' || bookmarkId === '1444' || bookmarkId === '1492') {
    governmentType = def.countryType === 'army_based' ? 'steppe_horde' : 'feudal_monarchy';
  } else if (bookmarkId === '1618') {
    governmentType = ['england', 'netherlands'].includes(def.id) ? 'constitutional_monarchy' : 'absolute_monarchy';
  } else if (bookmarkId === '1789') {
    if (def.id === 'usa') {
      governmentType = 'presidential_republic';
      rulingPartyName = 'Federalist Coalition';
      nextElectionYear = 1792;
      approvalRating = 78;
      parliamentSeats = { ruling: 48, opposition: 17 };
    } else if (['great_britain', 'netherlands', 'switzerland'].includes(def.id)) {
      governmentType = 'constitutional_monarchy';
      rulingPartyName = 'Parliamentary Majority';
      nextElectionYear = 1794;
      approvalRating = 62;
      parliamentSeats = { ruling: 320, opposition: 238 };
    } else {
      governmentType = 'absolute_monarchy';
    }
  } else if (bookmarkId === '1914') {
    if (['usa', 'france', 'brazil', 'mexico', 'argentina', 'colombia', 'peru', 'chile', 'china', 'portugal', 'switzerland'].includes(def.id)) {
      governmentType = 'presidential_republic';
      rulingPartyName = 'National Republic';
      nextElectionYear = 1916;
      approvalRating = 60;
      parliamentSeats = { ruling: 240, opposition: 185 };
    } else if (['russia', 'ottomans', 'austria_hungary', 'persia', 'ethiopia'].includes(def.id)) {
      governmentType = 'absolute_monarchy';
    } else {
      governmentType = 'constitutional_monarchy';
      rulingPartyName = 'Coalition Cabinet';
      nextElectionYear = 1918;
      approvalRating = 58;
      parliamentSeats = { ruling: 260, opposition: 210 };
    }
  } else {
    const gov2026 = MODERN_GOV_2026[def.id];
    governmentType = gov2026?.governmentType ?? 'parliamentary_republic';
    rulingPartyName = gov2026?.rulingPartyName ?? 'National Coalition';
    nextElectionYear = gov2026?.nextElectionYear;
    approvalRating = gov2026?.approvalRating ?? 58;
    parliamentSeats = gov2026?.parliamentSeats ? { ...gov2026.parliamentSeats } : { ruling: 118, opposition: 82 };
  }

  // Modernize historical nation display names in 2026 (e.g. Mali Empire -> Mali)
  const displayName = bookmarkId === '2026' && def.id === 'mali' ? 'Mali' : def.name;
  const historicPortraitKey =
    bookmarkId === '1337' && def.id === 'england'
      ? 'edward_iii'
      : bookmarkId === '1337' && def.id === 'france'
        ? 'philip_vi'
        : bookmarkId === '1789' && def.id === 'usa'
          ? 'washington'
          : def.ruler.portraitKey;

  const country: Country = {
    id: def.id,
    name: displayName,
    adjective: def.adjective,
    tag: def.tag,
    countryType: def.countryType ?? 'settled',
    rank: def.rank,
    color: def.color,
    flag: def.flag,
    iso2: def.iso2,
    flagSpec: resolvedFlagSpec,
    capitalLocationId: def.capitalLocationId,
    primaryCultureId: def.primaryCultureId,
    acceptedCultureIds: accepted,
    religionId: def.religionId,
    isAI: true,
    description: def.description,
    governmentType,
    nextElectionYear,
    rulingPartyName,
    approvalRating,
    parliamentSeats,
    ruler: {
      id: `ruler_${def.id}_${bookmarkId}`,
      ...def.ruler,
      portraitKey: historicPortraitKey,
      cultureId: def.primaryCultureId,
      religionId: def.religionId,
    },
    treasury: Math.round(def.treasury * yearMult),
    monthlyBalance: createDefaultBalance(),
    loans: 0,
    loanSize: Math.max(100, Math.round(def.treasury * 0.55 * yearMult)),
    inflation: 0,
    mintingRate: 0.05,
    stability: 26,
    legitimacy: 86,
    prestige: def.prestige ?? 25,
    crownPower: def.crownPower ?? 36,
    manpower: 5000,
    maxManpower: 7500,
    availableLevies: 4000,
    sailors: 1800,
    maxSailors: 2800,
    diplomats: 2,
    maxDiplomats: 2,
    antagonism: 0,
    warExhaustion: 0,
    armyTradition: 24,
    navyTradition: 20,
    estates: createInitialEstates(def),
    societalValues: createInitialSocietalValues(def.societalBias),
    laws: {
      law_succession: 'law_succ_primogeniture',
      law_taxation: 'law_tax_feudal_dues',
      law_military: def.countryType === 'army_based' ? 'law_mil_steppe_horde' : 'law_mil_feudal_levies',
      law_trade: def.countryType === 'extraterritorial' ? 'law_trade_free_charters' : 'law_trade_guild_tolls',
      law_religion: 'law_rel_traditional_faith',
      law_serfdom: bookmarkId === '1914' || bookmarkId === '2026' ? 'law_serf_free_yeomanry' : 'law_serf_manorial_custom',
      law_administration: 'law_adm_royal_itinerant',
      law_navy: 'law_nav_merchant_press',
    },
    parliament: { inSession: false, cooldownMonths: 0, agenda: null },
    cabinet: createInitialCabinet(def, idx),
    ageFocus: def.ageFocus ?? 'admin',
    researchedAdvanceIds: [...startingAdvances],
    activeResearchId: null,
    researchProgress: 18,
    monthlyResearchRate: 5.5 * yearMult,
    embracedInstitutionIds: [...startingInstitutions],
    allies: [],
    rivals: [],
    royalMarriages: [],
    subjects: [],
    subjectStates: {},
    overlordId: null,
    embargoes: [],
    militaryAccess: [],
    truces: {},
    relations: {},
    antagonismAgainst: {},
    spyNetworks: {},
    casusBellis: [],
    ioIds: [],
    modifiers: [],
    totalPopulation: 0,
    averageControl: 65,
    averageLiteracy: 14,
    greatPowerScore: 50,
    spaceEnergy: bookmarkId === '2026' ? 80 : 0,
    spaceCompute: bookmarkId === '2026' ? 60 : 0,
    spaceMinerals: bookmarkId === '2026' ? 350 : 0,
    nuclearStockpile: 0,
    nuclearReadiness: false,
    defconLevel: bookmarkId === '2026' ? 3 : 5,
    carrierCount: 0,
  };

  // Era-appropriate starting army
  const armyCfg = def.army ?? { inf: 4, cav: 2 };
  const regs: Regiment[] = [];
  for (let i = 0; i < armyCfg.inf; i++) {
    regs.push({
      id: `reg_${def.id}_inf_${i + 1}`,
      name: `${def.adjective} Infantry #${i + 1}`,
      category: 'regular',
      unitType: 'infantry',
      strength: 500,
      maxStrength: 500,
      morale: 3.2,
      maxMorale: 3.2,
      experience: 28,
      sourceLocationId: def.capitalLocationId,
    });
  }
  const cavType: UnitType = bookmarkId === '2026' ? 'tank' : bookmarkId === '1914' ? 'tank' : 'cavalry';
  for (let i = 0; i < armyCfg.cav; i++) {
    regs.push({
      id: `reg_${def.id}_cav_${i + 1}`,
      name: `${def.adjective} ${cavType === 'tank' ? 'Armor' : 'Cavalry'} #${i + 1}`,
      category: 'regular',
      unitType: cavType,
      strength: 400,
      maxStrength: 400,
      morale: cavType === 'tank' ? 4.5 : 3.4,
      maxMorale: cavType === 'tank' ? 4.5 : 3.4,
      experience: 35,
      sourceLocationId: def.capitalLocationId,
    });
  }
  const artCount = armyCfg.art ?? (bookmarkId === '1914' || bookmarkId === '2026' ? 2 : 0);
  const artType: UnitType = bookmarkId === '2026' ? 'aircraft' : 'artillery';
  for (let i = 0; i < artCount; i++) {
    regs.push({
      id: `reg_${def.id}_art_${i + 1}`,
      name: `${def.adjective} ${artType === 'aircraft' ? 'Air Wing' : 'Artillery'} #${i + 1}`,
      category: 'regular',
      unitType: artType,
      strength: 300,
      maxStrength: 300,
      morale: 3.5,
      maxMorale: 3.5,
      experience: 32,
      sourceLocationId: def.capitalLocationId,
    });
  }

  const army: Army = {
    id: `army_${def.id}_1`,
    name: `${def.adjective} First Army`,
    ownerId: def.id,
    locationId: def.capitalLocationId,
    targetPath: [],
    moveProgress: 0,
    regiments: regs,
    morale: 3.3,
    maxMorale: 3.3,
    foodSupply: 190,
    maxFood: 200,
    isRaisedLevy: false,
    isRetreating: false,
    generalName: armyCfg.general ?? null,
    generalSkill: armyCfg.general ? def.ruler.mil : 52,
    inBattleId: null,
    siegingLocationId: null,
  };

  let navy: Navy | undefined;
  if (def.navy) {
    const ships: ShipGroup[] = [];
    if (bookmarkId === '2026') {
      const destroyers = (def.navy.heavy ?? 0) + Math.ceil((def.navy.light ?? 0) * 0.5);
      const subs = Math.max(1, Math.floor((def.navy.light ?? 0) * 0.5));
      if (destroyers > 0) ships.push({ type: 'destroyer', count: destroyers, hull: 100 });
      if (subs > 0) ships.push({ type: 'submarine', count: subs, hull: 100 });
      if (def.navy.transport) ships.push({ type: 'transport', count: def.navy.transport, hull: 100 });
    } else {
      if (def.navy.heavy) ships.push({ type: 'heavy', count: def.navy.heavy, hull: 100 });
      if (def.navy.light) ships.push({ type: 'light', count: def.navy.light, hull: 100 });
      if (def.navy.galley) ships.push({ type: 'galley', count: def.navy.galley, hull: 100 });
      if (def.navy.transport) ships.push({ type: 'transport', count: def.navy.transport, hull: 100 });
    }
    if (ships.length > 0) {
      navy = {
        id: `navy_${def.id}_1`,
        name: `${def.adjective} Grand Fleet`,
        ownerId: def.id,
        locationId: def.navy.seaZoneId,
        targetPath: [],
        moveProgress: 0,
        ships,
        mission: 'patrol_maritime',
        morale: 3.2,
        admiralName: null,
        embarkedArmyId: null,
      };
    }
  }

  return { country, army, navy };
}

export function createModernArmy(
  id: string,
  ownerId: string,
  adjective: string,
  name: string,
  locationId: string,
  counts: { inf: number; tank: number; aircraft: number; general?: string; skill?: number }
): Army {
  const regiments: Regiment[] = [];
  for (let i = 0; i < counts.inf; i++) {
    regiments.push({
      id: `${id}_inf_${i + 1}`,
      name: `${adjective} Mechanized Infantry #${i + 1}`,
      category: 'regular',
      unitType: 'infantry',
      strength: 500,
      maxStrength: 500,
      morale: 3.8,
      maxMorale: 3.8,
      experience: 45,
      sourceLocationId: locationId,
    });
  }
  for (let i = 0; i < counts.tank; i++) {
    regiments.push({
      id: `${id}_tnk_${i + 1}`,
      name: `${adjective} Armored Brigade #${i + 1}`,
      category: 'regular',
      unitType: 'tank',
      strength: 400,
      maxStrength: 400,
      morale: 4.8,
      maxMorale: 4.8,
      experience: 55,
      sourceLocationId: locationId,
    });
  }
  for (let i = 0; i < counts.aircraft; i++) {
    regiments.push({
      id: `${id}_air_${i + 1}`,
      name: `${adjective} Stealth Air Wing #${i + 1}`,
      category: 'regular',
      unitType: 'aircraft',
      strength: 300,
      maxStrength: 300,
      morale: 4.6,
      maxMorale: 4.6,
      experience: 60,
      sourceLocationId: locationId,
    });
  }
  return {
    id,
    name,
    ownerId,
    locationId,
    targetPath: [],
    moveProgress: 0,
    regiments,
    morale: 4.4,
    maxMorale: 4.4,
    foodSupply: 200,
    maxFood: 200,
    isRaisedLevy: false,
    isRetreating: false,
    generalName: counts.general ?? null,
    generalSkill: counts.skill ?? 72,
    inBattleId: null,
    siegingLocationId: null,
  };
}

export function createModernNavy(
  id: string,
  ownerId: string,
  name: string,
  seaZoneId: string,
  counts: { carrier?: number; destroyer?: number; submarine?: number; transport?: number; admiral?: string }
): Navy {
  const ships: ShipGroup[] = [];
  if (counts.carrier) ships.push({ type: 'carrier', count: counts.carrier, hull: 100 });
  if (counts.destroyer) ships.push({ type: 'destroyer', count: counts.destroyer, hull: 100 });
  if (counts.submarine) ships.push({ type: 'submarine', count: counts.submarine, hull: 100 });
  if (counts.transport) ships.push({ type: 'transport', count: counts.transport, hull: 100 });
  return {
    id,
    name,
    ownerId,
    locationId: seaZoneId,
    targetPath: [],
    moveProgress: 0,
    ships,
    mission: 'patrol_maritime',
    morale: 4.2,
    admiralName: counts.admiral ?? null,
    embarkedArmyId: null,
  };
}

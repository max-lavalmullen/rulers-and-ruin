// ============================================================================
// Europa Universalis V (1337–1837) — Shared Domain Types
// Single source of truth for worldgen, simulation, renderer, UI, and tests.
// ============================================================================

export type Vec2 = [number, number];

// ----------------------------------------------------------------------------
// Time & Simulation Speed
// ----------------------------------------------------------------------------
export interface GameDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export type SimSpeed = 1 | 2 | 3 | 4 | 5;

export type AgeId =
  | 'traditions'
  | 'renaissance'
  | 'discovery'
  | 'reformation'
  | 'absolutism'
  | 'revolutions'
  | 'industrial'
  | 'atomic'
  | 'information'
  | 'stellar';

export type AgeFocus = 'admin' | 'diplo' | 'mil';

export type StartDateId = '1337' | '1444' | '1492' | '1618' | '1789' | '1914' | '2026';

export interface StartBookmarkDef {
  id: StartDateId;
  year: number;
  month: number;
  day: number;
  title: string;
  subtitle: string;
  eraLabel: string;
  ageId: AgeId;
  featuredCountryIds: string[];
  description: string;
}

export type ContinentId =
  | 'europe'
  | 'asia'
  | 'africa'
  | 'north_america'
  | 'south_america'
  | 'oceania';

export type ViewLayer = 'earth' | 'space';

// ----------------------------------------------------------------------------
// Map Modes & Geography
// ----------------------------------------------------------------------------
export type MapMode =
  | 'political'
  | 'terrain'
  | 'markets'
  | 'control'
  | 'population'
  | 'religion'
  | 'culture'
  | 'diplomacy'
  | 'goods'
  | 'food'
  | 'forts'
  | 'disease'
  | 'colonization'
  | 'institutions'
  | 'prosperity'
  | 'maritime'
  | 'space'
  | 'great_powers';

export type TerrainType =
  | 'plains'
  | 'farmlands'
  | 'grasslands'
  | 'hills'
  | 'mountains'
  | 'forest'
  | 'woods'
  | 'marsh'
  | 'desert'
  | 'steppe'
  | 'tundra'
  | 'coast'
  | 'ocean'
  | 'inland_sea';

export type TopographyType =
  | 'flat'
  | 'hills'
  | 'mountains'
  | 'plateau'
  | 'wetlands'
  | 'sea';

export type VegetationType =
  | 'sparse'
  | 'grassland'
  | 'farmland'
  | 'woods'
  | 'forest'
  | 'desert'
  | 'tundra'
  | 'none';

export type ClimateType =
  | 'temperate'
  | 'mediterranean'
  | 'continental'
  | 'arid'
  | 'subarctic'
  | 'oceanic'
  | 'alpine';

export interface RiverPath {
  id: string;
  name: string;
  points: Vec2[];
  width: number;
}

// ----------------------------------------------------------------------------
// Pops, Cultures & Religions
// ----------------------------------------------------------------------------
export type PopClass =
  | 'nobles'
  | 'clergy'
  | 'burghers'
  | 'peasants'
  | 'laborers'
  | 'soldiers'
  | 'tribesmen'
  | 'slaves';

export interface Pop {
  id: string;
  popClass: PopClass;
  cultureId: string;
  religionId: string;
  size: number;          // Number of people (e.g. 500 = 500 individuals)
  literacy: number;      // 0..100
  satisfaction: number;  // 0..100
  employed: number;      // Count employed in RGO or Buildings
  raisedAsLevy: number;  // Currently mobilized as levy soldiers
}

export interface CultureDef {
  id: string;
  name: string;
  group: string;
  color: string;
}

export interface ReligionDef {
  id: string;
  name: string;
  group: 'christian' | 'muslim' | 'pagan' | 'jewish';
  color: string;
  icon: string;
}

// ----------------------------------------------------------------------------
// Goods, Buildings & Markets
// ----------------------------------------------------------------------------
export type GoodCategory =
  | 'food'
  | 'raw'
  | 'manufactured'
  | 'luxury'
  | 'military'
  | 'currency';

export interface GoodDef {
  id: string;
  name: string;
  category: GoodCategory;
  basePrice: number;
  minPrice: number;
  maxPrice: number;
  foodValue: number; // >0 if edible food good
  color: string;
  icon: string;
  description: string;
}

export type BuildingCategory =
  | 'economy'
  | 'production'
  | 'military'
  | 'naval'
  | 'government'
  | 'culture'
  | 'infrastructure';

export interface BuildingModifiers {
  controlTarget?: number;
  localTax?: number;
  rgoOutput?: number;
  foodProduction?: number;
  foodCapacity?: number;
  literacyGrowth?: number;
  diseaseResistance?: number;
  maritimePresence?: number;
  tradeCapacity?: number;
  fortLevel?: number;
  manpower?: number;
  levySize?: number;
  prosperityGrowth?: number;
  proximityCostReduction?: number;
  researchSpeed?: number;
}

export interface BuildingDef {
  id: string;
  name: string;
  category: BuildingCategory;
  cost: number;
  buildDays: number;
  maintenance: number;
  maxLevel: number;
  coastalOnly?: boolean;
  requiredAdvanceId?: string;
  employmentClass: PopClass;
  employmentSize: number;
  inputs: Record<string, number>;   // GoodId -> units consumed/month
  outputs: Record<string, number>;  // GoodId -> units produced/month
  modifiers: BuildingModifiers;
  icon: string;
  dioramaProp?: 'town' | 'castle' | 'windmill' | 'cathedral' | 'port' | 'market';
  description: string;
}

export interface BuildingInstance {
  repairDay?: number;
  buildingId: string;
  level: number;
  staffing: number;      // 0..1 fraction of jobs filled
  profitability: number; // Last monthly profit in ducats
  active: boolean;
}

export interface ConstructionItem {
  id: string;
  buildingId: string;
  locationId: string;
  daysRemaining: number;
  totalDays: number;
  costPaid: number;
}

export interface TradeRoute {
  id: string;
  ownerCountryId: string;
  fromMarketId: string;
  toMarketId: string;
  goodId: string;
  volume: number;         // Units/month transported
  capacityUsed: number;
  profitPerMonth: number; // Latest computed profit
  isAutomated: boolean;
}

export interface Market {
  id: string;
  name: string;
  centerLocationId: string;
  color: string;
  locationIds: string[];
  goodsSupply: Record<string, number>;
  goodsDemand: Record<string, number>;
  goodsPrices: Record<string, number>;
  previousPrices: Record<string, number>;
  goodsStockpile: Record<string, number>;
  tradeCapacityByCountry: Record<string, number>;
  merchantPowerByCountry: Record<string, number>;
  foodPrice: number;
  foodBalance: number;
}

// ----------------------------------------------------------------------------
// Map Hierarchy: Location -> Province -> Area -> Region
// ----------------------------------------------------------------------------
export interface Location {
  id: string;
  name: string;
  provinceId: string;
  areaId: string;
  regionId: string;
  continent?: ContinentId;

  // Geometry (world space MAP_BOUNDS: full Earth x in [-180, 180], y/z in [-78, 82])
  polygon: Vec2[];
  centroid: Vec2;
  adjacentIds: string[];
  seaAdjacentIds: string[];
  riverEdges: Array<[Vec2, Vec2]>;

  // Physical Geography
  elevation: number; // 0..1 (0 for sea)
  terrain: TerrainType;
  topography: TopographyType;
  vegetation: VegetationType;
  climate: ClimateType;
  isCoastal: boolean;
  isSea: boolean;
  naturalHarbor: number; // 0..100

  // Exploration & Colonization
  isColonizable?: boolean;
  isTerraIncognita?: boolean;
  colonizationProgress?: number; // 0..100
  colonizerCountryId?: string | null;

  // Political & Administrative
  ownerId: string | null;
  controllerId: string | null;
  coreIds: string[];
  integratedBy: string[];
  isCapital: boolean;

  // EU5 Core Local Systems
  marketId: string;
  isMarketCenter: boolean;
  marketAccess: number;    // 0..100
  rgoGoodId: string;
  rgoLevel: number;        // 1..10
  rgoOutput: number;       // Latest monthly output
  control: number;         // 0..100
  targetControl: number;   // 0..100
  proximity: number;       // 0..100 (100 at capital, decays by travel cost)
  district?: import('./strategy').District;
  districtProject?: { kind: import('./strategy').District; daysLeft: number; cost: number };
  development: number;     // 0..100
  prosperity: number;      // 0..100
  devastation: number;     // 0..100

  // Food & Logistics
  foodStockpile: number;
  foodProduction: number;
  foodConsumption: number;

  // Defense, Infrastructure, Maritime & Modern Strategic Sites
  fortLevel: number;       // 0..4
  garrison: number;
  maxGarrison: number;
  roadLevel: number;       // 0..3 (0=none, 1=dirt, 2=gravel, 3=paved)
  maritimePresence: number; // 0..100
  radiationLevel?: number; // 0..100 (nuclear fallout)
  hasLaunchpad?: boolean;
  landmarkName?: string;   // e.g. "Starbase (Mechazilla)"
  stateOrRegionLabel?: string; // e.g. "TEXAS", "CALIFORNIA", "SCOTLAND"
  isMajorCity?: boolean;
  countryShortLabel?: string;

  // Disease & Institutions
  diseaseIntensity: number; // 0..100 (e.g. Black Death)
  diseaseImmunity: number;  // 0..100
  institutions: Record<string, number>; // InstitutionId -> 0..100 spread

  // Local Economy & People
  buildings: BuildingInstance[];
  constructionQueue: ConstructionItem[];
  pops: Pop[];

  // Cached summaries updated every monthly tick
  totalPopulation: number;
  dominantCultureId: string;
  dominantReligionId: string;
  literacy: number;
}

export interface Province {
  id: string;
  name: string;
  areaId: string;
  regionId: string;
  locationIds: string[];
  foodStockpile: number;
  foodCapacity: number;
  foodBalance: number;
  granaryLevel: number;
}

export interface Area {
  id: string;
  name: string;
  regionId: string;
  provinceIds: string[];
}

export interface Region {
  id: string;
  name: string;
  areaIds: string[];
  color: string;
}

// ----------------------------------------------------------------------------
// Countries, Government, Estates, Societal Values, Cabinet
// ----------------------------------------------------------------------------
export type CountryType =
  | 'settled'
  | 'extraterritorial'
  | 'army_based'
  | 'society_of_pops';

export type CountryRank = 'county' | 'duchy' | 'kingdom' | 'empire';

export type GovernmentType =
  | 'feudal_monarchy'
  | 'absolute_monarchy'
  | 'constitutional_monarchy'
  | 'presidential_republic'
  | 'parliamentary_republic'
  | 'one_party_state'
  | 'theocratic_republic'
  | 'steppe_horde'
  | 'technocracy';

export interface GovernmentDef {
  id: GovernmentType;
  name: string;
  eraTier: 'feudal' | 'early_modern' | 'industrial' | 'modern' | 'future';
  isDemocratic: boolean;
  electionCycleYears: number; // 0 if none, 4 or 5 if democratic
  rulerTitle: string;
  legitimacyLabel: string;
  crownLabel: string;
  levyLabel: string;
  estateLabels: Record<EstateId, string>;
  popLabels: Record<PopClass, string>;
  cabinetRoles: [string, string, string];
  requiresAdvanceId?: string;
  minYear?: number;
  canTransitionFrom: GovernmentType[];
  reformCostStability: number;
  description: string;
}

export type FlagLayout =
  | 'tricolor_v'
  | 'tricolor_h'
  | 'bicolor_h'
  | 'bicolor_v'
  | 'nordic_cross'
  | 'canton_stripes'
  | 'union_jack'
  | 'chevron'
  | 'saltire'
  | 'solid_emblem'
  | 'triband_center'
  | 'y_pall'
  | 'diagonal'
  | 'historical';

export interface FlagSpec {
  iso2?: string;
  layout: FlagLayout;
  colors: string[];
  emblem?: string;
  useModernFlag?: boolean;
}

export type EstateId = 'crown' | 'nobles' | 'clergy' | 'burghers' | 'commoners';

export type SocietalValueId =
  | 'centralization_decentralization'
  | 'traditionalist_innovative'
  | 'spiritualist_humanist'
  | 'aristocracy_plutocracy'
  | 'serfdom_free_subjects'
  | 'mercantilism_free_trade'
  | 'offensive_defensive'
  | 'land_naval'
  | 'quality_quantity'
  | 'belligerent_conciliatory'
  | 'capital_economy_traditional_economy'
  | 'individualism_communalism';

export type CabinetMissionType =
  | 'increase_control'
  | 'integrate_province'
  | 'promote_culture'
  | 'convert_religion'
  | 'stabilize_realm'
  | 'develop_location'
  | 'build_spy_network'
  | 'boost_trade';

export type FlagEmblem =
  | 'lion'
  | 'eagle'
  | 'fleur'
  | 'crescent'
  | 'cross'
  | 'castle'
  | 'crown'
  | 'ship'
  | 'star'
  | 'sun'
  | 'bear'
  | 'horse'
  | 'keys'
  | 'rose'
  | 'dragon';

export type FlagPattern =
  | 'solid'
  | 'bicolor_v'
  | 'bicolor_h'
  | 'quarters'
  | 'stripe'
  | 'cross'
  | 'saltire';

export interface CountryFlag {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  emblem: FlagEmblem;
  pattern: FlagPattern;
}

export interface Ruler {
  id: string;
  name: string;
  dynasty: string;
  title: string;
  admin: number; // 0..100 (EU5 uses 0..100 skill scale)
  diplo: number; // 0..100
  mil: number;   // 0..100
  age: number;
  portraitSeed: number;
  portraitKey?: string; // e.g. 'trump', 'xi', 'putin', 'netanyahu', 'macron', 'starmer', 'modi'
  cultureId: string;
  religionId: string;
  traits: string[];
}

export interface EstateState {
  id: EstateId;
  power: number;         // 0..100 (all 5 sum to 100)
  satisfaction: number;  // 0..100
  targetSatisfaction: number;
  taxRate: number;       // 0..1 (e.g. 0.25 = 25%)
  wealth: number;        // Accumulated estate treasury
  privileges: string[];  // EstatePrivilegeDef IDs
}

export interface EstatePrivilegeDef {
  id: string;
  estateId: EstateId;
  name: string;
  description: string;
  powerDelta: number;
  satisfactionDelta: number;
  crownPowerDelta: number;
  societalDrift?: Partial<Record<SocietalValueId, number>>;
  modifiers: Record<string, number>;
}

export interface LawOptionDef {
  id: string;
  name: string;
  description: string;
  crownPowerDelta?: number;
  estateSatisfaction?: Partial<Record<EstateId, number>>;
  societalDrift?: Partial<Record<SocietalValueId, number>>;
  modifiers: Record<string, number>;
}

export interface LawCategoryDef {
  id: string;
  name: string;
  description: string;
  options: LawOptionDef[];
}

export interface ParliamentAgenda {
  id: string;
  title: string;
  description: string;
  support: number; // 0..100
  monthsRemaining: number;
  rewardEffect: string;
  estateBribeCost: Record<EstateId, number>;
}

export interface ParliamentState {
  inSession: boolean;
  cooldownMonths: number;
  agenda: ParliamentAgenda | null;
  lastOutcome?: string;
}

export interface SocietalValueState {
  value: number;  // -100..+100
  target: number; // -100..+100
}

export interface CabinetSlot {
  id: string;
  ministerName: string;
  portraitSeed: number;
  skill: number; // 30..100
  estateId: EstateId;
  mission: CabinetMissionType | null;
  targetLocationId: string | null;
  targetCountryId: string | null;
  progress: number; // 0..100
}

export interface CountryModifier {
  id: string;
  name: string;
  source: string;
  expiresYear?: number;
  effects: Record<string, number>;
}

export interface MonthlyBalance {
  taxIncome: number;
  crownIncome: number;
  tradeIncome: number;
  goldIncome: number;
  vassalIncome: number;
  mintingIncome: number;
  armyMaintenance: number;
  navyMaintenance: number;
  fortMaintenance: number;
  buildingMaintenance: number;
  courtMaintenance: number;
  interestExpense: number;
  diplomaticExpense: number;
  publicServices?: number;
  priorityExpense?: number;
  programExpense?: number;
  renewalDiscount?: number;
  renewalNeed?: number;
  renewalExpense?: number;
  colonyExpense?: number;
  totalIncome: number;
  totalExpense: number;
  netBalance: number;
}

export interface Country {
  orbitalProgram?: boolean;
  nextExpeditionDay?: number;
  interstellarProgram?: boolean;
  maintenancePolicy?: import('./strategy').MaintenancePolicy;
  maintenanceBacklog?: number;
  maintenanceUntil?: number;
  priority?: import('./strategy').Priority;
  priorityUntil?: number;
  constructionCostMod?: number;
  firstAdvances?: string[];
  eventReadyDay?: Record<string, number>;
  id: string;
  name: string;
  adjective: string;
  tag: string; // 3-letter tag e.g. FRA, ENG, TUR
  countryType: CountryType;
  rank: CountryRank;
  color: string;
  flag: CountryFlag;
  iso2?: string;
  flagSpec?: FlagSpec;
  capitalLocationId: string;
  primaryCultureId: string;
  acceptedCultureIds: string[];
  religionId: string;
  isAI: boolean;
  description: string;

  // Era-Evolving Government & Democratic Institutions
  governmentType?: GovernmentType;
  nextElectionYear?: number;
  rulingPartyName?: string;
  approvalRating?: number; // 0..100 (modern democratic counterpart to legitimacy)
  parliamentSeats?: { ruling: number; opposition: number };

  // Ruler
  ruler: Ruler;

  // Economy & Finances
  treasury: number;
  monthlyBalance: MonthlyBalance;
  loans: number;
  loanSize: number;
  inflation: number;      // 0..100
  mintingRate: number;    // 0..1

  // Realm State (Authentic EU5 ranges)
  stability: number;      // -100..+100
  legitimacy: number;     // 0..100
  prestige: number;       // -100..+100
  crownPower: number;     // 0..100
  manpower: number;
  maxManpower: number;
  availableLevies: number;
  sailors: number;
  maxSailors: number;
  diplomats: number;
  maxDiplomats: number;
  antagonism: number;     // 0..100 (EU5 Aggressive Expansion)
  warExhaustion: number;  // 0..20
  armyTradition: number;  // 0..100
  navyTradition: number;  // 0..100

  // Estates, Societal Values, Laws, Parliament, Cabinet
  estates: Record<EstateId, EstateState>;
  societalValues: Record<SocietalValueId, SocietalValueState>;
  laws: Record<string, string>; // LawCategoryId -> LawOptionId
  parliament: ParliamentState;
  cabinet: CabinetSlot[];

  // Advances & Institutions
  ageFocus: AgeFocus;
  researchedAdvanceIds: string[];
  activeResearchId: string | null;
  researchProgress: number; // 0..100
  monthlyResearchRate: number;
  embracedInstitutionIds: string[];

  // Diplomacy & IOs
  allies: string[];
  rivals: string[];
  royalMarriages: string[];
  subjects: string[];
  subjectStates?: Record<string, SubjectState>;
  overlordId: string | null;
  embargoes: string[];
  militaryAccess: string[];
  truces: Record<string, number>; // countryId -> expiry year*12 + month
  relations: Record<string, number>; // countryId -> -200..+200
  antagonismAgainst: Record<string, number>; // countryId -> 0..100
  spyNetworks: Record<string, number>; // countryId -> 0..100
  casusBellis: CasusBelli[];
  ioIds: string[];

  // Modifiers & Summaries
  modifiers: CountryModifier[];
  totalPopulation: number;
  averageControl: number;
  averageLiteracy: number;
  greatPowerScore: number;
  greatPowerRank?: number;
  quarantineActive?: boolean;
  spaceEnergy?: number;
  spaceCompute?: number;
  spaceMinerals?: number;

  // Nuclear Arsenal, Modern Power Projection & HOI4 Operations
  nuclearStockpile?: number;  // Ready nuclear warheads
  nuclearReadiness?: boolean; // Launch-capable triad/ICBM unlocked
  defconLevel?: DefconLevel;  // 5 = peacetime .. 1 = nuclear war
  carrierCount?: number;      // Cached active aircraft carriers
  militaryDoctrine?: MilitaryDoctrine;
  airWings?: number;          // Tactical/stealth strike air wings
  cruiseMissiles?: number;    // Precision long-range cruise missiles
  droneSwarms?: number;       // Autonomous strike/recon drone swarms
}

export type MilitaryStrikeType =
  | 'airstrike'
  | 'cruise_missile'
  | 'drone_swarm'
  | 'carrier_strike'
  | 'cyber_strike'
  | 'strategic_bombing'
  | 'nuclear_strike';

export type MilitaryDoctrine =
  | 'combined_arms'
  | 'blitzkrieg_spearhead'
  | 'deep_battle'
  | 'air_land_battle'
  | 'asymmetric_drone';

export type ArmyOrder =
  | 'idle'
  | 'spearhead'
  | 'frontline_attack'
  | 'entrench_defense'
  | 'garrison';

export type OrdnanceType = 'air_wing' | 'cruise_missile' | 'drone_swarm' | 'nuclear_warhead';

export interface MilitaryStrikeEvent {
  id: string;
  strikeType: MilitaryStrikeType;
  attackerId: string;
  targetLocationId: string;
  x: number;
  z: number;
  dayCount: number;
  casualties: number;
  fortDamage: number;
}

export interface CountrySummary {
  id: string;
  name: string;
  tag: string;
  color: string;
  iso2?: string;
  flagSpec?: FlagSpec;
  governmentType?: GovernmentType;
  nextElectionYear?: number;
  rulingPartyName?: string;
  approvalRating?: number;
  nuclearStockpile?: number;
  carrierCount?: number;
}

export type DefconLevel = 1 | 2 | 3 | 4 | 5;

export interface NukeStrikeEvent {
  id: string;
  attackerId: string;
  targetLocationId: string;
  x: number;
  z: number;
  dayCount: number;
  casualties: number;
}

export interface SubjectState {
  subjectCountryId: string;
  overlordCountryId: string;
  type: 'vassal' | 'march' | 'personal_union' | 'colony' | 'tributary';
  libertyDesire: number; // 0..100
  annexProgress: number; // 0..100
  isAnnexing: boolean;
}

export interface RebelFaction {
  id: string;
  countryId: string;
  name: string;
  type: 'separatist' | 'noble' | 'peasant' | 'religious' | 'revolutionary' | 'rogue_ai';
  progress: number; // 0..100 (spawns rebel army at 100)
  strength: number;
  targetLocationIds: string[];
}

export interface GreatPowerRank {
  rank: number;
  countryId: string;
  score: number;
  isHegemon?: boolean;
}

// ----------------------------------------------------------------------------
// Military, Navies, Battles & Sieges
// ----------------------------------------------------------------------------
export type UnitCategory = 'levy' | 'regular' | 'mercenary';
export type UnitType = 'infantry' | 'cavalry' | 'artillery' | 'tank' | 'aircraft' | 'mech';

export interface Regiment {
  id: string;
  name: string;
  category: UnitCategory;
  unitType: UnitType;
  strength: number;
  maxStrength: number;
  morale: number;        // 0..maxMorale
  maxMorale: number;
  experience: number;    // 0..100
  sourceLocationId?: string;
  sourcePopClass?: PopClass;
}

export interface Army {
  id: string;
  name: string;
  ownerId: string;
  locationId: string;
  targetPath: string[];   // Ordered queue of locationIds to move through
  moveProgress: number;   // 0..1 toward targetPath[0]
  regiments: Regiment[];
  morale: number;         // Average morale 0..maxMorale
  maxMorale: number;
  supplyRatio?: number;
  supplyRoute?: string[];
  supplyBottleneck?: string;
  foodSupply: number;     // Days/units of rations carried
  maxFood: number;
  isRaisedLevy: boolean;
  isRetreating: boolean;
  generalName: string | null;
  generalSkill: number;   // 0..100
  inBattleId: string | null;
  siegingLocationId: string | null;
  // HOI4 Tactical Army Orders & Planning
  order?: ArmyOrder;
  entrenchment?: number;  // 0..100 defensive fortification bonus
  planningBonus?: number; // 0..100 offensive preparation bonus
}

export type ShipType =
  | 'heavy'
  | 'light'
  | 'galley'
  | 'transport'
  | 'carrier'
  | 'submarine'
  | 'destroyer';
export type NavalMission = 'idle' | 'patrol_maritime' | 'blockade' | 'transport';

export interface ShipGroup {
  type: ShipType;
  count: number;
  hull: number; // 0..100 average integrity
}

export interface Navy {
  id: string;
  name: string;
  ownerId: string;
  locationId: string;
  targetPath: string[];
  moveProgress: number;
  ships: ShipGroup[];
  mission: NavalMission;
  morale: number;
  admiralName: string | null;
  embarkedArmyId: string | null;
}

export type BattlePhase = 'bombardment' | 'engagement';

export interface BattleFlankState {
  attackerStrength: number;
  defenderStrength: number;
  attackerMorale: number;
  defenderMorale: number;
  frontageUsed: number;
}

export interface Battle {
  id: string;
  locationId: string;
  warId: string;
  attackerCountryId: string;
  defenderCountryId: string;
  attackerArmyIds: string[];
  defenderArmyIds: string[];
  phase: BattlePhase;
  dayCount: number;
  flanks: {
    left: BattleFlankState;
    center: BattleFlankState;
    right: BattleFlankState;
    reserve: BattleFlankState;
  };
  attackerInitialStrength: number;
  defenderInitialStrength: number;
  attackerStrength: number;
  defenderStrength: number;
  attackerMorale: number;
  defenderMorale: number;
  attackerLosses: number;
  defenderLosses: number;
  terrain: TerrainType;
  riverCrossing: boolean;
  attackerDice: number;
  defenderDice: number;
}

export interface Siege {
  id: string;
  locationId: string;
  warId: string;
  besiegerCountryId: string;
  defenderCountryId: string;
  armyIds: string[];
  fortLevel: number;
  progress: number; // 0..100
  phaseDays: number;
  breach: number;   // 0..3
  garrison: number;
  maxGarrison: number;
  artilleryBonus: number;
  blockaded: boolean;
  supplyStatus: 'supplied' | 'short' | 'starving';
}

// ----------------------------------------------------------------------------
// Diplomacy, Wars & Peace Treaties
// ----------------------------------------------------------------------------
export type CasusBelliType =
  | 'conquest'
  | 'reconquest'
  | 'border_clash'
  | 'holy_war'
  | 'trade_conflict'
  | 'humiliate'
  | 'claim_throne'
  | 'imperial_ban'
  | 'imperial'
  | 'colonial'
  | 'liberation'
  | 'coalition'
  | 'orbital_supremacy'
  | 'singularity_containment';

export interface CasusBelli {
  id: string;
  type: CasusBelliType;
  targetCountryId: string;
  targetId?: string; // Alias for targetCountryId
  targetLocationId?: string;
  warGoalLocationId?: string;
  label: string;
  expiresYear: number;
  antagonismFactor: number; // e.g. 0.75 for conquest, 0.25 for reconquest
  antagonismMult?: number;
  warScoreCostMult?: number;
}

export interface War {
  id: string;
  name: string;
  casusBelliType: CasusBelliType;
  warGoalLocationId?: string;
  startDate: GameDate;
  attackerLeaderId: string;
  defenderLeaderId: string;
  attackers: string[];
  defenders: string[];
  warScore: number;        // -100..+100 (positive = attacker winning)
  battleScore: number;
  occupationScore: number;
  tickingScore: number;
  attackerCasualties: number;
  defenderCasualties: number;
}

export interface PeaceTreatyProposal {
  warId: string;
  proposerId: string;
  targetId: string;
  cedeLocationIds: string[];
  ducats: number;
  warReparations: boolean;
  humiliate: boolean;
  forceVassalize: boolean;
  releaseCountryIds: string[];
}

export interface PeaceTreatyEvaluation {
  warScoreCost: number;
  antagonismAdded: number;
  willAccept: boolean;
  acceptanceReasons: string[];
}

// ----------------------------------------------------------------------------
// International Organizations, Situations, Institutions, Advances & Events
// ----------------------------------------------------------------------------
export type IOType =
  | 'hre'
  | 'catholic_church'
  | 'personal_union'
  | 'defensive_league'
  | 'trade_league'
  | 'coalition';

export interface IOReformDef {
  id: string;
  name: string;
  cost: number;
  description: string;
  enacted: boolean;
}

export interface InternationalOrganization {
  id: string;
  type: IOType;
  name: string;
  description: string;
  leaderId: string | null;
  memberIds: string[];
  electorIds?: string[];
  electorVotes?: Record<string, string>; // electorId -> candidateId
  authority: number; // Imperial Authority / Curia Influence (0..100)
  reforms: IOReformDef[];
  targetCountryId?: string; // For coalitions
  treasury?: number;
}

export type SituationId =
  | 'black_death'
  | 'hundred_years_war'
  | 'rise_of_turks'
  | 'western_schism'
  | 'italian_wars'
  | 'reformation';

export interface SituationActionDef {
  id: string;
  label: string;
  description: string;
  costDucats: number;
  stabilityCost?: number;
  effectSummary: string;
}

export interface SituationState {
  id: SituationId;
  name: string;
  description: string;
  active: boolean;
  resolved: boolean;
  startYear: number;
  endYear?: number;
  intensity: number; // 0..100
  affectedLocationIds: string[];
  keyCountryIds: string[];
  deathsTotal?: number;
  scoreByCountry?: Record<string, number>;
  availableActions: SituationActionDef[];
  log: string[];
}

export interface InstitutionDef {
  id: string;
  name: string;
  ageId: AgeId;
  spawnYear: number;
  originLocationId?: string;
  description: string;
  bonuses: Record<string, number>;
  icon: string;
}

export interface AdvanceDef {
  id: string;
  name: string;
  ageId: AgeId;
  track: AgeFocus;
  cost: number; // Research points (e.g. 100..250)
  prerequisites: string[];
  requiredInstitutionId?: string;
  icon: string;
  description: string;
  effects: Record<string, number>;
  unlocksBuildingId?: string;
}

export interface EventChoiceEffect {
  investment?: { locationId: string; development?: number; literacy?: number; road?: number; workdays?: number };
  treasury?: number;
  stability?: number;
  legitimacy?: number;
  prestige?: number;
  manpower?: number;
  crownPower?: number;
  estateSatisfaction?: Partial<Record<EstateId, number>>;
  societalShift?: Partial<Record<SocietalValueId, number>>;
  relationChange?: { countryId?: string; delta: number };
  popGrowthDelta?: number;
  diseaseDelta?: number;
  modifier?: CountryModifier;
  summary: string;
}

export interface EventChoiceDef {
  id: string;
  label: string;
  tooltip: string;
  effects: EventChoiceEffect;
}

export interface EventDef {
  id: string;
  title: string;
  description: string;
  category: 'historical' | 'estate' | 'economy' | 'military' | 'situation' | 'flavor';
  minYear?: number;
  maxYear?: number;
  countryIds?: string[]; // Restrict to specific countries if set
  situationId?: SituationId;
  weight: number;
  oncePerGame?: boolean;
  icon: string;
  choices: EventChoiceDef[];
}

export interface ActiveEvent {
  instanceId: string;
  eventId: string;
  countryId: string;
  title: string;
  description: string;
  category: EventDef['category'];
  icon: string;
  date: GameDate;
  portraitSeed: number;
  choices: EventChoiceDef[];
}

export interface NotificationItem {
  id: string;
  date: GameDate;
  title: string;
  body: string;
  severity: 'info' | 'good' | 'warning' | 'danger';
  locationId?: string;
  countryId?: string;
}

// ----------------------------------------------------------------------------
// Static World Catalog & Full Simulation State
// ----------------------------------------------------------------------------
export interface LocationStatic {
  id: string;
  name: string;
  provinceId: string;
  areaId: string;
  regionId: string;
  continent?: ContinentId;
  polygon: Vec2[];
  centroid: Vec2;
  adjacentIds: string[];
  seaAdjacentIds: string[];
  riverEdges: Array<[Vec2, Vec2]>;
  elevation: number;
  terrain: TerrainType;
  topography: TopographyType;
  vegetation: VegetationType;
  climate: ClimateType;
  isCoastal: boolean;
  isSea: boolean;
  naturalHarbor: number;
  rgoGoodId: string;
  isColonizable?: boolean;
  hasLaunchpad?: boolean;
  landmarkName?: string;
  stateOrRegionLabel?: string;
  isMajorCity?: boolean;
  countryShortLabel?: string;
}

export interface WorldStaticData {
  locations: Record<string, LocationStatic>;
  locationOrder: string[];
  provinces: Record<string, Omit<Province, 'foodStockpile' | 'foodCapacity' | 'foodBalance' | 'granaryLevel'>>;
  areas: Record<string, Area>;
  regions: Record<string, Region>;
  rivers: RiverPath[];
  goods: Record<string, GoodDef>;
  buildings: Record<string, BuildingDef>;
  advances: Record<string, AdvanceDef>;
  institutions: Record<string, InstitutionDef>;
  privileges: Record<string, EstatePrivilegeDef>;
  lawCategories: LawCategoryDef[];
  cultures: Record<string, CultureDef>;
  religions: Record<string, ReligionDef>;
}

export interface GameState {
  seed: number;
  rngState: number;
  bookmarkId?: StartDateId;
  date: GameDate;
  dayCount: number;
  season: Season;
  currentAge: AgeId;
  paused: boolean;
  speed: SimSpeed;
  playerCountryId: string;
  multiplayerCountryIds?: string[];

  locations: Record<string, Location>;
  provinces: Record<string, Province>;
  areas: Record<string, Area>;
  regions: Record<string, Region>;
  rivers: RiverPath[];
  markets: Record<string, Market>;
  tradeRoutes: TradeRoute[];
  countries: Record<string, Country>;

  armies: Record<string, Army>;
  navies: Record<string, Navy>;
  battles: Record<string, Battle>;
  sieges: Record<string, Siege>;
  wars: Record<string, War>;
  rebelFactions?: RebelFaction[];
  greatPowerRanks?: GreatPowerRank[];
  defconLevel?: DefconLevel;
  nukeStrikes?: NukeStrikeEvent[];
  strikeEvents?: MilitaryStrikeEvent[];

  // 2-Tier Solaris / Space Conquest & Singularity Layer
  spaceBodies?: Record<string, CelestialBody>;
  spaceFleets?: Record<string, SpaceFleet>;
  spaceBattles?: SpaceBattle[];
  earthUnificationPct?: number;
  solarSystemUnlocked?: boolean;   // Tier 1: Real Sol system (already unlocked in 2026 via reusable_rockets)
  interstellarUnlocked?: boolean;  // Tier 2: Nearby fictional star systems (fusion_drives / dominance)
  spaceUnlocked?: boolean;         // Back-compat alias: solarSystemUnlocked || interstellarUnlocked
  singularity?: SingularityState;

  ios: Record<string, InternationalOrganization>;
  situations: Record<SituationId, SituationState>;
  spawnedInstitutionIds: string[];
  firedEventIds: string[];
  activeEvents: ActiveEvent[];
  notifications: NotificationItem[];
  recentAchievementIds?: string[];

  // Static reference catalogs bundled for headless sim & tests
  goods: Record<string, GoodDef>;
  buildings: Record<string, BuildingDef>;
  advances: Record<string, AdvanceDef>;
  institutions: Record<string, InstitutionDef>;
  privileges: Record<string, EstatePrivilegeDef>;
  lawCategories: LawCategoryDef[];
  cultures: Record<string, CultureDef>;
  religions: Record<string, ReligionDef>;
  events: EventDef[];
}

export interface SaveGamePayload {
  version: number;
  savedAt: string;
  state: GameState;
}

// ----------------------------------------------------------------------------
// Solaris / Space Conquest & AGI Singularity Endgame
// ----------------------------------------------------------------------------
export type CelestialBodyType =
  | 'star'
  | 'terrestrial'
  | 'gas_giant'
  | 'ice_moon'
  | 'asteroid_belt'
  | 'exoplanet';

export type SpaceStructureType = 'dyson_ring' | 'orbital_shipyard' | 'agi_sanctum' | 'defense_grid';

export type SingularityStage =
  | 'dormant'
  | 'proto_agi'
  | 'agi_awakened'
  | 'recursive_ascent'
  | 'rogue_crisis'
  | 'universal_victory';

export interface CelestialBody {
  id: string;
  name: string;
  systemId: string;
  systemName?: string;         // e.g. "Sol System", "Proxima Reach", "Vega Expanse"
  parentBodyId?: string;       // e.g. "sol_earth" for Luna, "sol_jupiter" for Europa
  isRealSolarSystem?: boolean; // true for real Sol planets/moons/belt, false for fictional nearby systems
  orbitAngle?: number;         // Initial orbital phase in radians
  type: CelestialBodyType;
  position: [number, number];
  orbitRadius: number;
  orbitSpeed: number;
  radius: number;
  color: string;
  ringColor?: string;
  ownerId: string | null;
  population: number;
  energyOutput: number;
  computeOutput: number;
  mineralsOutput: number;
  hasDysonRing: boolean;
  hasOrbitalShipyard: boolean;
  hasAgiSanctum: boolean;
  defenseStrength: number;
  colonizationProgress: number; // 0..100
  adjacentIds: string[];
  tier: 'solar' | 'interstellar';
}

export interface SpaceFleet {
  id: string;
  name: string;
  countryId: string;
  bodyId: string;
  targetPath: string[];
  moveProgress: number; // 0..1
  corvettes: number;
  cruisers: number;
  dreadnoughts: number;
  colonyShips: number;
  morale: number;   // 0..100
  strength: number;
}

export interface SpaceBattle {
  id: string;
  bodyId: string;
  attackerId: string;
  defenderId: string;
  attackerStrength: number;
  defenderStrength: number;
  dayCount: number;
}

export interface SingularityState {
  programCountryId?: string;
  nextDecisionDay?: number;
  unlockedAgi: boolean;
  stage: SingularityStage;
  alignmentScore: number;    // -100..+100 (positive = benevolent aligned, negative = rogue crisis risk)
  computePower: number;      // Total realm compute across Earth + Space
  ascensionProgress: number; // 0..100
  victorCountryId: string | null;
  victoryDate?: GameDate;
}

// ----------------------------------------------------------------------------
// Achievements
// ----------------------------------------------------------------------------
export type AchievementTier = 'bronze' | 'silver' | 'gold' | 'cosmic';
export type AchievementCategory =
  | 'conquest'
  | 'economy'
  | 'diplomacy'
  | 'exploration'
  | 'future'
  | 'multiplayer';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  tier: AchievementTier;
  points: number;
  icon: string;
  category: AchievementCategory;
}

export interface UnlockedAchievement {
  id: string;
  unlockedAt: string;
  countryId?: string;
  year?: number;
}

// ----------------------------------------------------------------------------
// Multiplayer (Firestore Rooms)
// ----------------------------------------------------------------------------
export type MultiplayerRoomStatus = 'lobby' | 'playing' | 'ended';

export interface MultiplayerPlayer {
  uid: string;
  displayName: string;
  countryId: string | null;
  ready: boolean;
  isHost: boolean;
  lastSeenAt: string;
}

export interface MultiplayerRoom {
  code: string;
  name: string;
  hostUid: string;
  hostName: string;
  bookmarkId: StartDateId;
  status: MultiplayerRoomStatus;
  isPublic: boolean;
  speed: SimSpeed;
  paused: boolean;
  players: Record<string, MultiplayerPlayer>;
  createdAt: string;
  updatedAt: string;
  latestTick: number;
}

export interface MultiplayerChatMsg {
  id: string;
  uid: string;
  senderName: string;
  countryId: string | null;
  text: string;
  createdAt: string;
}

export interface MultiplayerQueuedCmd {
  id: string;
  uid: string;
  countryId: string;
  command: unknown; // Typed as SimCommand in protocol.ts to avoid circular imports
  createdAt: string;
}

// ----------------------------------------------------------------------------
// Cloud Auth, Firestore Profiles, GCS Cloud Saves & Google Cybersecurity
// ----------------------------------------------------------------------------
export type LinkedProviderId = 'password' | 'google.com' | 'apple.com';

export interface CloudUserProfile {
  uid: string;
  email: string | null;
  attachedEmail: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providers: LinkedProviderId[];
  createdAt: string | null;
  lastLoginAt: string | null;
  unlockedAchievements?: Record<string, UnlockedAchievement>;
}

export interface CloudSaveMeta {
  id: string;
  label: string;
  countryId: string;
  countryName: string;
  gameDate: GameDate;
  savedAt: string;
  sizeBytes: number;
  storageBackend: 'gcs' | 'firestore';
  storagePath?: string;
  version: number;
}

export interface CloudSecurityStatus {
  configured: boolean;
  projectId: string | null;
  appCheckActive: boolean;
  appCheckProvider: 'recaptcha_enterprise' | 'none';
  authReady: boolean;
  firestoreReady: boolean;
  storageReady: boolean;
  securityLevel: 'hardened' | 'standard' | 'offline';
  notes: string[];
}


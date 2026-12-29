// ============================================================================
// Europa Universalis V (1337–1837) — Worker IPC Protocol & Render Contracts
// ============================================================================

import type {
  ActiveEvent,
  AgeFocus,
  AgeId,
  Army,
  ArmyOrder,
  Battle,
  CabinetMissionType,
  CasusBelliType,
  CelestialBody,
  Country,
  DefconLevel,
  EstateId,
  FlagSpec,
  GameDate,
  GameState,
  GovernmentType,
  GreatPowerRank,
  InternationalOrganization,
  Location,
  Market,
  MilitaryDoctrine,
  MilitaryStrikeEvent,
  MilitaryStrikeType,
  Navy,
  NavalMission,
  NotificationItem,
  NukeStrikeEvent,
  OrdnanceType,
  PeaceTreatyProposal,
  Province,
  RebelFaction,
  SaveGamePayload,
  Season,
  ShipType,
  Siege,
  SimSpeed,
  SingularityState,
  SituationId,
  SituationState,
  SpaceBattle,
  SpaceFleet,
  SpaceStructureType,
  StartDateId,
  TradeRoute,
  UnitType,
  War,
  WorldStaticData,
} from './types';

// ----------------------------------------------------------------------------
// Player & UI -> Simulation Commands
// ----------------------------------------------------------------------------
export type DiplomacyActionType =
  | 'improve_relations'
  | 'ally'
  | 'break_alliance'
  | 'royal_marriage'
  | 'rival'
  | 'embargo'
  | 'offer_vassalize'
  | 'fabricate_cb'
  | 'insult'
  | 'military_access';

export type IOActionType =
  | 'hre_pass_reform'
  | 'hre_improve_authority'
  | 'papacy_blessing'
  | 'papacy_indulgence'
  | 'papacy_crusade'
  | 'league_join'
  | 'league_leave';

export type EspionageActionType =
  | 'build_spy_network'
  | 'sabotage'
  | 'support_rebels'
  | 'steal_maps';

export type SpaceShipClass = 'corvette' | 'cruiser' | 'dreadnought' | 'colony_ship';

export type SingularityDecisionId =
  | 'initiate_proto_agi'
  | 'align_safety'
  | 'accelerate_compute'
  | 'contain_rogue'
  | 'launch_ascension';

export type SimCommand =
  // Lifecycle & Clock
  | { type: 'INIT_NEW_GAME'; seed?: number; playerCountryId?: string; bookmarkId?: StartDateId; multiplayerCountryIds?: string[] }
  | { type: 'START_NEW_GAME'; bookmarkId: StartDateId; seed?: number; playerCountryId?: string; multiplayerCountryIds?: string[] }
  | { type: 'SELECT_PLAYER_COUNTRY'; countryId: string; startPlaying?: boolean }
  | { type: 'SET_PLAYER_COUNTRY'; countryId: string }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_SPEED'; speed: SimSpeed }
  | { type: 'STEP_DAYS'; days: number }
  // Economy & Construction
  | { type: 'SET_MAINTENANCE'; policy: import('./strategy').MaintenancePolicy }
  | { type: 'SET_PRIORITY'; priority: import('./strategy').Priority }
  | { type: 'DEVELOP_DISTRICT'; locationId: string; district: import('./strategy').District }
  | { type: 'CANCEL_DISTRICT'; locationId: string }
  | { type: 'BUILD_BUILDING'; locationId: string; buildingId: string }
  | { type: 'CANCEL_CONSTRUCTION'; locationId: string; constructionId: string }
  | { type: 'UPGRADE_ROAD'; locationId: string }
  | { type: 'UPGRADE_FORT'; locationId: string }
  | { type: 'SET_MINTING'; rate: number }
  | { type: 'TAKE_LOAN' }
  | { type: 'REPAY_LOAN' }
  // Markets & Trade
  | { type: 'CREATE_TRADE_ROUTE'; fromMarketId: string; toMarketId: string; goodId: string; volume: number }
  | { type: 'CANCEL_TRADE_ROUTE'; routeId: string }
  | { type: 'AUTO_OPTIMIZE_TRADE' }
  // Government, Estates, Laws, Parliament, Cabinet
  | { type: 'SET_ESTATE_TAX'; estateId: EstateId; taxRate: number }
  | { type: 'GRANT_PRIVILEGE'; estateId: EstateId; privilegeId: string }
  | { type: 'REVOKE_PRIVILEGE'; estateId: EstateId; privilegeId: string }
  | { type: 'ENACT_LAW'; categoryId: string; optionId: string }
  | { type: 'CALL_PARLIAMENT'; agendaId?: string }
  | { type: 'BRIBE_PARLIAMENT_ESTATE'; estateId: EstateId }
  | { type: 'ASSIGN_CABINET'; slotId: string; mission: CabinetMissionType | null; targetLocationId?: string | null; targetCountryId?: string | null }
  | { type: 'TRANSITION_GOVERNMENT'; targetGovernment: GovernmentType }
  | { type: 'CALL_ELECTION' }
  // Military & Naval
  | { type: 'RAISE_LEVIES'; locationIds?: string[] }
  | { type: 'DISBAND_LEVIES' }
  | { type: 'RECRUIT_REGULAR'; locationId: string; unitType: UnitType }
  | { type: 'HIRE_MERCENARIES'; locationId: string }
  | { type: 'BUILD_SHIP'; locationId: string; shipType: ShipType }
  | { type: 'MOVE_ARMY'; armyId: string; targetLocationId: string }
  | { type: 'MERGE_ARMIES'; locationId: string }
  | { type: 'SPLIT_ARMY'; armyId: string }
  | { type: 'MOVE_NAVY'; navyId: string; targetLocationId: string }
  | { type: 'SET_NAVY_MISSION'; navyId: string; mission: NavalMission }
  // Nuclear Arsenal, HOI4 Military Operations & Strategic Deterrence
  | { type: 'BUILD_NUCLEAR_WARHEAD' }
  | { type: 'LAUNCH_NUKE'; targetLocationId: string; warheadCount?: number }
  | { type: 'LAUNCH_MILITARY_STRIKE'; strikeType: MilitaryStrikeType; targetLocationId: string; intensity?: number }
  | { type: 'SET_ARMY_ORDER'; armyId: string; order: ArmyOrder }
  | { type: 'SET_MILITARY_DOCTRINE'; doctrine: MilitaryDoctrine }
  | { type: 'PRODUCE_ORDNANCE'; ordnanceType: OrdnanceType }
  // Diplomacy, Espionage, Subjects, Rebels & Wars
  | { type: 'DIPLOMACY_ACTION'; targetCountryId: string; action: DiplomacyActionType }
  | { type: 'FABRICATE_CB'; targetCountryId: string; cbType?: CasusBelliType; warGoalLocationId?: string }
  | { type: 'DECLARE_WAR'; targetCountryId: string; cbType: CasusBelliType; cbId?: string; warGoalLocationId?: string; callAllies?: boolean }
  | { type: 'PROPOSE_PEACE'; proposal: PeaceTreatyProposal }
  | { type: 'COLONIZE_LOCATION'; locationId: string }
  | { type: 'ESPIONAGE_ACTION'; targetCountryId: string; action: EspionageActionType }
  | { type: 'ANNEX_SUBJECT'; subjectCountryId: string; cancel?: boolean }
  | { type: 'SUPPRESS_REBELS'; factionId: string; method: 'harsh' | 'concede' }
  // Solaris / Space Conquest & Singularity
  | { type: 'BUILD_SPACE_FLEET'; bodyId: string; shipClass: SpaceShipClass; count?: number }
  | { type: 'MOVE_SPACE_FLEET'; fleetId: string; targetBodyId: string }
  | { type: 'COLONIZE_PLANET'; fleetId: string; bodyId: string }
  | { type: 'BUILD_SPACE_STRUCTURE'; bodyId: string; structure: SpaceStructureType }
  | { type: 'SINGULARITY_DECISION'; decisionId: SingularityDecisionId }
  // International Organizations
  | { type: 'IO_ACTION'; ioId: string; action: IOActionType; targetId?: string }
  // Advances & Institutions
  | { type: 'SET_AGE_FOCUS'; focus: AgeFocus }
  | { type: 'SELECT_RESEARCH'; advanceId: string }
  | { type: 'EMBRACE_INSTITUTION'; institutionId: string }
  // Situations & Events
  | { type: 'SITUATION_ACTION'; situationId: SituationId; actionId: string }
  | { type: 'RESOLVE_EVENT'; instanceId: string; choiceId: string }
  // Multiplayer Host Command Batch
  | { type: 'APPLY_MULTIPLAYER_COMMANDS'; commands: Array<{ countryId: string; command: SimCommand }> }
  // Save / Load
  | { type: 'REQUEST_SAVE' }
  | { type: 'LOAD_SAVE'; payload: SaveGamePayload };

// ----------------------------------------------------------------------------
// Fast 60fps Renderer Frame State (Delta-friendly compact view for Three.js)
// ----------------------------------------------------------------------------
export interface RenderLocationState {
  id: string;
  ownerId: string | null;
  controllerId: string | null;
  marketId: string;
  control: number;
  proximity: number;
  totalPopulation: number;
  dominantCultureId: string;
  dominantReligionId: string;
  rgoGoodId: string;
  foodBalance: number;
  fortLevel: number;
  roadLevel: number;
  diseaseIntensity: number;
  prosperity: number;
  devastation: number;
  maritimePresence: number;
  hasTown: boolean;
  hasCastle: boolean;
  hasCathedral: boolean;
  hasPort: boolean;
  hasWindmill: boolean;
  isCapital: boolean;
  isMarketCenter: boolean;
  underSiege: boolean;
  isColonizable?: boolean;
  isTerraIncognita?: boolean;
  colonizationProgress?: number;
  colonizerCountryId?: string | null;
  institutionPct?: number;
  radiationLevel?: number;
  hasLaunchpad?: boolean;
  landmarkName?: string;
}

export interface RenderArmyState {
  id: string;
  name: string;
  ownerId: string;
  color: string;
  locationId: string;
  nextLocationId: string | null;
  moveProgress: number;
  totalStrength: number;
  moraleRatio: number;
  isRaisedLevy: boolean;
  isRetreating: boolean;
  inBattle: boolean;
  isSieging: boolean;
}

export interface RenderNavyState {
  id: string;
  name: string;
  ownerId: string;
  color: string;
  locationId: string;
  nextLocationId: string | null;
  moveProgress: number;
  shipCount: number;
  mission: NavalMission;
}

export interface RenderBattleState {
  id: string;
  locationId: string;
  attackerColor: string;
  defenderColor: string;
  attackerStrength: number;
  defenderStrength: number;
  attackerMorale: number;
  defenderMorale: number;
  phase: 'bombardment' | 'engagement';
}

export interface RenderSiegeState {
  id: string;
  locationId: string;
  besiegerColor: string;
  progress: number;
  breach: number;
}

export interface RenderTradeArc {
  id: string;
  fromLocationId: string;
  toLocationId: string;
  goodId: string;
  color: string;
  volume: number;
}

export interface RenderFrameState {
  date: GameDate;
  dayCount: number;
  season: Season;
  locations: Record<string, RenderLocationState>;
  armies: RenderArmyState[];
  navies: RenderNavyState[];
  battles: RenderBattleState[];
  sieges: RenderSiegeState[];
  tradeArcs: RenderTradeArc[];
  countryColors: Record<string, string>;
  countryNames: Record<string, string>;
  countryFlags?: Record<string, FlagSpec>;
  // Nuclear, Space & Global overlays
  defconLevel?: DefconLevel;
  nukeStrikes?: NukeStrikeEvent[];
  strikeEvents?: MilitaryStrikeEvent[];
  spaceBodies?: Record<string, CelestialBody>;
  spaceFleets?: Record<string, SpaceFleet>;
  spaceBattles?: SpaceBattle[];
  earthUnificationPct?: number;
  solarSystemUnlocked?: boolean;
  interstellarUnlocked?: boolean;
  spaceUnlocked?: boolean;
  singularity?: SingularityState;
  greatPowerRanks?: GreatPowerRank[];
}

// ----------------------------------------------------------------------------
// UI Snapshot (Dynamic Game State without immutable geometry arrays)
// ----------------------------------------------------------------------------
export type DynamicLocation = Omit<
  Location,
  'polygon' | 'centroid' | 'adjacentIds' | 'seaAdjacentIds' | 'riverEdges'
>;

export interface SimSnapshot {
  bookmarkId?: StartDateId;
  date: GameDate;
  dayCount: number;
  season: Season;
  currentAge: AgeId;
  paused: boolean;
  speed: SimSpeed;
  playerCountryId: string;

  locations: Record<string, DynamicLocation>;
  provinces: Record<string, Province>;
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

  // 2-Tier Space & Singularity Endgame
  spaceBodies?: Record<string, CelestialBody>;
  spaceFleets?: Record<string, SpaceFleet>;
  spaceBattles?: SpaceBattle[];
  earthUnificationPct?: number;
  solarSystemUnlocked?: boolean;
  interstellarUnlocked?: boolean;
  spaceUnlocked?: boolean;
  singularity?: SingularityState;

  ios: Record<string, InternationalOrganization>;
  situations: Record<SituationId, SituationState>;
  spawnedInstitutionIds: string[];
  activeEvents: ActiveEvent[];
  notifications: NotificationItem[];
  recentAchievementIds?: string[];
}

// ----------------------------------------------------------------------------
// Worker <-> Main Thread Messages
// ----------------------------------------------------------------------------
export type MainToWorkerMessage = {
  command: SimCommand;
};

export type WorkerToMainMessage =
  | {
      type: 'WORLD_READY';
      worldStatic: WorldStaticData;
      snapshot: SimSnapshot;
      renderFrame: RenderFrameState;
    }
  | {
      type: 'TICK_UPDATE';
      snapshot: SimSnapshot;
      renderFrame: RenderFrameState;
      soundHint?:
        | 'coin'
        | 'build'
        | 'march'
        | 'battle'
        | 'war'
        | 'peace'
        | 'event'
        | 'advance'
        | 'click';
    }
  | {
      type: 'SAVE_DATA';
      payload: SaveGamePayload;
    }
  | {
      type: 'ERROR';
      message: string;
    };

// Helper type for direct headless state export if needed
export type { GameState };

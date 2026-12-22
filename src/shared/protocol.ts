// ============================================================================
// Europa Universalis V (1337–1837) — Worker IPC Protocol & Render Contracts
// ============================================================================

import type {
  ActiveEvent,
  AgeFocus,
  AgeId,
  Army,
  Battle,
  CabinetMissionType,
  CasusBelliType,
  Country,
  EstateId,
  GameDate,
  GameState,
  InternationalOrganization,
  Location,
  Market,
  Navy,
  NavalMission,
  NotificationItem,
  PeaceTreatyProposal,
  Province,
  SaveGamePayload,
  Season,
  ShipType,
  Siege,
  SimSpeed,
  SituationId,
  SituationState,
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

export type SimCommand =
  // Lifecycle & Clock
  | { type: 'INIT_NEW_GAME'; seed?: number; playerCountryId?: string }
  | { type: 'SELECT_PLAYER_COUNTRY'; countryId: string; startPlaying?: boolean }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'SET_SPEED'; speed: SimSpeed }
  | { type: 'STEP_DAYS'; days: number }
  // Economy & Construction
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
  // Diplomacy & Wars
  | { type: 'DIPLOMACY_ACTION'; targetCountryId: string; action: DiplomacyActionType }
  | { type: 'DECLARE_WAR'; targetCountryId: string; cbType: CasusBelliType; warGoalLocationId?: string; callAllies?: boolean }
  | { type: 'PROPOSE_PEACE'; proposal: PeaceTreatyProposal }
  // International Organizations
  | { type: 'IO_ACTION'; ioId: string; action: IOActionType; targetId?: string }
  // Advances & Institutions
  | { type: 'SET_AGE_FOCUS'; focus: AgeFocus }
  | { type: 'SELECT_RESEARCH'; advanceId: string }
  | { type: 'EMBRACE_INSTITUTION'; institutionId: string }
  // Situations & Events
  | { type: 'SITUATION_ACTION'; situationId: SituationId; actionId: string }
  | { type: 'RESOLVE_EVENT'; instanceId: string; choiceId: string }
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
}

// ----------------------------------------------------------------------------
// UI Snapshot (Dynamic Game State without immutable geometry arrays)
// ----------------------------------------------------------------------------
export type DynamicLocation = Omit<
  Location,
  'polygon' | 'centroid' | 'adjacentIds' | 'seaAdjacentIds' | 'riverEdges'
>;

export interface SimSnapshot {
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

  ios: Record<string, InternationalOrganization>;
  situations: Record<SituationId, SituationState>;
  spawnedInstitutionIds: string[];
  activeEvents: ActiveEvent[];
  notifications: NotificationItem[];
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

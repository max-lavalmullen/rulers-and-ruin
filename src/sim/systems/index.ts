// ============================================================================
// Rulers & Ruin — Simulation Systems Facade
// Consumed by src/sim/core/engine.ts, UI helpers, and tests.
// ============================================================================

import type { GameState } from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';

import {
  handleMilitaryCommand as _handleMilitaryCommand,
  tickMilitaryDaily as _tickMilitaryDaily,
  tickMilitaryMonthly as _tickMilitaryMonthly,
  buildNuclearWarhead,
  calculateAvailableLevies,
  findLandPath,
  findSeaPath,
  launchMilitaryStrike,
  launchNuke,
  produceOrdnance,
  raiseLevies,
  disbandLevies,
  recruitRegular,
  hireMercenaries,
  buildShip,
  orderMoveArmy,
  mergeArmiesAtLocation,
  setArmyOrder,
  setMilitaryDoctrine,
  splitArmy,
  orderMoveNavy,
  setNavyMission,
} from './military';

import {
  handleDiplomacyCommand as _handleDiplomacyCommand,
  tickDiplomacyMonthly as _tickDiplomacyMonthly,
  annexSubject,
  calculateOpinion,
  declareWar,
  ensureSubjectState,
  evaluatePeaceTreaty,
  fabricateCasusBelli,
  hasActiveTruce,
  performDiplomacyAction,
  performEspionageAction,
  proposePeace,
  recalculateGreatPowerRanks,
  suppressRebels,
} from './diplomacy';

import {
  handleIOCommand as _handleIOCommand,
  tickIOsMonthly as _tickIOsMonthly,
  performIOAction,
} from './internationalOrgs';

import {
  handleAdvancesCommand as _handleAdvancesCommand,
  tickAdvancesMonthly as _tickAdvancesMonthly,
  canResearchAdvance,
  getInstitutionCoverage,
  getInstitutionEmbraceCost,
  embraceInstitution,
  selectResearch,
  setAgeFocus,
} from './advances';

import {
  handleSituationsCommand as _handleSituationsCommand,
  tickSituationsMonthly as _tickSituationsMonthly,
  CONSTITUTIONAL_EVOLUTION_EVENTS,
  performSituationAction,
  resolveEvent,
} from './situations';

import {
  handleSpaceCommand as _handleSpaceCommand,
  tickSpaceDaily as _tickSpaceDaily,
  tickSpaceMonthly as _tickSpaceMonthly,
  buildSpaceFleet,
  buildSpaceStructure,
  colonizePlanet,
  computeSpaceFleetStrength,
  ensureSpaceState,
  findSpacePath,
  getSpaceFleetShipCount,
  handleSingularityDecision,
  isInterstellarUnlocked,
  isSolarSystemUnlocked,
  moveSpaceFleet,
} from './space';

import { tickAIMonthly as _tickAIMonthly } from './ai';

import {
  areAtWar,
  areWarAllies,
  getArmyMaxStrength,
  getArmyStrength,
  getCountryModifierSum,
  getCountryWars,
  getNavyShipCount,
  getSharedWar,
  pushNotification,
  withRng,
  type SoundHint,
  type SystemCommandResult,
} from './utils';

export type { SoundHint, SystemCommandResult };

// ----------------------------------------------------------------------------
// Tick Facade (matches sim-core engine contract: (state, rng?))
// ----------------------------------------------------------------------------

export function tickMilitaryDaily(
  state: GameState,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () => _tickMilitaryDaily(state));
}

export function tickMilitaryMonthly(
  state: GameState,
  rng?: () => number,
): void {
  withRng(rng, () => _tickMilitaryMonthly(state));
}

export function tickDiplomacyMonthly(
  state: GameState,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () => _tickDiplomacyMonthly(state));
}

export function tickIOsMonthly(
  state: GameState,
  rng?: () => number,
): void {
  withRng(rng, () => _tickIOsMonthly(state));
}

export function tickAdvancesMonthly(
  state: GameState,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () => _tickAdvancesMonthly(state));
}

export function tickSituationsMonthly(
  state: GameState,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () => _tickSituationsMonthly(state));
}

export function tickSpaceDaily(
  state: GameState,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () => _tickSpaceDaily(state));
}

export function tickSpaceMonthly(
  state: GameState,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () => _tickSpaceMonthly(state));
}

export function tickAIMonthly(
  state: GameState,
  rng?: () => number,
): void {
  withRng(rng, () => _tickAIMonthly(state));
}

// ----------------------------------------------------------------------------
// Command Handler Facade (matches sim-core contract: (state, command, rng?))
// Also notifies the player if a command fails so UI feedback is always clear.
// ----------------------------------------------------------------------------

function finalizePlayerCommand(
  state: GameState,
  actorCountryId: string,
  res: SystemCommandResult | null,
): SoundHint | undefined {
  if (!res) return undefined;
  if (!res.ok && res.message) {
    if (actorCountryId === state.playerCountryId) {
      pushNotification(state, {
        title: 'Action Unavailable',
        body: res.message,
        severity: 'warning',
        countryId: actorCountryId,
      });
    }
    return undefined;
  }
  return res.soundHint;
}

export function handleMilitaryCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SoundHint | undefined {
  const actor = actorCountryId ?? state.playerCountryId;
  return withRng(rng, () =>
    finalizePlayerCommand(state, actor, _handleMilitaryCommand(state, actor, command)),
  );
}

export function handleDiplomacyCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SoundHint | undefined {
  const actor = actorCountryId ?? state.playerCountryId;
  return withRng(rng, () =>
    finalizePlayerCommand(state, actor, _handleDiplomacyCommand(state, actor, command)),
  );
}

export function handleIOCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SoundHint | undefined {
  const actor = actorCountryId ?? state.playerCountryId;
  return withRng(rng, () =>
    finalizePlayerCommand(state, actor, _handleIOCommand(state, actor, command)),
  );
}

export function handleAdvancesCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SoundHint | undefined {
  const actor = actorCountryId ?? state.playerCountryId;
  return withRng(rng, () =>
    finalizePlayerCommand(state, actor, _handleAdvancesCommand(state, actor, command)),
  );
}

export function handleSituationsCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SoundHint | undefined {
  const actor = actorCountryId ?? state.playerCountryId;
  return withRng(rng, () =>
    finalizePlayerCommand(state, actor, _handleSituationsCommand(state, actor, command)),
  );
}

export function handleSpaceCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SoundHint | undefined {
  const actor = actorCountryId ?? state.playerCountryId;
  return withRng(rng, () =>
    finalizePlayerCommand(state, actor, _handleSpaceCommand(state, actor, command)),
  );
}

/**
 * Convenience unified dispatcher for any command owned by sim/systems.
 * Returns null if the command belongs to sim/core.
 */
export function handleSystemCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
  actorCountryId?: string,
): SystemCommandResult | null {
  return withRng(rng, () => {
    const pid = actorCountryId ?? state.playerCountryId;
    return (
      _handleMilitaryCommand(state, pid, command) ??
      _handleDiplomacyCommand(state, pid, command) ??
      _handleIOCommand(state, pid, command) ??
      _handleAdvancesCommand(state, pid, command) ??
      _handleSituationsCommand(state, pid, command) ??
      _handleSpaceCommand(state, pid, command)
    );
  });
}

// ----------------------------------------------------------------------------
// Re-exported Domain Helpers (for UI panels, sim-core, and tests)
// ----------------------------------------------------------------------------
export {
  annexSubject,
  areAtWar,
  areWarAllies,
  buildNuclearWarhead,
  buildShip,
  buildSpaceFleet,
  buildSpaceStructure,
  calculateAvailableLevies,
  calculateOpinion,
  canResearchAdvance,
  colonizePlanet,
  computeSpaceFleetStrength,
  CONSTITUTIONAL_EVOLUTION_EVENTS,
  declareWar,
  disbandLevies,
  embraceInstitution,
  ensureSpaceState,
  ensureSubjectState,
  evaluatePeaceTreaty,
  fabricateCasusBelli,
  findLandPath,
  findSeaPath,
  findSpacePath,
  getArmyMaxStrength,
  getArmyStrength,
  getCountryModifierSum,
  getCountryWars,
  getInstitutionCoverage,
  getInstitutionEmbraceCost,
  getNavyShipCount,
  getSharedWar,
  getSpaceFleetShipCount,
  handleSingularityDecision,
  hasActiveTruce,
  hireMercenaries,
  isInterstellarUnlocked,
  isSolarSystemUnlocked,
  launchMilitaryStrike,
  launchNuke,
  mergeArmiesAtLocation,
  moveSpaceFleet,
  orderMoveArmy,
  orderMoveNavy,
  performDiplomacyAction,
  performEspionageAction,
  performIOAction,
  performSituationAction,
  produceOrdnance,
  proposePeace,
  pushNotification,
  raiseLevies,
  recalculateGreatPowerRanks,
  recruitRegular,
  resolveEvent,
  selectResearch,
  setAgeFocus,
  setArmyOrder,
  setMilitaryDoctrine,
  setNavyMission,
  splitArmy,
  suppressRebels,
};

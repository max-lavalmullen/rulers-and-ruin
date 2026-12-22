// ============================================================================
// EU5 Simulation Systems Facade
// Consumed by src/sim/core/engine.ts, UI helpers, and tests.
// ============================================================================

import type { GameState } from '../../shared/types';
import type { SimCommand } from '../../shared/protocol';

import {
  handleMilitaryCommand as _handleMilitaryCommand,
  tickMilitaryDaily as _tickMilitaryDaily,
  tickMilitaryMonthly as _tickMilitaryMonthly,
  calculateAvailableLevies,
  findLandPath,
  findSeaPath,
  raiseLevies,
  disbandLevies,
  recruitRegular,
  hireMercenaries,
  buildShip,
  orderMoveArmy,
  mergeArmiesAtLocation,
  splitArmy,
  orderMoveNavy,
  setNavyMission,
} from './military';

import {
  handleDiplomacyCommand as _handleDiplomacyCommand,
  tickDiplomacyMonthly as _tickDiplomacyMonthly,
  calculateOpinion,
  hasActiveTruce,
  performDiplomacyAction,
  declareWar,
  evaluatePeaceTreaty,
  proposePeace,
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
  performSituationAction,
  resolveEvent,
} from './situations';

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
  res: SystemCommandResult | null,
): SoundHint | undefined {
  if (!res) return undefined;
  if (!res.ok && res.message) {
    pushNotification(state, {
      title: 'Action Unavailable',
      body: res.message,
      severity: 'warning',
      countryId: state.playerCountryId,
    });
    return undefined;
  }
  return res.soundHint;
}

export function handleMilitaryCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () =>
    finalizePlayerCommand(state, _handleMilitaryCommand(state, state.playerCountryId, command)),
  );
}

export function handleDiplomacyCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () =>
    finalizePlayerCommand(state, _handleDiplomacyCommand(state, state.playerCountryId, command)),
  );
}

export function handleIOCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () =>
    finalizePlayerCommand(state, _handleIOCommand(state, state.playerCountryId, command)),
  );
}

export function handleAdvancesCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () =>
    finalizePlayerCommand(state, _handleAdvancesCommand(state, state.playerCountryId, command)),
  );
}

export function handleSituationsCommand(
  state: GameState,
  command: SimCommand,
  rng?: () => number,
): SoundHint | undefined {
  return withRng(rng, () =>
    finalizePlayerCommand(state, _handleSituationsCommand(state, state.playerCountryId, command)),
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
): SystemCommandResult | null {
  return withRng(rng, () => {
    const pid = state.playerCountryId;
    return (
      _handleMilitaryCommand(state, pid, command) ??
      _handleDiplomacyCommand(state, pid, command) ??
      _handleIOCommand(state, pid, command) ??
      _handleAdvancesCommand(state, pid, command) ??
      _handleSituationsCommand(state, pid, command)
    );
  });
}

// ----------------------------------------------------------------------------
// Re-exported Domain Helpers (for UI panels, sim-core, and tests)
// ----------------------------------------------------------------------------
export {
  areAtWar,
  areWarAllies,
  buildShip,
  calculateAvailableLevies,
  calculateOpinion,
  canResearchAdvance,
  declareWar,
  disbandLevies,
  embraceInstitution,
  evaluatePeaceTreaty,
  findLandPath,
  findSeaPath,
  getArmyMaxStrength,
  getArmyStrength,
  getCountryModifierSum,
  getCountryWars,
  getInstitutionCoverage,
  getInstitutionEmbraceCost,
  getNavyShipCount,
  getSharedWar,
  hasActiveTruce,
  hireMercenaries,
  mergeArmiesAtLocation,
  orderMoveArmy,
  orderMoveNavy,
  performDiplomacyAction,
  performIOAction,
  performSituationAction,
  proposePeace,
  pushNotification,
  raiseLevies,
  recruitRegular,
  resolveEvent,
  selectResearch,
  setAgeFocus,
  setNavyMission,
  splitArmy,
};

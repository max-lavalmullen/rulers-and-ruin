// ============================================================================
// Rulers & Ruin Simulation Web Worker Host
// Runs SimulationEngine off the main UI/WebGPU thread with speed-scaled ticks.
// ============================================================================

import { SPEED_TICK_MS } from '../shared/constants';
import type {
  MainToWorkerMessage,
  WorkerToMainMessage,
} from '../shared/protocol';
import { SimulationEngine } from './core/engine';

let engine: SimulationEngine | null = null;
let tickTimer: ReturnType<typeof setTimeout> | null = null;

function post(msg: WorkerToMainMessage): void {
  self.postMessage(msg);
}

function stopLoop(): void {
  if (tickTimer !== null) {
    clearTimeout(tickTimer);
    tickTimer = null;
  }
}

function scheduleNextTick(): void {
  stopLoop();
  if (!engine || engine.state.paused) return;

  const delayMs = SPEED_TICK_MS[engine.state.speed] ?? 130;
  tickTimer = setTimeout(() => {
    tickTimer = null;
    if (!engine || engine.state.paused) return;

    try {
      const soundHint = engine.stepDay();
      post({
        type: 'TICK_UPDATE',
        snapshot: engine.getSnapshot(),
        renderFrame: engine.getRenderFrame(),
        soundHint,
      });
    } catch (err) {
      engine.state.paused = true;
      post({
        type: 'ERROR',
        message: `Simulation tick failed: ${err instanceof Error ? err.message : String(err)}`,
      });
      return;
    }

    scheduleNextTick();
  }, delayMs);
}

self.onmessage = (event: MessageEvent<MainToWorkerMessage>) => {
  const payload = event.data;
  if (!payload || !payload.command) return;

  try {
    const cmd = payload.command;

    if (!engine) {
      if (cmd.type === 'INIT_NEW_GAME') {
        engine = new SimulationEngine(
          cmd.seed ?? 1337,
          cmd.playerCountryId,
          cmd.bookmarkId ?? '1337',
          cmd.multiplayerCountryIds,
        );
        post({
          type: 'WORLD_READY',
          worldStatic: engine.getWorldStatic(),
          snapshot: engine.getSnapshot(),
          renderFrame: engine.getRenderFrame(),
        });
        scheduleNextTick();
        return;
      }
      if (cmd.type === 'START_NEW_GAME') {
        engine = new SimulationEngine(
          cmd.seed ?? 1337,
          cmd.playerCountryId,
          cmd.bookmarkId,
          cmd.multiplayerCountryIds,
        );
        post({
          type: 'WORLD_READY',
          worldStatic: engine.getWorldStatic(),
          snapshot: engine.getSnapshot(),
          renderFrame: engine.getRenderFrame(),
        });
        scheduleNextTick();
        return;
      }
      if (cmd.type === 'LOAD_SAVE') {
        engine = new SimulationEngine(1337, 'france', '1337');
        engine.loadSavePayload(cmd.payload);
        post({
          type: 'WORLD_READY',
          worldStatic: engine.getWorldStatic(),
          snapshot: engine.getSnapshot(),
          renderFrame: engine.getRenderFrame(),
        });
        scheduleNextTick();
        return;
      }
      engine = new SimulationEngine(1337, 'france', '1337');
    }

    const outcome = engine.dispatch(cmd);

    if (outcome.kind === 'WORLD_READY') {
      post({
        type: 'WORLD_READY',
        worldStatic: engine.getWorldStatic(),
        snapshot: engine.getSnapshot(),
        renderFrame: engine.getRenderFrame(),
      });
    } else if (outcome.kind === 'SAVE_DATA' && outcome.savePayload) {
      post({
        type: 'SAVE_DATA',
        payload: outcome.savePayload,
      });
    } else {
      post({
        type: 'TICK_UPDATE',
        snapshot: engine.getSnapshot(),
        renderFrame: engine.getRenderFrame(),
        soundHint: outcome.soundHint,
      });
    }

    // Reschedule loop to reflect any pause/resume/speed changes
    if (engine.state.paused) {
      stopLoop();
    } else {
      scheduleNextTick();
    }
  } catch (err) {
    post({
      type: 'ERROR',
      message: `Command handling failed: ${err instanceof Error ? err.message : String(err)}`,
    });
  }
};

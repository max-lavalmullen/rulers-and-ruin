import React, { useEffect, useRef } from 'react';
import { MapEngine } from './renderer';
import { GameHUD } from './ui';
import { useGameStore } from './store/gameStore';
import { soundEngine } from './audio/soundEngine';

export function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MapEngine | null>(null);

  const worldStatic = useGameStore((s) => s.worldStatic);
  const renderFrame = useGameStore((s) => s.renderFrame);
  const snapshot = useGameStore((s) => s.snapshot);
  const viewLayer = useGameStore((s) => s.viewLayer);
  const mapMode = useGameStore((s) => s.mapMode);
  const selectedLocationId = useGameStore((s) => s.selectedLocationId);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectedArmyId = useGameStore((s) => s.selectedArmyId);
  const selectedNavyId = useGameStore((s) => s.selectedNavyId);
  const selectedSpaceBodyId = useGameStore((s) => s.selectedSpaceBodyId);
  const selectedSpaceFleetId = useGameStore((s) => s.selectedSpaceFleetId);
  const cameraFocusLocationId = useGameStore((s) => s.cameraFocusLocationId);
  const cameraFocusNonce = useGameStore((s) => s.cameraFocusNonce);
  const initWorker = useGameStore((s) => s.initWorker);
  const initCloudAuth = useGameStore((s) => s.initCloudAuth);

  // 1. Boot the headless simulation Web Worker & Cloud Auth / Achievements / MP services once
  useEffect(() => {
    initWorker(1337, '1337');
    initCloudAuth();
  }, [initWorker, initCloudAuth]);

  // 2. Mount the WebGPU/WebGL2 3D Earth Diorama + Solaris Space MapEngine
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new MapEngine({
      onHoverLocation: (locationId) => {
        useGameStore.getState().setHoveredLocation(locationId);
      },
      onSelectLocation: (locationId) => {
        useGameStore.getState().selectLocation(locationId);
      },
      onSelectCountry: (countryId) => {
        useGameStore.getState().selectCountry(countryId);
      },
      onSelectArmy: (armyId) => {
        useGameStore.getState().selectArmy(armyId);
      },
      onSelectNavy: (navyId) => {
        useGameStore.getState().selectNavy(navyId);
      },
      onMoveOrder: (armyId, targetLocationId) => {
        soundEngine.play('march');
        useGameStore.getState().sendCommand({
          type: 'MOVE_ARMY',
          armyId,
          targetLocationId,
        });
      },
      onMoveNavyOrder: (navyId, targetLocationId) => {
        soundEngine.play('click');
        useGameStore.getState().sendCommand({
          type: 'MOVE_NAVY',
          navyId,
          targetLocationId,
        });
      },
      onSelectSpaceBody: (bodyId) => {
        useGameStore.getState().selectSpaceBody(bodyId);
      },
      onSelectSpaceFleet: (fleetId) => {
        useGameStore.getState().selectSpaceFleet(fleetId);
      },
      onMoveSpaceFleet: (fleetId, targetBodyId) => {
        soundEngine.play('march');
        useGameStore.getState().sendCommand({
          type: 'MOVE_SPACE_FLEET',
          fleetId,
          targetBodyId,
        });
      },
      onStats: (backend, fps) => {
        useGameStore.getState().setRendererStats(backend, fps);
      },
    });

    engineRef.current = engine;
    engine.mount(host);

    // Sync any state already loaded before mount finished
    const st = useGameStore.getState();
    if (st.worldStatic) {
      engine.setWorldData(st.worldStatic);
    }
    if (st.renderFrame) {
      engine.updateSnapshot(st.renderFrame, st.snapshot);
    }
    engine.setViewLayer(st.viewLayer);
    engine.setMapMode(st.mapMode);
    engine.selectLocation(st.selectedLocationId);
    engine.selectCountry(st.selectedCountryId);
    engine.selectArmy(st.selectedArmyId);
    engine.selectNavy(st.selectedNavyId);
    engine.selectSpaceBody(st.selectedSpaceBodyId);
    engine.selectSpaceFleet(st.selectedSpaceFleetId);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // 3. Push immutable world geometry & catalogs into MapEngine on initial load & bookmark changes
  useEffect(() => {
    if (worldStatic && engineRef.current) {
      engineRef.current.setWorldData(worldStatic);
    }
  }, [worldStatic]);

  // 4. Push per-tick renderFrame + snapshot updates into MapEngine
  useEffect(() => {
    if (renderFrame && engineRef.current) {
      engineRef.current.updateSnapshot(renderFrame, snapshot);
    }
  }, [renderFrame, snapshot]);

  // 5. Sync Earth/Space layer, 18 map modes & selections
  useEffect(() => {
    engineRef.current?.setViewLayer(viewLayer);
  }, [viewLayer]);

  useEffect(() => {
    engineRef.current?.setMapMode(mapMode);
  }, [mapMode]);

  useEffect(() => {
    engineRef.current?.selectLocation(selectedLocationId);
  }, [selectedLocationId]);

  useEffect(() => {
    engineRef.current?.selectCountry(selectedCountryId);
  }, [selectedCountryId]);

  useEffect(() => {
    engineRef.current?.selectArmy(selectedArmyId);
  }, [selectedArmyId]);

  useEffect(() => {
    engineRef.current?.selectNavy(selectedNavyId);
  }, [selectedNavyId]);

  useEffect(() => {
    engineRef.current?.selectSpaceBody(selectedSpaceBodyId);
  }, [selectedSpaceBodyId]);

  useEffect(() => {
    engineRef.current?.selectSpaceFleet(selectedSpaceFleetId);
  }, [selectedSpaceFleetId]);

  // 6. Smooth camera focus transitions requested by UI
  useEffect(() => {
    if (cameraFocusLocationId && cameraFocusNonce > 0 && engineRef.current) {
      engineRef.current.focusLocation(cameraFocusLocationId);
    }
  }, [cameraFocusLocationId, cameraFocusNonce]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#73c5e0]">
      {/* Full-viewport interactive 3D WebGPU/WebGL2 Earth Diorama + Solaris Space Canvas */}
      <div
        ref={canvasHostRef}
        className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing"
        data-testid="map-canvas-host"
      />

      {/* Cozy Illustrated Grand Strategy HUD, Auth Gate, Lobby & Modals */}
      <GameHUD />
    </div>
  );
}

export default App;

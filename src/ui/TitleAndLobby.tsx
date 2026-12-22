// ============================================================================
// 1337 Title Screen & Interactive Nation Picker Lobby
// Floats smoothly over the live 3D storybook diorama map
// ============================================================================

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Cloud,
  Compass,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { FEATURED_1337_COUNTRIES } from '../shared/constants';
import { useGameStore } from '../store/gameStore';
import { FlagShield, ResourceIcon } from './CuteIcons';
import { PortraitAvatar } from './PortraitAvatar';
import { formatDucats, formatPop, titleCase } from './formatters';

export const TitleAndLobby: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const startCampaign = useGameStore((s) => s.startCampaign);
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const loadSavedGame = useGameStore((s) => s.loadSavedGame);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const openAuthModal = useGameStore((s) => s.openAuthModal);
  const rendererBackend = useGameStore((s) => s.rendererBackend);
  const fps = useGameStore((s) => s.fps);

  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const allCountries = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.countries).sort(
      (a, b) => b.totalPopulation - a.totalPopulation
    );
  }, [snapshot]);

  const displayedCountries = useMemo(() => {
    if (!snapshot) return [];
    const q = search.trim().toLowerCase();
    if (q) {
      return allCountries.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.tag.toLowerCase().includes(q) ||
          c.ruler.name.toLowerCase().includes(q)
      );
    }
    if (showAll) return allCountries;
    const featured = FEATURED_1337_COUNTRIES.map((id) => snapshot.countries[id]).filter(
      Boolean
    );
    return featured.length > 0 ? featured : allCountries.slice(0, 14);
  }, [snapshot, allCountries, search, showAll]);

  if (!snapshot || !worldStatic) return null;

  const activeCountry =
    (selectedCountryId && snapshot.countries[selectedCountryId]) ||
    displayedCountries[0] ||
    allCountries[0];

  const activeCapital = activeCountry
    ? snapshot.locations[activeCountry.capitalLocationId]
    : null;
  const activeReligion = activeCountry
    ? worldStatic.religions[activeCountry.religionId]
    : null;
  const activeCulture = activeCountry
    ? worldStatic.cultures[activeCountry.primaryCultureId]
    : null;

  const ownedLocationCount = activeCountry
    ? Object.values(snapshot.locations).filter(
        (l) => l.ownerId === activeCountry.id && !l.isSea
      ).length
    : 0;

  const activeSituations = activeCountry
    ? Object.values(snapshot.situations).filter(
        (s) => s.keyCountryIds.includes(activeCountry.id)
      )
    : [];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4">
      {/* Top Floating Storybook Banner */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto parchment-panel animate-cozy-pop flex items-center gap-3.5 px-5 py-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-[#4a3525] bg-gradient-to-b from-[#fad06b] to-[#e09e2d] shadow-sm">
            <Compass className="h-6 w-6 text-[#4a3525]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#4a3525]">
                Rulers &amp; Ruin
              </h1>
              <span className="rounded-full border-2 border-[#4a3525] bg-[#fad06b] px-2.5 py-0.5 font-display text-xs font-bold text-[#3d2410]">
                1337–1837
              </span>
            </div>
            <p className="text-xs font-semibold text-[#755841]">
              Cozy Storybook Grand Strategy · Pick any realm on the 3D map to begin!
            </p>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => openAuthModal()}
            className={`storybook-btn px-3.5 py-2 text-xs ${
              cloudUser ? 'storybook-btn-emerald' : 'storybook-btn-gold'
            }`}
            title="Sign in with Email, Google (Gmail), or Apple & sync Cloud Saves"
          >
            <Cloud className="h-4 w-4" />
            {cloudUser
              ? cloudUser.displayName || cloudUser.email || 'Cloud Account'
              : 'Sign In / Cloud Saves'}
          </button>
          {hasSavedGame && (
            <button
              onClick={() => loadSavedGame()}
              className="storybook-btn storybook-btn-emerald px-3.5 py-2 text-xs"
            >
              <RotateCcw className="h-4 w-4" />
              Load Saved Campaign
            </button>
          )}
          <div className="parchment-panel flex items-center gap-2 px-3 py-1.5 text-xs font-bold text-[#4a3525]">
            <span
              className={`h-2.5 w-2.5 rounded-full border border-[#4a3525] ${
                rendererBackend === 'webgpu'
                  ? 'bg-[#5ec27a]'
                  : rendererBackend === 'webgl2'
                    ? 'bg-[#f4c152]'
                    : 'bg-[#a8a29e]'
              }`}
            />
            <span className="uppercase">
              {rendererBackend === 'initializing' ? 'GPU...' : rendererBackend}
            </span>
            <span className="text-[#755841]">· {fps} FPS</span>
          </div>
        </div>
      </div>

      {/* Middle Left & Right Floating Picker Cards */}
      <div className="my-auto flex items-center justify-between gap-4 py-3">
        {/* Left: Featured 1337 Starts Picker */}
        <div className="pointer-events-auto parchment-panel animate-cozy-pop flex max-h-[70vh] w-[300px] flex-col overflow-hidden">
          <div className="ribbon-header flex items-center justify-between px-4 py-2.5">
            <span className="font-display text-sm font-bold flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" />
              1337 Realms ({allCountries.length})
            </span>
            <button
              onClick={() => setShowAll((v) => !v)}
              className="rounded-lg border border-[#4a3525] bg-[#fff8e7] px-2 py-0.5 text-[11px] font-bold text-[#4a3525] hover:bg-[#f7cf6d]"
            >
              {showAll ? 'Featured' : 'All'}
            </button>
          </div>

          <div className="border-b-2 border-[#e3cfa6] bg-[#fdf3dc] px-3 py-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#755841]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search nation or ruler..."
                className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] py-1.5 pr-3 pl-8 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
              />
            </div>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {displayedCountries.map((country) => {
              const isSelected = activeCountry?.id === country.id;
              return (
                <button
                  key={country.id}
                  onClick={() => selectCountry(country.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition-all ${
                    isSelected
                      ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525]'
                      : 'border-transparent bg-[#fffcf3] hover:border-[#cbb28b] hover:bg-[#fdf5e2]'
                  }`}
                >
                  <FlagShield flag={country.flag} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-display text-sm font-bold text-[#4a3525]">
                        {country.name}
                      </span>
                      <span className="rounded-md bg-[#f4e4c1] px-1.5 py-0.5 text-[10px] font-extrabold text-[#755841]">
                        {country.tag}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#755841]">
                      <span>{formatPop(country.totalPopulation)} pops</span>
                      <span>·</span>
                      <span className="truncate">{titleCase(country.rank)}</span>
                    </div>
                  </div>
                </button>
              );
            })}
            {displayedCountries.length === 0 && (
              <div className="py-8 text-center text-xs font-semibold text-[#755841]">
                No realm matches &ldquo;{search}&rdquo;
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Nation Inspector & Start Button */}
        {activeCountry && (
          <div className="pointer-events-auto parchment-panel animate-cozy-pop flex max-h-[72vh] w-[355px] flex-col overflow-hidden">
            <div className="ribbon-header flex items-center justify-between px-4 py-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <FlagShield flag={activeCountry.flag} size={32} />
                <div className="min-w-0">
                  <h2 className="truncate font-display text-lg font-bold leading-tight text-[#3d2410]">
                    {activeCountry.name}
                  </h2>
                  <div className="text-[11px] font-bold text-[#5a391a]">
                    {titleCase(activeCountry.rank)} · {titleCase(activeCountry.countryType)}
                  </div>
                </div>
              </div>
              <span className="rounded-lg border border-[#4a3525] bg-[#fff8e7] px-2 py-0.5 font-display text-xs font-bold">
                1337
              </span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
              {/* Chibi Ruler Card */}
              <div className="parchment-card flex items-center gap-3 p-2.5">
                <PortraitAvatar
                  seed={activeCountry.ruler.portraitSeed}
                  size={60}
                  rank={activeCountry.rank}
                  cultureId={activeCountry.ruler.cultureId}
                  religionId={activeCountry.ruler.religionId}
                  mood="happy"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-[#755841]">
                    {activeCountry.ruler.title} · Age {activeCountry.ruler.age}
                  </div>
                  <div className="truncate font-display text-base font-bold text-[#4a3525]">
                    {activeCountry.ruler.name}
                  </div>
                  <div className="text-[11px] font-semibold text-[#755841]">
                    House of {activeCountry.ruler.dynasty}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-extrabold">
                    <span className="rounded-md border border-[#cbb28b] bg-[#fff3d1] px-1.5 py-0.5 text-[#8c5a18]">
                      ADM {activeCountry.ruler.admin}
                    </span>
                    <span className="rounded-md border border-[#cbb28b] bg-[#e1f1fa] px-1.5 py-0.5 text-[#2c668a]">
                      DIP {activeCountry.ruler.diplo}
                    </span>
                    <span className="rounded-md border border-[#cbb28b] bg-[#fbe4e1] px-1.5 py-0.5 text-[#9c3228]">
                      MIL {activeCountry.ruler.mil}
                    </span>
                  </div>
                </div>
              </div>

              {/* Key 1337 Starting Metrics */}
              <div className="grid grid-cols-2 gap-2">
                <div className="parchment-card flex items-center gap-2 px-2.5 py-2">
                  <Users className="h-4 w-4 text-[#5f9e64]" />
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#755841]">Population</div>
                    <div className="font-display text-sm font-bold">
                      {formatPop(activeCountry.totalPopulation)}
                    </div>
                  </div>
                </div>
                <div className="parchment-card flex items-center gap-2 px-2.5 py-2">
                  <ResourceIcon type="ducats" size={18} />
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#755841]">Treasury</div>
                    <div className="font-display text-sm font-bold">
                      {formatDucats(activeCountry.treasury)} d
                    </div>
                  </div>
                </div>
                <div className="parchment-card flex items-center gap-2 px-2.5 py-2">
                  <ResourceIcon type="levies" size={18} />
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#755841]">Levies</div>
                    <div className="font-display text-sm font-bold">
                      {formatPop(activeCountry.availableLevies)}
                    </div>
                  </div>
                </div>
                <div className="parchment-card flex items-center gap-2 px-2.5 py-2">
                  <ResourceIcon type="control" size={18} />
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#755841]">Locations</div>
                    <div className="font-display text-sm font-bold">
                      {ownedLocationCount} · {Math.round(activeCountry.averageControl)}% Ctrl
                    </div>
                  </div>
                </div>
              </div>

              {/* Culture, Faith & Capital */}
              <div className="parchment-card flex flex-wrap gap-1.5 px-2.5 py-2 text-[11px] font-bold">
                {activeCapital && (
                  <span className="rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[#4a3525]">
                    Capital: {activeCapital.name}
                  </span>
                )}
                {activeReligion && (
                  <span className="flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[#4a3525]">
                    <span
                      className="h-2 w-2 rounded-full border border-[#4a3525]"
                      style={{ backgroundColor: activeReligion.color }}
                    />
                    {activeReligion.name}
                  </span>
                )}
                {activeCulture && (
                  <span className="flex items-center gap-1 rounded-lg bg-[#f4e4c1] px-2 py-0.5 text-[#4a3525]">
                    <span
                      className="h-2 w-2 rounded-full border border-[#4a3525]"
                      style={{ backgroundColor: activeCulture.color }}
                    />
                    {activeCulture.name}
                  </span>
                )}
              </div>

              {/* Storybook Description */}
              <div className="parchment-card p-2.5 text-xs leading-relaxed font-semibold text-[#5e4430]">
                <div className="mb-1 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-[#8c6747]">
                  <BookOpen className="h-3.5 w-3.5" />
                  1337 Chronicle
                </div>
                {activeCountry.description}
              </div>

              {/* Involved Situations */}
              {activeSituations.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-[#755841]">
                    Historic Situations
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {activeSituations.map((sit) => (
                      <span
                        key={sit.id}
                        className="rounded-lg border border-[#c75c5c] bg-[#fdebe8] px-2 py-0.5 text-[11px] font-bold text-[#9c3228]"
                      >
                        {sit.name}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Big Golden Start Campaign Button */}
            <div className="border-t-2 border-[#cbb28b] bg-[#f4e4c1] p-3">
              <button
                onClick={() => startCampaign(activeCountry.id)}
                className="storybook-btn storybook-btn-gold w-full py-3 text-base"
              >
                <Play className="h-5 w-5 fill-current" />
                Start Campaign (1337)
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Hint Pill */}
      <div className="flex justify-center">
        <div className="pointer-events-auto parchment-panel px-4 py-1.5 text-xs font-bold text-[#5e4430]">
          Drag to pan · Scroll to zoom · Click any nation on the 3D diorama map to inspect!
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 7-Era & 6-Continent Interactive Lobby & Nation Picker
// Floats smoothly over the live 3D storybook Earth diorama map
// ============================================================================

import { openingBrief } from './StrategicPlanning';
import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Cloud,
  Compass,
  Globe,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  START_BOOKMARKS,
  START_BOOKMARKS_BY_ID,
  getGovernmentDef,
} from '../shared/constants';
import type { ContinentId } from '../shared/types';
import { getAppEnv } from '../cloud';
import { useGameStore } from '../store/gameStore';
import { FlagShield, ResourceIcon } from './CuteIcons';
import { PortraitAvatar } from './PortraitAvatar';
import { formatDucats, formatPop, titleCase } from './formatters';

const CONTINENT_TABS: Array<{ id: 'all' | ContinentId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'europe', label: 'Europe' },
  { id: 'asia', label: 'Asia' },
  { id: 'africa', label: 'Africa' },
  { id: 'north_america', label: 'N. America' },
  { id: 'south_america', label: 'S. America' },
  { id: 'oceania', label: 'Oceania' },
];

export const TitleAndLobby: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const activeBookmark = useGameStore((s) => s.activeBookmark);
  const setActiveBookmark = useGameStore((s) => s.setActiveBookmark);
  const selectedCountryId = useGameStore((s) => s.selectedCountryId);
  const selectCountry = useGameStore((s) => s.selectCountry);
  const startCampaign = useGameStore((s) => s.startCampaign);
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const loadSavedGame = useGameStore((s) => s.loadSavedGame);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const openAuthModal = useGameStore((s) => s.openAuthModal);
  const openAchievementsModal = useGameStore((s) => s.openAchievementsModal);
  const unlockedAchievements = useGameStore((s) => s.unlockedAchievements);
  const openMultiplayerModal = useGameStore((s) => s.openMultiplayerModal);
  const mpRoom = useGameStore((s) => s.mpRoom);

  const [search, setSearch] = useState('');
  const [continent, setContinent] = useState<'all' | ContinentId>('all');
  const [showAll, setShowAll] = useState(false);

  const bookmarkMeta = START_BOOKMARKS_BY_ID[activeBookmark] ?? START_BOOKMARKS[0];
  const unlockedCount = Object.keys(unlockedAchievements).length;

  const allCountries = useMemo(() => {
    if (!snapshot) return [];
    return Object.values(snapshot.countries).sort(
      (a, b) => b.totalPopulation - a.totalPopulation
    );
  }, [snapshot]);

  const displayedCountries = useMemo(() => {
    if (!snapshot || !worldStatic) return [];
    const q = search.trim().toLowerCase();

    const matchesContinent = (countryId: string) => {
      if (continent === 'all') return true;
      const capId = snapshot.countries[countryId]?.capitalLocationId;
      const capStatic = capId ? worldStatic.locations[capId] : null;
      const capDyn = capId ? snapshot.locations[capId] : null;
      const c = capStatic?.continent ?? capDyn?.continent;
      return c === continent;
    };

    if (q) {
      return allCountries.filter(
        (c) =>
          matchesContinent(c.id) &&
          (c.name.toLowerCase().includes(q) ||
            c.tag.toLowerCase().includes(q) ||
            c.ruler.name.toLowerCase().includes(q))
      );
    }

    if (continent !== 'all' || showAll) {
      return allCountries.filter((c) => matchesContinent(c.id));
    }

    const featured = bookmarkMeta.featuredCountryIds
      .map((id) => snapshot.countries[id])
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    return featured.length > 0 ? featured : allCountries.slice(0, 14);
  }, [snapshot, worldStatic, allCountries, search, continent, showAll, bookmarkMeta]);

  if (!snapshot || !worldStatic) return null;

  const activeCountry =
    (selectedCountryId && snapshot.countries[selectedCountryId]) ||
    displayedCountries[0] ||
    allCountries[0];

  const activeGov = activeCountry ? getGovernmentDef(activeCountry.governmentType) : null;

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
    ? Object.values(snapshot.situations).filter((s) =>
        s.keyCountryIds.includes(activeCountry.id)
      )
    : [];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3.5">
      {/* Top Row: Brand Crest + Actions + 7 Start-Date Bookmarks */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="pointer-events-auto parchment-panel animate-cozy-pop flex items-center gap-3 px-4 py-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border-2 border-[#4a3525] bg-gradient-to-b from-[#fad06b] to-[#e09e2d] shadow-sm">
              <Compass className="h-5 w-5 text-[#4a3525]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#4a3525]">
                  Rulers &amp; Ruin
                </h1>
                <span className="rounded-full border-2 border-[#4a3525] bg-[#fad06b] px-2.5 py-0.5 font-display text-xs font-bold text-[#3d2410]">
                  {bookmarkMeta.year} · {bookmarkMeta.eraLabel}
                </span>
                {getAppEnv() === 'dev' && (
                  <span className="rounded-full border border-[#9c3228] bg-[#d95d52] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase text-white">
                    DEV
                  </span>
                )}
              </div>
              <p className="text-xs font-semibold text-[#755841]">
                {bookmarkMeta.title} — {bookmarkMeta.subtitle}
              </p>
            </div>
          </div>

          {/* Right Utility Bar (Achievements, Multiplayer, Cloud Account, Load) — NO WebGPU oval */}
          <div className="pointer-events-auto flex flex-wrap items-center gap-2">
            <button
              onClick={openAchievementsModal}
              className="storybook-btn px-3 py-2 text-xs"
              title="Hall of Achievements"
            >
              <Trophy className="h-4 w-4 text-[#d98a38]" />
              Achievements ({unlockedCount}/{ACHIEVEMENTS.length})
            </button>
            <button
              onClick={openMultiplayerModal}
              className={`storybook-btn px-3 py-2 text-xs ${
                mpRoom ? 'storybook-btn-emerald' : ''
              }`}
              title="Online Multiplayer Rooms"
            >
              <Globe className="h-4 w-4 text-[#2c668a]" />
              {mpRoom ? `Room ${mpRoom.code}` : 'Multiplayer'}
            </button>
            <button
              onClick={() => openAuthModal()}
              className={`storybook-btn px-3 py-2 text-xs ${
                cloudUser ? 'storybook-btn-emerald' : 'storybook-btn-gold'
              }`}
              title="Account, Linked Logins & Google Cloud Saves"
            >
              <Cloud className="h-4 w-4" />
              {cloudUser
                ? cloudUser.displayName || cloudUser.email || 'Account'
                : 'Sign In / Cloud'}
            </button>
            {hasSavedGame && (
              <button
                onClick={() => loadSavedGame()}
                className="storybook-btn px-3 py-2 text-xs"
              >
                <RotateCcw className="h-4 w-4" />
                Load Local
              </button>
            )}
          </div>
        </div>

        {/* 7 Start-Date Bookmark Strip */}
        <div className="pointer-events-auto parchment-panel flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5">
          {START_BOOKMARKS.map((bm) => {
            const active = bm.id === activeBookmark;
            return (
              <button
                key={bm.id}
                onClick={() => setActiveBookmark(bm.id)}
                title={`${bm.title}: ${bm.description}`}
                className={`flex items-center gap-1.5 rounded-xl border-2 px-2.5 py-1 text-left transition-all ${
                  active
                    ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525]'
                    : 'border-transparent bg-[#fffcf3] hover:border-[#cbb28b] hover:bg-[#fdf5e2]'
                }`}
              >
                <span className="font-display text-xs font-extrabold text-[#3d2410]">
                  {bm.year}
                </span>
                <span className="hidden text-[10px] font-bold text-[#755841] md:inline">
                  {bm.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Middle Left & Right Floating Picker Cards */}
      <div className="my-auto flex items-center justify-between gap-4 py-2">
        {/* Left: 6-Continent & Searchable Realm Picker */}
        <div className="pointer-events-auto parchment-panel animate-cozy-pop flex max-h-[62vh] w-[320px] flex-col overflow-hidden">
          <div className="ribbon-header flex items-center justify-between px-4 py-2">
            <span className="flex items-center gap-1.5 font-display text-sm font-bold">
              <Sparkles className="h-4 w-4" />
              {bookmarkMeta.year} Realms ({allCountries.length})
            </span>
            <button
              onClick={() => setShowAll((v) => !v)}
              className="rounded-lg border border-[#4a3525] bg-[#fff8e7] px-2 py-0.5 text-[10px] font-bold text-[#4a3525] hover:bg-[#f7cf6d]"
            >
              {showAll ? 'Featured' : 'All'}
            </button>
          </div>

          {/* 6 Continent Filter Tabs */}
          <div className="flex flex-wrap gap-1 border-b border-[#e3cfa6] bg-[#fdf3dc] px-2.5 py-1.5">
            {CONTINENT_TABS.map((tab) => {
              const active = continent === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setContinent(tab.id)}
                  className={`rounded-lg border px-1.5 py-0.5 text-[10px] font-extrabold transition ${
                    active
                      ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                      : 'border-[#e3cfa6] bg-[#fffdf5] text-[#755841] hover:border-[#4a3525]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="border-b-2 border-[#e3cfa6] bg-[#fdf3dc] px-2.5 py-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#755841]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search nation or ruler..."
                className="w-full rounded-xl border-2 border-[#cbb28b] bg-[#fffdf7] py-1 pr-3 pl-8 text-xs font-semibold text-[#4a3525] outline-none focus:border-[#4a3525]"
              />
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto p-2">
            {displayedCountries.map((country) => {
              const isSelected = activeCountry?.id === country.id;
              return (
                <button
                  key={country.id}
                  onClick={() => selectCountry(country.id)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border-2 px-2.5 py-1.5 text-left transition-all ${
                    isSelected
                      ? 'border-[#4a3525] bg-[#fce3a4] shadow-[0_2px_0_#4a3525]'
                      : 'border-transparent bg-[#fffcf3] hover:border-[#cbb28b] hover:bg-[#fdf5e2]'
                  }`}
                >
                  <FlagShield flag={country.flag} flagSpec={country.flagSpec} iso2={country.iso2} size={26} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate font-display text-xs font-bold text-[#4a3525]">
                        {country.name}
                      </span>
                      <span className="rounded-md bg-[#f4e4c1] px-1.5 py-0.5 text-[9px] font-extrabold text-[#755841]">
                        {country.iso2 ?? country.tag}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#755841]">
                      <span>{formatPop(country.totalPopulation)} pops</span>
                      <span>·</span>
                      <span className="truncate">
                        {country.governmentType
                          ? getGovernmentDef(country.governmentType).name
                          : titleCase(country.rank)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
            {displayedCountries.length === 0 && (
              <div className="py-6 text-center text-xs font-semibold text-[#755841]">
                No realm matches this filter.
              </div>
            )}
          </div>
        </div>

        {/* Right: Selected Nation Inspector & Start Button */}
        {activeCountry && (
          <div className="pointer-events-auto parchment-panel animate-cozy-pop flex max-h-[64vh] w-[350px] flex-col overflow-hidden">
            <div className="ribbon-header flex items-center justify-between px-4 py-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <FlagShield flag={activeCountry.flag} flagSpec={activeCountry.flagSpec} iso2={activeCountry.iso2} size={30} />
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-bold leading-tight text-[#3d2410]">
                    {activeCountry.name}
                  </h2>
                  <div className="truncate text-[10px] font-bold text-[#5a391a]">
                    {activeGov ? activeGov.name : titleCase(activeCountry.rank)}
                    {activeCountry.rulingPartyName
                      ? ` · ${activeCountry.rulingPartyName}`
                      : ` · ${titleCase(activeCountry.countryType)}`}
                  </div>
                </div>
              </div>
              <span className="rounded-lg border border-[#4a3525] bg-[#fff8e7] px-2 py-0.5 font-display text-xs font-bold">
                {bookmarkMeta.year}
              </span>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
              {/* Chibi Ruler Card */}
              <div className="parchment-card flex items-center gap-3 p-2.5">
                <PortraitAvatar
                  seed={activeCountry.ruler.portraitSeed}
                  size={60}
                  rank={activeCountry.rank}
                  cultureId={activeCountry.ruler.cultureId}
                  religionId={activeCountry.ruler.religionId}
                  portraitKey={activeCountry.ruler.portraitKey}
                  rulerName={activeCountry.ruler.name}
                  governmentType={activeCountry.governmentType}
                  year={bookmarkMeta.year}
                  mood="happy"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-[#755841]">
                    {activeCountry.ruler.title} · Age {activeCountry.ruler.age}
                  </div>
                  <div className="truncate font-display text-sm font-bold text-[#4a3525]">
                    {activeCountry.ruler.name}
                  </div>
                  <div className="text-[10px] font-semibold text-[#755841]">
                    {activeCountry.ruler.dynasty}
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[10px] font-extrabold">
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

              {/* Key Starting Metrics */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="parchment-card flex items-center gap-2 px-2.5 py-1.5">
                  <Users className="h-4 w-4 text-[#5f9e64]" />
                  <div>
                    <div className="text-[9px] font-bold uppercase text-[#755841]">Population</div>
                    <div className="font-display text-xs font-bold">
                      {formatPop(activeCountry.totalPopulation)}
                    </div>
                  </div>
                </div>
                <div className="parchment-card flex items-center gap-2 px-2.5 py-1.5">
                  <ResourceIcon type="ducats" size={16} />
                  <div>
                    <div className="text-[9px] font-bold uppercase text-[#755841]">Treasury</div>
                    <div className="font-display text-xs font-bold">
                      {formatDucats(activeCountry.treasury)} d
                    </div>
                  </div>
                </div>
                <div className="parchment-card flex items-center gap-2 px-2.5 py-1.5">
                  <ResourceIcon type="levies" size={16} />
                  <div>
                    <div className="text-[9px] font-bold uppercase text-[#755841]">
                      {activeGov?.levyLabel ?? 'Levies'}
                    </div>
                    <div className="font-display text-xs font-bold">
                      {formatPop(activeCountry.availableLevies)}
                    </div>
                  </div>
                </div>
                <div className="parchment-card flex items-center gap-2 px-2.5 py-1.5">
                  <ResourceIcon type="control" size={16} />
                  <div>
                    <div className="text-[9px] font-bold uppercase text-[#755841]">Locations</div>
                    <div className="font-display text-xs font-bold">
                      {ownedLocationCount} · {Math.round(activeCountry.averageControl)}% Ctrl
                    </div>
                  </div>
                </div>
              </div>

              {/* Culture, Faith & Capital */}
              <div className="parchment-card flex flex-wrap gap-1 px-2.5 py-1.5 text-[10px] font-bold">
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

              {/* Chronicle Description */}
              <div className="parchment-card p-2.5 text-[11px] leading-relaxed font-semibold text-[#5e4430]">
                <div className="mb-0.5 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-[#8c6747]">
                  <BookOpen className="h-3 w-3" />
                  {bookmarkMeta.year} Chronicle
                </div>
                {bookmarkMeta.year === 2026 ? openingBrief(activeCountry) : activeCountry.description}
              </div>

              {activeSituations.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {activeSituations.map((sit) => (
                    <span
                      key={sit.id}
                      className="rounded-lg border border-[#c75c5c] bg-[#fdebe8] px-2 py-0.5 text-[10px] font-bold text-[#9c3228]"
                    >
                      {sit.name}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Big Golden Start Campaign Button */}
            <div className="border-t-2 border-[#cbb28b] bg-[#f4e4c1] p-2.5">
              <button
                onClick={() => startCampaign(activeCountry.id)}
                className="storybook-btn storybook-btn-gold w-full py-2.5 text-sm"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Campaign ({bookmarkMeta.year})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Hint Pill */}
      <div className="flex justify-center">
        <div className="pointer-events-auto parchment-panel px-4 py-1 text-xs font-bold text-[#5e4430]">
          Drag to pan · Scroll to zoom · Click any nation across all 6 continents on the 3D Earth map!
        </div>
      </div>
    </div>
  );
};

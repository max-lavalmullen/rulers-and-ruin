// ============================================================================
// EU5 Cozy Storybook Top Bar
// Country crest, chibi ruler, treasury hover ledger, realm stats, clock & GPU
// ============================================================================

import React, { useState } from 'react';
import {
  Cloud,
  CloudSnow,
  Flame,
  FolderOpen,
  Globe,
  Globe2,
  Home,
  Leaf,
  Orbit,
  Pause,
  Play,
  Save,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AGES, DEFCON_LABELS, formatGameDate, getGovernmentDef } from '../shared/constants';
import type { Season, SimSpeed } from '../shared/types';
import { getAppEnv } from '../cloud';
import { useGameStore } from '../store/gameStore';
import { FlagShield, ResourceIcon } from './CuteIcons';
import { PortraitAvatar } from './PortraitAvatar';
import { formatDucats, formatPop, formatSigned } from './formatters';

function SeasonIcon({ season }: { season: Season }) {
  switch (season) {
    case 'spring':
      return <Leaf className="h-3.5 w-3.5 text-[#4f9e66]" />;
    case 'summer':
      return <Sun className="h-3.5 w-3.5 text-[#e5a93c]" />;
    case 'autumn':
      return <Flame className="h-3.5 w-3.5 text-[#d97757]" />;
    case 'winter':
      return <CloudSnow className="h-3.5 w-3.5 text-[#4c9cc4]" />;
  }
}

export const TopBar: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const worldStatic = useGameStore((s) => s.worldStatic);
  const sendCommand = useGameStore((s) => s.sendCommand);
  const setActiveDrawer = useGameStore((s) => s.setActiveDrawer);
  const viewLayer = useGameStore((s) => s.viewLayer);
  const setViewLayer = useGameStore((s) => s.setViewLayer);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const requestSave = useGameStore((s) => s.requestSave);
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const loadSavedGame = useGameStore((s) => s.loadSavedGame);
  const returnToLobby = useGameStore((s) => s.returnToLobby);
  const cloudUser = useGameStore((s) => s.cloudUser);
  const openAuthModal = useGameStore((s) => s.openAuthModal);
  const openAchievementsModal = useGameStore((s) => s.openAchievementsModal);
  const openMultiplayerModal = useGameStore((s) => s.openMultiplayerModal);
  const mpRoom = useGameStore((s) => s.mpRoom);

  const [showBudgetTooltip, setShowBudgetTooltip] = useState(false);

  if (!snapshot || !worldStatic) return null;
  const player = snapshot.countries[snapshot.playerCountryId];
  if (!player) return null;

  const gov = getGovernmentDef(player.governmentType);
  const isModern = gov.eraTier === 'modern' || gov.eraTier === 'future' || snapshot.date.year >= 1914;
  const balance = player.monthlyBalance;
  const currentAge = AGES.find((a) => a.id === snapshot.currentAge) ?? AGES[0];
  const activeAdvance = player.activeResearchId
    ? worldStatic.advances[player.activeResearchId]
    : null;
  const researchPct = activeAdvance
    ? Math.min(100, Math.max(0, Math.round(player.researchProgress)))
    : 0;

  const rulerMood =
    player.stability < -20
      ? 'worried'
      : Object.values(snapshot.wars).some(
            (w) => w.attackers.includes(player.id) || w.defenders.includes(player.id)
          )
        ? 'stern'
        : 'happy';

  return (
    <header className="pointer-events-none fixed top-0 right-0 left-0 z-30 flex items-center justify-between gap-2 px-2.5 pt-2">
      {/* Left: Country Crest + Ruler Portrait + Core Resources (strictly single-row) */}
      <div className="pointer-events-auto parchment-panel flex min-w-0 flex-nowrap items-center gap-1.5 px-2 py-1">
        {/* Crest & Chibi Ruler */}
        <button
          onClick={() => setActiveDrawer('government')}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-transparent py-0.5 pr-1.5 pl-0.5 text-left transition hover:border-[#cbb28b] hover:bg-[#fffcf3]"
          title={
            gov.eraTier === 'modern' || gov.eraTier === 'future' || snapshot.date.year >= 1900
              ? 'Open Government & State'
              : 'Open Government & Court'
          }
        >
          <FlagShield flag={player.flag} flagSpec={player.flagSpec} iso2={player.iso2} size={30} />
          <PortraitAvatar
            seed={player.ruler.portraitSeed}
            size={36}
            rank={player.rank}
            cultureId={player.ruler.cultureId}
            religionId={player.ruler.religionId}
            portraitKey={player.ruler.portraitKey}
            rulerName={player.ruler.name}
            governmentType={player.governmentType}
            year={snapshot.date.year}
            mood={rulerMood}
          />
          <div className="max-w-[82px] leading-tight">
            <div className="flex items-center gap-1 font-display text-xs font-bold text-[#4a3525]">
              <span className="truncate">{player.name}</span>
              {getAppEnv() === 'dev' && (
                <span className="shrink-0 rounded bg-[#d95d52] px-1 text-[8px] font-extrabold text-white">
                  DEV
                </span>
              )}
            </div>
            <div className="truncate text-[10px] font-bold text-[#755841]">
              {player.ruler.name}
            </div>
          </div>
        </button>

        <div className="h-6 w-[2px] shrink-0 rounded-full bg-[#e3cfa6]" />

        {/* Treasury with Hover Breakdown */}
        <div
          className="relative shrink-0"
          onMouseEnter={() => setShowBudgetTooltip(true)}
          onMouseLeave={() => setShowBudgetTooltip(false)}
        >
          <button
            onClick={() => setActiveDrawer('economy')}
            className="flex items-center gap-1 rounded-xl border-2 border-[#cbb28b] bg-[#fffcf3] px-2 py-0.5 hover:border-[#4a3525]"
          >
            <ResourceIcon type="ducats" size={16} />
            <div className="text-left leading-tight">
              <div className="font-display text-[11px] font-bold text-[#4a3525]">
                {formatDucats(player.treasury)}
              </div>
              <div
                className={`text-[9px] font-extrabold ${
                  balance.netBalance >= 0 ? 'text-[#3c8753]' : 'text-[#cc4b41]'
                }`}
              >
                {formatDucats(balance.netBalance, true)}/m
              </div>
            </div>
          </button>

          {showBudgetTooltip && (
            <div className="parchment-panel animate-cozy-pop absolute top-full left-0 z-50 mt-2 w-64 p-3 text-xs">
              <div className="mb-1.5 flex items-center justify-between border-b-2 border-[#e3cfa6] pb-1 font-display font-bold">
                <span>Monthly Budget Ledger</span>
                <span
                  className={
                    balance.netBalance >= 0 ? 'text-[#3c8753]' : 'text-[#cc4b41]'
                  }
                >
                  {formatDucats(balance.netBalance, true)} d
                </span>
              </div>
              <div className="space-y-0.5 text-[11px] font-semibold">
                <div className="flex justify-between text-[#3c8753]">
                  <span>{isModern ? 'Tax Revenue' : 'Estate Taxes'}</span>
                  <span>+{balance.taxIncome.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#3c8753]">
                  <span>{isModern ? `${gov.estateLabels.crown} Revenue` : 'Crown Estates'}</span>
                  <span>+{balance.crownIncome.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-[#3c8753]">
                  <span>Trade Profit</span>
                  <span>+{balance.tradeIncome.toFixed(2)}</span>
                </div>
                {balance.goldIncome > 0 && (
                  <div className="flex justify-between text-[#3c8753]">
                    <span>Gold & Silver</span>
                    <span>+{balance.goldIncome.toFixed(2)}</span>
                  </div>
                )}
                {balance.vassalIncome > 0 && (
                  <div className="flex justify-between text-[#3c8753]">
                    <span>Subjects</span>
                    <span>+{balance.vassalIncome.toFixed(2)}</span>
                  </div>
                )}
                {balance.mintingIncome > 0 && (
                  <div className="flex justify-between text-[#b57b1d]">
                    <span>Minting</span>
                    <span>+{balance.mintingIncome.toFixed(2)}</span>
                  </div>
                )}
                <div className="my-1 border-t border-[#e3cfa6]" />
                <div className="flex justify-between text-[#b8463d]">
                  <span>Army & Navy</span>
                  <span>
                    -{(balance.armyMaintenance + balance.navyMaintenance).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[#b8463d]">
                  <span>Forts & Buildings</span>
                  <span>
                    -{(balance.fortMaintenance + balance.buildingMaintenance).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-[#b8463d]">
                  <span>Court & Diplomacy</span>
                  <span>
                    -{(balance.courtMaintenance + balance.diplomaticExpense).toFixed(2)}
                  </span>
                </div>
                {balance.interestExpense > 0 && (
                  <div className="flex justify-between text-[#b8463d]">
                    <span>Loan Interest ({player.loans})</span>
                    <span>-{balance.interestExpense.toFixed(2)}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Realm Stats Pills */}
        <div className="flex flex-nowrap items-center gap-1">
          <StatPill
            icon="stability"
            label="Stability"
            value={formatSigned(player.stability)}
            tone={player.stability >= 0 ? 'good' : 'bad'}
            onClick={() => setActiveDrawer('government')}
          />
          <StatPill
            icon="legitimacy"
            label={gov.legitimacyLabel}
            value={`${Math.round(player.approvalRating ?? player.legitimacy)}`}
            tone={(player.approvalRating ?? player.legitimacy) >= 50 ? 'neutral' : 'bad'}
            onClick={() => setActiveDrawer('government')}
          />
          <StatPill
            icon="crown"
            label={gov.crownLabel}
            value={`${Math.round(player.crownPower)}%`}
            tone="neutral"
            onClick={() => setActiveDrawer('government')}
          />
          <StatPill
            icon="prestige"
            label="Prestige"
            value={formatSigned(player.prestige)}
            tone={player.prestige >= 0 ? 'neutral' : 'bad'}
            onClick={() => setActiveDrawer('diplomacy')}
          />
          <StatPill
            icon="manpower"
            label={`Manpower (${formatPop(player.manpower)}/${formatPop(player.maxManpower)}) · ${gov.levyLabel}: ${formatPop(player.availableLevies)}`}
            value={`${formatPop(player.manpower)}`}
            sub={`+${formatPop(player.availableLevies)}${isModern ? 'R' : 'L'}`}
            tone="neutral"
            onClick={() => setActiveDrawer('military')}
          />
          <StatPill
            icon="sailors"
            label={`Sailors (${formatPop(player.sailors)}/${formatPop(player.maxSailors)})`}
            value={formatPop(player.sailors)}
            tone="neutral"
            onClick={() => setActiveDrawer('military')}
          />
          <StatPill
            icon="diplomats"
            label="Diplomats"
            value={`${Math.floor(player.diplomats)}/${player.maxDiplomats}`}
            tone="neutral"
            onClick={() => setActiveDrawer('diplomacy')}
          />
          <StatPill
            icon="antagonism"
            label="Antagonism (AE)"
            value={`${Math.round(player.antagonism)}`}
            tone={player.antagonism >= 40 ? 'bad' : 'neutral'}
            onClick={() => setActiveDrawer('diplomacy')}
          />
        </div>

        {/* Active Research Mini-Bar (shown at 2xl so 1440px has generous TopBar breathing room) */}
        <button
          onClick={() => setActiveDrawer('advances')}
          className="hidden shrink-0 items-center gap-1.5 rounded-xl border-2 border-[#cbb28b] bg-[#fffcf3] px-2 py-0.5 text-left hover:border-[#4a3525] 2xl:flex"
          title={
            activeAdvance
              ? `Researching ${activeAdvance.name} (${researchPct}%)`
              : 'Pick an Advance to research!'
          }
        >
          <ResourceIcon type="research" size={15} />
          <div className="w-[74px]">
            <div className="truncate text-[10px] font-extrabold text-[#4a3525]">
              {activeAdvance ? activeAdvance.name : 'Pick Advance!'}
            </div>
            <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full border border-[#cbb28b] bg-[#f4e4c1]">
              <div
                className="h-full rounded-full bg-[#4c9cc4] transition-all"
                style={{ width: `${activeAdvance ? researchPct : 0}%` }}
              />
            </div>
          </div>
        </button>
      </div>

      {/* Right: Age Badge + Date & Speed Controls + GPU Pill + Save/Sound */}
      <div className="pointer-events-auto parchment-panel flex shrink-0 flex-nowrap items-center gap-1.5 px-2 py-1">
        {/* Current Age Badge */}
        <button
          onClick={() => setActiveDrawer('advances')}
          className="hidden items-center gap-1 rounded-xl border-2 border-[#4a3525] px-2 py-0.5 text-[11px] font-bold text-[#fffdf5] shadow-xs 2xl:flex"
          style={{ backgroundColor: currentAge.color }}
          title={currentAge.description}
        >
          <span className="font-display">{currentAge.name}</span>
        </button>

        {/* Date + Pause + Speed 1..5 */}
        <div className="flex items-center gap-1 rounded-xl border-2 border-[#cbb28b] bg-[#fffcf3] px-1.5 py-0.5">
          <SeasonIcon season={snapshot.season} />
          <span className="min-w-[84px] font-display text-[11px] font-bold text-[#4a3525]">
            {formatGameDate(snapshot.date)}
          </span>
          <button
            onClick={() => sendCommand({ type: 'TOGGLE_PAUSE' })}
            className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 border-[#4a3525] transition ${
              snapshot.paused
                ? 'bg-[#ec7c70] text-white'
                : 'bg-[#74c489] text-white'
            }`}
            title={snapshot.paused ? 'Resume (Space)' : 'Pause (Space)'}
          >
            {snapshot.paused ? (
              <Play className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Pause className="h-3.5 w-3.5 fill-current" />
            )}
          </button>
          <div className="flex items-center gap-0.5">
            {([1, 2, 3, 4, 5] as SimSpeed[]).map((spd) => (
              <button
                key={spd}
                onClick={() => {
                  sendCommand({ type: 'SET_SPEED', speed: spd });
                  if (snapshot.paused) {
                    sendCommand({ type: 'SET_PAUSED', paused: false });
                  }
                }}
                className={`h-6 w-5 rounded-md border text-[11px] font-extrabold transition ${
                  snapshot.speed >= spd && !snapshot.paused
                    ? 'border-[#4a3525] bg-[#f7cf6d] text-[#3d2410]'
                    : snapshot.speed === spd
                      ? 'border-[#4a3525] bg-[#f4e4c1] text-[#4a3525]'
                      : 'border-[#e3cfa6] bg-[#fffdf5] text-[#9c8268] hover:border-[#4a3525]'
                }`}
                title={`Speed ${spd}`}
              >
                {spd}
              </button>
            ))}
          </div>
        </div>

        {/* Compact DEFCON / Nuke Pill (visible at 1440px+ with safe breathing room) */}
        {(player.nuclearStockpile ?? 0) > 0 && (
          <button
            onClick={() => setActiveDrawer('military')}
            className="hidden shrink-0 items-center gap-1 rounded-xl border-2 border-[#4a3525] bg-[#fdebe8] px-1.5 py-0.5 text-[10px] font-extrabold text-[#9c3228] xl:flex"
            title={`${DEFCON_LABELS[snapshot.defconLevel ?? player.defconLevel ?? 5].label} · ${(player.nuclearStockpile ?? 0).toLocaleString()} Nuclear Warheads`}
          >
            <span>☢{formatPop(player.nuclearStockpile ?? 0)}</span>
            <span className="text-[#5e4430]">
              D{snapshot.defconLevel ?? player.defconLevel ?? 5}
            </span>
          </button>
        )}

        {/* Earth / Space Switcher (active as soon as Tier 1 Sol System or Space is unlocked!) */}
        {(snapshot.solarSystemUnlocked || snapshot.spaceUnlocked || viewLayer === 'space') && (
          <button
            onClick={() => setViewLayer(viewLayer === 'earth' ? 'space' : 'earth')}
            className="storybook-btn storybook-btn-gold h-7 px-2 text-[11px]"
            title="Switch between Earth Map and Solaris Space View"
          >
            {viewLayer === 'space' ? (
              <>
                <Globe2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Earth</span>
              </>
            ) : (
              <>
                <Orbit className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden 2xl:inline">Space</span>
              </>
            )}
          </button>
        )}

        {/* Utility Buttons: Achievements, Multiplayer, Cloud Account, Sound, Save, Load, Lobby */}
        <div className="flex items-center gap-1">
          <button
            onClick={openAchievementsModal}
            className="storybook-btn h-7 w-7 p-0"
            title="Hall of Achievements"
          >
            <Trophy className="h-3.5 w-3.5 text-[#d98a38]" />
          </button>
          <button
            onClick={openMultiplayerModal}
            className={`storybook-btn h-7 w-7 p-0 ${
              mpRoom ? 'storybook-btn-emerald' : ''
            }`}
            title={mpRoom ? `Multiplayer Room ${mpRoom.code}` : 'Online Multiplayer Rooms'}
          >
            <Globe className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => openAuthModal()}
            className={`storybook-btn h-7 px-2 text-[11px] ${
              cloudUser ? 'storybook-btn-emerald' : 'storybook-btn-gold'
            }`}
            title={
              cloudUser
                ? `Account: ${cloudUser.displayName || cloudUser.email || 'Signed In'} · Cloud Saves`
                : 'Sign In & Google Cloud Saves'
            }
          >
            <Cloud className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden 2xl:inline">
              {cloudUser ? 'Account' : 'Cloud'}
            </span>
          </button>
          <button
            onClick={toggleMute}
            className="storybook-btn h-7 w-7 p-0"
            title={soundMuted ? 'Unmute Sound' : 'Mute Sound'}
          >
            {soundMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#cc4b41]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={requestSave}
            className="storybook-btn h-7 w-7 p-0"
            title="Save Campaign"
          >
            <Save className="h-3.5 w-3.5" />
          </button>
          {hasSavedGame && (
            <button
              onClick={() => loadSavedGame()}
              className="storybook-btn h-7 w-7 p-0"
              title="Load Saved Campaign"
            >
              <FolderOpen className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={returnToLobby}
            className="storybook-btn h-7 w-7 p-0"
            title="Return to Realm Picker"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};

const StatPill: React.FC<{
  icon:
    | 'stability'
    | 'legitimacy'
    | 'crown'
    | 'prestige'
    | 'manpower'
    | 'sailors'
    | 'diplomats'
    | 'antagonism';
  label: string;
  value: string;
  sub?: string;
  tone: 'good' | 'bad' | 'neutral';
  onClick: () => void;
}> = ({ icon, label, value, sub, tone, onClick }) => (
  <button
    onClick={onClick}
    title={label}
    className="flex shrink-0 items-center gap-1 rounded-xl border-2 border-[#e3cfa6] bg-[#fffcf3] px-1.5 py-0.5 transition hover:border-[#4a3525]"
  >
    <ResourceIcon type={icon} size={15} />
    <span
      className={`font-display text-[11px] font-bold ${
        tone === 'good'
          ? 'text-[#3c8753]'
          : tone === 'bad'
            ? 'text-[#cc4b41]'
            : 'text-[#4a3525]'
      }`}
    >
      {value}
    </span>
    {sub && (
      <span className="text-[9px] font-bold text-[#8c6747]">{sub}</span>
    )}
  </button>
);

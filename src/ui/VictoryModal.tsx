// ============================================================================
// Total Universal Victory Modal (AI Singularity & Cosmic Ascension Endgame)
// ============================================================================

import React, { useState } from 'react';
import { Crown, Globe2, Home, Sparkles, Trophy } from 'lucide-react';
import { ACHIEVEMENTS, formatGameDate } from '../shared/constants';
import { useGameStore } from '../store/gameStore';
import { FlagShield } from './CuteIcons';
import { PortraitAvatar } from './PortraitAvatar';
import { formatPop } from './formatters';

export const VictoryModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const unlockedAchievements = useGameStore((s) => s.unlockedAchievements);
  const returnToLobby = useGameStore((s) => s.returnToLobby);
  const openAchievementsModal = useGameStore((s) => s.openAchievementsModal);

  const [dismissedForKey, setDismissedForKey] = useState<string | null>(null);

  if (!snapshot?.singularity) return null;
  const sing = snapshot.singularity;
  if (sing.stage !== 'universal_victory') return null;

  const victoryKey = `${sing.victorCountryId ?? 'unknown'}_${sing.victoryDate?.year ?? snapshot.date.year}`;
  if (dismissedForKey === victoryKey) return null;

  const victorId = sing.victorCountryId ?? snapshot.playerCountryId;
  const victor = snapshot.countries[victorId];
  const isPlayerVictor = victorId === snapshot.playerCountryId;

  const ownedBodies = Object.values(snapshot.spaceBodies ?? {}).filter(
    (b) => b.ownerId === victorId
  ).length;
  const totalBodies = Object.keys(snapshot.spaceBodies ?? {}).length;
  const unlockedCount = Object.keys(unlockedAchievements).length;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#1c132b]/65 p-4 backdrop-blur-xs">
      <div className="parchment-panel animate-cozy-pop w-full max-w-xl overflow-hidden border-[3px] border-[#e5a93c]">
        {/* Cosmic Gold Header */}
        <div
          className="flex flex-col items-center gap-2 border-b-2 border-[#4a3525] px-6 py-5 text-center"
          style={{
            background:
              'linear-gradient(135deg, #3c2666 0%, #6d47b5 50%, #e5a93c 135%)',
          }}
        >
          <div className="animate-cozy-float flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#fff8e7] bg-[#f7cf6d] shadow-lg">
            <Crown className="h-8 w-8 text-[#3d2410]" />
          </div>
          <div className="flex items-center gap-1.5 rounded-full border border-[#fff8e7]/60 bg-black/25 px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#fce3a4]">
            <Sparkles className="h-3 w-3" />
            AI Singularity Ascension Complete
          </div>
          <h2 className="font-display text-3xl font-bold text-[#fffdf5] drop-shadow">
            {isPlayerVictor ? 'Total Universal Victory!' : 'Cosmic Ascension Achieved'}
          </h2>
          <p className="text-xs font-bold text-[#f3e8ff]">
            {victor?.name ?? 'The Sovereign Realm'} has unified Earth, conquered the stars,
            and ascended beyond history on{' '}
            {formatGameDate(sing.victoryDate ?? snapshot.date)}!
          </p>
        </div>

        {/* Victor Portrait & Stats */}
        <div className="space-y-4 p-5 text-xs">
          {victor && (
            <div className="parchment-card flex items-center justify-center gap-4 p-3.5">
              <FlagShield flag={victor.flag} flagSpec={victor.flagSpec} iso2={victor.iso2} size={52} />
              <PortraitAvatar
                seed={victor.ruler.portraitSeed}
                size={64}
                rank={victor.rank}
                cultureId={victor.primaryCultureId}
                religionId={victor.religionId}
                portraitKey={victor.ruler.portraitKey}
                rulerName={victor.ruler.name}
                governmentType={victor.governmentType}
                year={snapshot.date.year}
                mood="happy"
              />
              <div>
                <div className="text-[10px] font-extrabold uppercase text-[#755841]">
                  Eternal Sovereign
                </div>
                <div className="font-display text-lg font-bold text-[#4a3525]">
                  {victor.name}
                </div>
                <div className="text-xs font-bold text-[#755841]">
                  {victor.ruler.title} {victor.ruler.name} · {formatPop(victor.totalPopulation)} citizens
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="parchment-card p-2.5">
              <Globe2 className="mx-auto mb-1 h-4 w-4 text-[#4f9e66]" />
              <div className="text-[10px] font-bold text-[#755841]">Earth Unification</div>
              <div className="font-display text-base font-bold text-[#4a3525]">
                {Math.round(snapshot.earthUnificationPct ?? 100)}%
              </div>
            </div>
            <div className="parchment-card p-2.5">
              <Sparkles className="mx-auto mb-1 h-4 w-4 text-[#7c5be8]" />
              <div className="text-[10px] font-bold text-[#755841]">Star Systems</div>
              <div className="font-display text-base font-bold text-[#4a3525]">
                {ownedBodies} / {totalBodies || 18}
              </div>
            </div>
            <div className="parchment-card p-2.5">
              <Trophy className="mx-auto mb-1 h-4 w-4 text-[#e5a93c]" />
              <div className="text-[10px] font-bold text-[#755841]">Achievements</div>
              <div className="font-display text-base font-bold text-[#4a3525]">
                {unlockedCount} / {ACHIEVEMENTS.length}
              </div>
            </div>
          </div>

          <div className="parchment-card flex items-center justify-between bg-[#f8effc] px-3.5 py-2 font-bold text-[#5d2f85]">
            <span>Singularity Compute: {Math.round(sing.computePower)} PFlops</span>
            <span>Alignment: {Math.round(sing.alignmentScore)}</span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              onClick={openAchievementsModal}
              className="storybook-btn px-3.5 py-2 text-xs"
            >
              <Trophy className="h-4 w-4 text-[#d98a38]" />
              View Achievements
            </button>
            <div className="flex gap-2">
              <button
                onClick={returnToLobby}
                className="storybook-btn px-3.5 py-2 text-xs"
              >
                <Home className="h-4 w-4" />
                New Era
              </button>
              <button
                onClick={() => setDismissedForKey(victoryKey)}
                className="storybook-btn storybook-btn-gold px-4 py-2 text-xs"
              >
                Keep Playing (Sandbox)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

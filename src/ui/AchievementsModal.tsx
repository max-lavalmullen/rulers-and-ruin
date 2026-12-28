// ============================================================================
// Achievements Modal & Live Achievement Unlock Toast Banner
// 24 Bronze / Silver / Gold / Cosmic Milestones synced with Firestore
// ============================================================================

import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Lock, Sparkles, Trophy, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../shared/constants';
import type { AchievementCategory, AchievementTier } from '../shared/types';
import { useGameStore } from '../store/gameStore';

const TIER_STYLES: Record<AchievementTier, { badge: string; border: string; label: string }> = {
  bronze: {
    badge: 'bg-[#f4d7ba] text-[#6b3c15] border-[#a86932]',
    border: 'border-[#c4834b]',
    label: 'Bronze',
  },
  silver: {
    badge: 'bg-[#e3e9ef] text-[#3a4a59] border-[#7f91a3]',
    border: 'border-[#96a7b8]',
    label: 'Silver',
  },
  gold: {
    badge: 'bg-[#fce3a4] text-[#5e3807] border-[#b57b1d]',
    border: 'border-[#e5a93c]',
    label: 'Gold',
  },
  cosmic: {
    badge: 'bg-[#ead8ff] text-[#4c247d] border-[#7c5be8]',
    border: 'border-[#8b6be8]',
    label: 'Cosmic',
  },
};

const CATEGORIES: Array<{ id: 'all' | AchievementCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'conquest', label: 'Conquest' },
  { id: 'economy', label: 'Economy' },
  { id: 'diplomacy', label: 'Diplomacy' },
  { id: 'exploration', label: 'Exploration' },
  { id: 'future', label: 'Future & Space' },
  { id: 'multiplayer', label: 'Cloud & MP' },
];

export const AchievementsModal: React.FC = () => {
  const open = useGameStore((s) => s.achievementsModalOpen);
  const close = useGameStore((s) => s.closeAchievementsModal);
  const unlocked = useGameStore((s) => s.unlockedAchievements);

  const [category, setCategory] = useState<'all' | AchievementCategory>('all');

  if (!open) return null;

  const unlockedCount = ACHIEVEMENTS.filter((a) => Boolean(unlocked[a.id])).length;
  const totalPoints = ACHIEVEMENTS.reduce((acc, a) => acc + a.points, 0);
  const earnedPoints = ACHIEVEMENTS.reduce(
    (acc, a) => acc + (unlocked[a.id] ? a.points : 0),
    0
  );
  const pct = Math.round((unlockedCount / Math.max(1, ACHIEVEMENTS.length)) * 100);

  const filtered = ACHIEVEMENTS.filter(
    (a) => category === 'all' || a.category === category
  ).sort((a, b) => {
    const aHas = unlocked[a.id] ? 1 : 0;
    const bHas = unlocked[b.id] ? 1 : 0;
    return bHas - aHas;
  });

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2e1e12]/50 p-4 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="parchment-panel animate-cozy-pop flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden">
        {/* Header */}
        <div className="ribbon-header flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-[#3d2410]" />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight text-[#3d2410]">
                Hall of Achievements
              </h2>
              <div className="text-[10px] font-bold text-[#5a391a]">
                {unlockedCount} / {ACHIEVEMENTS.length} Unlocked · {earnedPoints} / {totalPoints} pts
              </div>
            </div>
          </div>
          <button
            onClick={close}
            className="rounded-lg border-2 border-[#4a3525] bg-[#fff8e7] p-1 hover:bg-[#f7cf6d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar & Category Filters */}
        <div className="space-y-2 border-b-2 border-[#e3cfa6] bg-[#fdf3dc] px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-[#4a3525] bg-[#f4e4c1]">
              <div
                className="h-full bg-gradient-to-r from-[#e5a93c] to-[#7c5be8] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="font-display text-xs font-bold text-[#4a3525]">
              {pct}%
            </span>
          </div>
          <div className="flex flex-wrap gap-1">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`rounded-xl border-2 px-2.5 py-0.5 text-[11px] font-extrabold transition ${
                  category === c.id
                    ? 'border-[#4a3525] bg-[#fce3a4] text-[#3d2410]'
                    : 'border-[#e3cfa6] bg-[#fffcf3] text-[#755841] hover:border-[#4a3525]'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Achievement Cards Grid */}
        <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto p-4 sm:grid-cols-2">
          {filtered.map((ach) => {
            const record = unlocked[ach.id];
            const isUnlocked = Boolean(record);
            const tier = TIER_STYLES[ach.tier];

            return (
              <div
                key={ach.id}
                className={`parchment-card flex items-start gap-2.5 p-3 text-xs transition ${
                  isUnlocked
                    ? `border-2 ${tier.border} bg-[#fffdf5]`
                    : 'opacity-75 bg-[#f7efe0]'
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 ${
                    isUnlocked ? tier.badge : 'border-[#cbb28b] bg-[#efe1c5] text-[#8c7864]'
                  }`}
                >
                  {isUnlocked ? (
                    ach.tier === 'cosmic' ? (
                      <Sparkles className="h-4 w-4" />
                    ) : (
                      <Award className="h-4 w-4" />
                    )
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-display text-xs font-bold text-[#4a3525]">
                      {ach.title}
                    </span>
                    <span
                      className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold ${tier.badge}`}
                    >
                      +{ach.points}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10px] leading-snug font-semibold text-[#5e4430]">
                    {ach.description}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-[9px] font-extrabold text-[#755841]">
                    <span className="uppercase">{tier.label}</span>
                    {isUnlocked && record ? (
                      <span className="flex items-center gap-0.5 text-[#3c8753]">
                        <CheckCircle2 className="h-3 w-3" />
                        Unlocked{record.year ? ` (${record.year})` : ''}
                      </span>
                    ) : (
                      <span>Locked</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ----------------------------------------------------------------------------
// Live Floating Achievement Unlock Toast Banner
// ----------------------------------------------------------------------------
export const AchievementToast: React.FC = () => {
  const queue = useGameStore((s) => s.achievementToastQueue);
  const dismiss = useGameStore((s) => s.dismissAchievementToast);

  const current = queue[0] ?? null;

  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => {
      dismiss(current.id);
    }, 5200);
    return () => clearTimeout(timer);
  }, [current, dismiss]);

  if (!current) return null;
  const tier = TIER_STYLES[current.tier];

  return (
    <div className="pointer-events-auto fixed bottom-[126px] left-1/2 z-50 -translate-x-1/2">
      <button
        type="button"
        onClick={() => dismiss(current.id)}
        className={`parchment-panel animate-cozy-pop flex items-center gap-3 border-[2.5px] ${tier.border} bg-gradient-to-r from-[#fff8e7] via-[#fce9b5] to-[#fff8e7] px-4 py-2.5 text-left shadow-lg`}
      >
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 ${tier.badge}`}
        >
          <Trophy className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#8c5a18]">
            <span>Achievement Unlocked!</span>
            <span className={`rounded border px-1 py-0.2 text-[9px] ${tier.badge}`}>
              +{current.points} pts
            </span>
          </div>
          <div className="font-display text-sm font-bold text-[#3d2410]">
            {current.title}
          </div>
          <div className="text-[11px] font-semibold text-[#5e4430]">
            {current.description}
          </div>
        </div>
      </button>
    </div>
  );
};

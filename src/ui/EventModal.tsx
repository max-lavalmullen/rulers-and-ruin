// ============================================================================
// Storybook Illustrated Event Popup Modal
// Displays active EU5 flavor & historical events with mechanical choices
// ============================================================================

import React from 'react';
import { ScrollText, Sparkles } from 'lucide-react';
import { formatGameDate } from '../shared/constants';
import type { EventChoiceEffect } from '../shared/types';
import { useGameStore } from '../store/gameStore';
import { PortraitAvatar } from './PortraitAvatar';
import { formatSigned, titleCase } from './formatters';

function getEffectPills(effects: EventChoiceEffect): Array<{ text: string; tone: 'good' | 'bad' | 'neutral' }> {
  const pills: Array<{ text: string; tone: 'good' | 'bad' | 'neutral' }> = [];
  if (effects.treasury) {
    pills.push({
      text: `${formatSigned(effects.treasury)} Ducats`,
      tone: effects.treasury > 0 ? 'good' : 'bad',
    });
  }
  if (effects.stability) {
    pills.push({
      text: `${formatSigned(effects.stability)} Stability`,
      tone: effects.stability > 0 ? 'good' : 'bad',
    });
  }
  if (effects.legitimacy) {
    pills.push({
      text: `${formatSigned(effects.legitimacy)} Legitimacy`,
      tone: effects.legitimacy > 0 ? 'good' : 'bad',
    });
  }
  if (effects.prestige) {
    pills.push({
      text: `${formatSigned(effects.prestige)} Prestige`,
      tone: effects.prestige > 0 ? 'good' : 'bad',
    });
  }
  if (effects.crownPower) {
    pills.push({
      text: `${formatSigned(effects.crownPower)} Crown Power`,
      tone: effects.crownPower > 0 ? 'good' : 'bad',
    });
  }
  if (effects.manpower) {
    pills.push({
      text: `${formatSigned(effects.manpower)} Manpower`,
      tone: effects.manpower > 0 ? 'good' : 'bad',
    });
  }
  if (effects.estateSatisfaction) {
    for (const [est, val] of Object.entries(effects.estateSatisfaction)) {
      if (val) {
        pills.push({
          text: `${titleCase(est)} ${formatSigned(val)} Sat.`,
          tone: val > 0 ? 'good' : 'bad',
        });
      }
    }
  }
  if (effects.modifier) {
    pills.push({
      text: `Modifier: ${effects.modifier.name}`,
      tone: 'neutral',
    });
  }
  return pills;
}

export const EventModal: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const sendCommand = useGameStore((s) => s.sendCommand);

  if (!snapshot) return null;
  const playerEvent = snapshot.activeEvents.find(
    (e) => e.countryId === snapshot.playerCountryId
  );
  if (!playerEvent) return null;

  const player = snapshot.countries[snapshot.playerCountryId];

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#2e1e12]/45 p-4 backdrop-blur-[2px]">
      <div className="parchment-panel animate-cozy-pop w-full max-w-lg overflow-hidden">
        {/* Gold Ribbon Header */}
        <div className="ribbon-header flex items-center justify-between px-5 py-3">
          <div className="flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-[#3d2410]" />
            <h2 className="font-display text-lg font-bold text-[#3d2410]">
              {playerEvent.title}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="rounded-lg border border-[#4a3525] bg-[#fff8e7] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#4a3525]">
              {playerEvent.category}
            </span>
            <span className="text-xs font-bold text-[#5a391a]">
              {formatGameDate(playerEvent.date)}
            </span>
          </div>
        </div>

        {/* Storybook Illustration Strip + Chibi Portrait */}
        <div className="flex items-center gap-4 border-b-2 border-[#e3cfa6] bg-gradient-to-r from-[#f7e5be] via-[#fff5db] to-[#f4dfba] px-5 py-4">
          <PortraitAvatar
            seed={playerEvent.portraitSeed}
            size={74}
            rank={player?.rank}
            cultureId={player?.primaryCultureId}
            religionId={player?.religionId}
            portraitKey={player?.ruler.portraitKey}
            governmentType={player?.governmentType}
            year={snapshot.date.year}
            mood={playerEvent.category === 'situation' ? 'worried' : 'neutral'}
          />
          <div className="flex-1">
            <div className="mb-1 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wide text-[#8c6747]">
              <Sparkles className="h-3.5 w-3.5 text-[#e5a93c]" />
              Royal Dispatch to {player?.name ?? 'The Realm'}
            </div>
            <p className="text-sm leading-relaxed font-semibold text-[#4a3525]">
              {playerEvent.description}
            </p>
          </div>
        </div>

        {/* Tactile Choice Buttons */}
        <div className="space-y-2.5 p-4">
          {playerEvent.choices.map((choice, idx) => {
            const pills = getEffectPills(choice.effects);
            return (
              <button
                key={choice.id}
                onClick={() =>
                  sendCommand({
                    type: 'RESOLVE_EVENT',
                    instanceId: playerEvent.instanceId,
                    choiceId: choice.id,
                  })
                }
                className={`storybook-btn flex w-full flex-col items-start gap-1.5 px-4 py-3 text-left ${
                  idx === 0 ? 'storybook-btn-gold' : ''
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold">
                    {choice.label}
                  </span>
                </div>
                <div className="text-xs font-semibold opacity-85">
                  {choice.tooltip || choice.effects.summary}
                </div>
                {pills.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {pills.map((pill, i) => (
                      <span
                        key={i}
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${
                          pill.tone === 'good'
                            ? 'border-[#3c8753] bg-[#e5f7ea] text-[#28633a]'
                            : pill.tone === 'bad'
                              ? 'border-[#cc4b41] bg-[#fdebe8] text-[#9c3228]'
                              : 'border-[#cbb28b] bg-[#fffdf5] text-[#5e4430]'
                        }`}
                      >
                        {pill.text}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

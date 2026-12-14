import { useState } from 'react';
import { Coins, Gem, PackageOpen, Sparkles, X } from 'lucide-react';
import { sound } from '../game/sound';
import { PlayerProfile } from '../types/game';

interface MenuModalProps {
  kind: 'store' | 'treasures' | 'journal';
  profile: PlayerProfile;
  onBuyPack: (count: number, cost: number) => void;
  onSpinTreasure: () => string;
  onClaimQuest: (questId: string) => void;
  onClose: () => void;
}

export function MenuModal({
  kind,
  profile,
  onBuyPack,
  onSpinTreasure,
  onClaimQuest,
  onClose,
}: MenuModalProps) {
  const [treasureResult, setTreasureResult] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="wood-panel rounded-2xl w-full max-w-xl p-6 relative">
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded stone-bevel-btn flex items-center justify-center text-stone-300"
        >
          <X className="w-4 h-4" />
        </button>

        {kind === 'store' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pr-10">
              <h2 className="text-xl font-display font-bold text-amber-200">Blackstone Store</h2>
              <span className="flex items-center gap-1.5 text-xs font-bold text-amber-300 tabular-nums">
                <Coins className="w-4 h-4" />
                {profile.gold.toLocaleString()} Gold
              </span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-[#1a1320] border border-[#523e4e] flex flex-col items-center text-center gap-2">
                <PackageOpen className="w-9 h-9 text-purple-300" />
                <div className="font-display font-bold text-sm text-stone-100">1 Coven Pack</div>
                <div className="text-xs text-stone-400">5 Expansion Cards</div>
                <button
                  type="button"
                  disabled={profile.gold < 100}
                  onClick={() => {
                    sound.playVictory();
                    onBuyPack(1, 100);
                  }}
                  className="mt-2 w-full py-2 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-45 text-xs font-bold text-stone-950 tabular-nums"
                >
                  Buy · 100 Gold
                </button>
              </div>
              <div className="p-4 rounded-xl bg-[#1a1320] border border-amber-500/50 flex flex-col items-center text-center gap-2">
                <PackageOpen className="w-9 h-9 text-amber-300" />
                <div className="font-display font-bold text-sm text-stone-100">5 Coven Packs</div>
                <div className="text-xs text-stone-400">25 Cards + Bonus Rares</div>
                <button
                  type="button"
                  disabled={profile.gold < 450}
                  onClick={() => {
                    sound.playVictory();
                    onBuyPack(5, 450);
                  }}
                  className="mt-2 w-full py-2 rounded bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-xs font-bold text-stone-950 tabular-nums"
                >
                  Buy · 450 Gold
                </button>
              </div>
            </div>
          </div>
        )}

        {kind === 'treasures' && (
          <div className="space-y-4 text-center">
            <h2 className="text-xl font-display font-bold text-rose-200">Cursed Treasures</h2>
            <p className="text-xs text-stone-300">
              Spend 150 Gold to unseal a Darkmoon relic chest for Packs, Shards, or Gold.
            </p>
            <div className="flex justify-center py-2">
              <img
                src="/assets/extracted/vfx/expansion_chest.png"
                alt="Cursed Chest"
                referrerPolicy="no-referrer"
                className="w-28 h-28 object-contain"
              />
            </div>
            {treasureResult && (
              <div className="p-3 rounded-lg bg-purple-950/70 border border-purple-400/60 text-sm font-bold text-amber-200">
                {treasureResult}
              </div>
            )}
            <button
              type="button"
              disabled={profile.gold < 150}
              onClick={() => {
                sound.playVictory();
                setTreasureResult(onSpinTreasure());
              }}
              className="px-6 py-2.5 rounded-lg bg-gradient-to-b from-rose-600 to-rose-900 border border-rose-300 font-display text-xs font-bold text-white flex items-center gap-2 mx-auto disabled:opacity-45"
            >
              <Sparkles className="w-4 h-4" />
              Unseal Relic (150 Gold)
            </button>
          </div>
        )}

        {kind === 'journal' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between pr-10">
              <h2 className="text-xl font-display font-bold text-amber-200">Coven Journal</h2>
              <span className="flex items-center gap-1.5 text-xs font-bold text-sky-300 tabular-nums">
                <Gem className="w-4 h-4" />
                {profile.shards.toLocaleString()} Shards
              </span>
            </div>
            <div className="space-y-2.5">
              {profile.quests.map((q) => {
                const ready = q.progress >= q.target && !q.claimed;
                return (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-lg bg-[#19131d] border border-[#4f3c48] flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-bold text-amber-200">{q.title}</div>
                      <div className="text-xs text-stone-400">{q.description}</div>
                      <div className="text-[11px] text-stone-300 mt-1 tabular-nums">
                        {q.progress}/{q.target} · +{q.goldReward}g / +{q.shardReward} Shards
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        sound.playVictory();
                        onClaimQuest(q.id);
                      }}
                      className={`px-3.5 py-1.5 rounded text-xs font-bold ${
                        q.claimed
                          ? 'bg-stone-800 text-stone-500'
                          : ready
                            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                            : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      {q.claimed ? 'Claimed' : ready ? 'Claim' : 'Active'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

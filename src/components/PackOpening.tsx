import { useState } from 'react';
import { ArrowLeft, PackageOpen, Sparkles } from 'lucide-react';
import { CARDS } from '../data/catalog';
import { sound } from '../game/sound';
import { CardDef, PlayerProfile } from '../types/game';

interface PackOpeningProps {
  profile: PlayerProfile;
  onOpenPack: (cards: CardDef[]) => void;
  onBack: () => void;
}

export function PackOpening({ profile, onOpenPack, onBack }: PackOpeningProps) {
  const [openedCards, setOpenedCards] = useState<CardDef[] | null>(null);
  const [revealed, setRevealed] = useState<boolean[]>([false, false, false, false, false]);

  const handleCrackPack = () => {
    if (profile.packsAvailable <= 0) return;
    sound.playVictory();
    const pulled: CardDef[] = [];
    for (let i = 0; i < 5; i += 1) {
      const idx = Math.floor(Math.random() * CARDS.length);
      pulled.push(CARDS[idx]);
    }
    // Guarantee at least one Rare or higher
    if (!pulled.some((c) => c.rarity !== 'common')) {
      const rares = CARDS.filter((c) => c.rarity === 'rare' || c.rarity === 'legendary');
      pulled[4] = rares[Math.floor(Math.random() * rares.length)];
    }
    setOpenedCards(pulled);
    setRevealed([false, false, false, false, false]);
    onOpenPack(pulled);
  };

  const revealAll = () => {
    sound.playSpell();
    setRevealed([true, true, true, true, true]);
  };

  return (
    <div className="fixed inset-0 bg-[#120d17] flex flex-col items-center justify-between p-6 overflow-hidden">
      <div
        className="absolute inset-0 opacity-20 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: `url('/assets/aistudio/image_509afb92.png')` }}
      />

      {/* Top Header */}
      <div className="relative z-10 w-full max-w-5xl pl-20 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-extrabold text-amber-200">
            OPEN COVEN PACKS
          </h1>
          <p className="text-xs text-stone-400">
            Unopened Packs: <strong className="text-sky-300 tabular-nums">{profile.packsAvailable}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            sound.playButton();
            onBack();
          }}
          className="flex items-center gap-1.5 px-4 py-2 rounded stone-bevel-btn text-xs font-bold text-stone-100"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Menu
        </button>
      </div>

      {/* Center Pack Altar */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center w-full max-w-5xl">
        {!openedCards ? (
          <div className="flex flex-col items-center gap-5">
            <button
              type="button"
              onClick={handleCrackPack}
              disabled={profile.packsAvailable <= 0}
              className={`group relative w-52 h-72 rounded-2xl overflow-hidden border-2 transition-transform ${
                profile.packsAvailable > 0
                  ? 'border-purple-400 ring-4 ring-purple-500/40 hover:scale-105 cursor-pointer shadow-[0_0_45px_rgba(168,85,247,0.5)]'
                  : 'border-stone-700 opacity-50 cursor-not-allowed'
              }`}
            >
              <img
                src="/assets/extracted/cardbacks/void_nightmare.png"
                alt="Dark Coven Card Pack"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent flex flex-col items-center justify-end p-4">
                <PackageOpen className="w-7 h-7 text-amber-300 mb-1" />
                <span className="font-display font-bold text-sm text-amber-100">
                  {profile.packsAvailable > 0 ? 'CLICK TO SHATTER PACK' : 'NO PACKS LEFT'}
                </span>
              </div>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 w-full">
            <div className="grid grid-cols-5 gap-4 w-full max-w-4xl">
              {openedCards.map((card, i) => {
                const isRev = revealed[i];
                const ringColor =
                  card.rarity === 'legendary'
                    ? 'ring-4 ring-amber-400'
                    : card.rarity === 'epic'
                      ? 'ring-4 ring-purple-400'
                      : card.rarity === 'rare'
                        ? 'ring-3 ring-sky-400'
                        : 'border border-stone-500';
                return (
                  <button
                    key={`${card.id}_${i}`}
                    type="button"
                    onClick={() => {
                      sound.playCardHover();
                      setRevealed((prev) => prev.map((v, idx) => (idx === i ? true : v)));
                    }}
                    className={`aspect-[3/4.2] rounded-xl overflow-hidden shadow-2xl transition-all duration-300 hover:scale-105 ${
                      isRev ? ringColor : 'border-2 border-purple-500/60'
                    }`}
                  >
                    <img
                      src={isRev ? card.cardImage : '/assets/extracted/cardbacks/deaths_grace.png'}
                      alt={isRev ? card.name : 'Unrevealed card'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-4">
              {!revealed.every(Boolean) ? (
                <button
                  type="button"
                  onClick={revealAll}
                  className="px-6 py-2.5 rounded-lg bg-gradient-to-b from-purple-600 to-purple-900 border border-purple-300 font-display text-sm font-bold text-white flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  Reveal All Cards
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpenedCards(null)}
                  className="px-6 py-2.5 rounded-lg bg-gradient-to-b from-sky-500 to-blue-800 border border-sky-200 font-display text-sm font-bold text-white"
                >
                  Done ({profile.packsAvailable} Packs Remaining)
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

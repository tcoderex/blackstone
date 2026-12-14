import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { ARENAS, CARD_BACKS, CARD_BY_ID, HERO_BY_ID, POWER_BY_ID } from '../data/catalog';
import { sound } from '../game/sound';
import { CardFaction, PlayerProfile } from '../types/game';

interface DeckSelectProps {
  profile: PlayerProfile;
  mode: 'standard' | 'arena' | 'boss';
  onSelectDeck: (deckId: string) => void;
  onPlay: () => void;
  onOpenCollection: () => void;
  onBack: () => void;
}

const FACTION_RIBBON: Record<CardFaction, string> = {
  lich: 'from-[#1b4a56] via-[#13333d] to-[#0a1d24] border-cyan-300/30',
  vampire: 'from-[#6c161b] via-[#4a0e12] to-[#290709] border-rose-300/30',
  void: 'from-[#461b66] via-[#2e1045] to-[#190726] border-purple-300/35',
  briar: 'from-[#1f4d2d] via-[#14341e] to-[#0a1c10] border-emerald-300/30',
  plague: 'from-[#4a3e19] via-[#31290f] to-[#1b1607] border-amber-300/30',
  neutral: 'from-[#423832] via-[#2c2521] to-[#191512] border-stone-300/25',
};

export function DeckSelect({
  profile,
  mode,
  onSelectDeck,
  onPlay,
  onOpenCollection,
  onBack,
}: DeckSelectProps) {
  const [page, setPage] = useState(0);
  const [showInspector, setShowInspector] = useState(false);

  const selectedDeck =
    profile.decks.find((d) => d.id === profile.selectedDeckId) ?? profile.decks[0];
  const hero = HERO_BY_ID[selectedDeck.heroId] ?? HERO_BY_ID.lich_lord;
  const power = POWER_BY_ID[hero.powerId] ?? POWER_BY_ID.lich_grasp;
  const equippedBack =
    CARD_BACKS.find((b) => b.id === profile.equippedCardBackId) ?? CARD_BACKS[0];
  const equippedArena =
    ARENAS.find((a) => a.id === profile.equippedArenaId) ?? ARENAS[0];

  const totalPages = Math.max(1, Math.ceil(profile.decks.length / 9));
  const safePage = Math.min(page, totalPages - 1);
  const visibleDecks = profile.decks.slice(safePage * 9, safePage * 9 + 9);

  const deckBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of selectedDeck.cardIds) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({ card: CARD_BY_ID[id], count }))
      .filter((x) => x.card)
      .sort((a, b) => a.card.cost - b.card.cost || a.card.name.localeCompare(b.card.name));
  }, [selectedDeck]);

  const modeTitle =
    mode === 'boss' ? 'Lich Citadel' : mode === 'arena' ? 'Arena Gauntlet' : 'Play Wild';

  return (
    <div className="fixed inset-0 bg-[#0b0807] flex items-center justify-center overflow-hidden select-none">
      {/* Subtle blurred tavern ambiance around widescreen letterbox */}
      <img
        src="/assets/extracted/ui/deck_select_frame.png"
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-30 blur-sm scale-105 pointer-events-none"
      />
      <div className="absolute inset-0 bg-black/50 pointer-events-none" />

      {/* Exact 1344:731 Carved Tavern Deck Select Stage */}
      <div
        className="relative z-10 w-[min(100vw,calc(100vh*1.8386))] h-[min(100vh,calc(100vw*0.5439))] shadow-[0_0_90px_rgba(0,0,0,0.95)] overflow-hidden"
        role="region"
        aria-label="Choose Your Deck"
      >
        <img
          src="/assets/extracted/ui/deck_select_frame.png"
          alt="Blackstone Deck Selection Board"
          referrerPolicy="no-referrer"
          className="w-full h-full object-fill pointer-events-none"
        />

        {/* Top-Left Live Card Back Icon */}
        <button
          type="button"
          title={`Card Back: ${equippedBack.name} (Click to customize in Collection)`}
          onClick={() => {
            sound.playButton();
            onOpenCollection();
          }}
          style={{ left: '23.1%', top: '1.3%', width: '3.6%', height: '6.6%' }}
          className="absolute rounded overflow-hidden border border-amber-400/70 shadow-md hover:brightness-115 transition-all cursor-pointer"
        >
          <img
            src={equippedBack.image}
            alt={equippedBack.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </button>

        {/* Top Mode Title Plaque */}
        <div
          style={{ left: '28.5%', top: '1.2%', width: '19.8%', height: '4.6%' }}
          className="absolute flex items-center justify-center pointer-events-none"
        >
          <span className="font-display font-extrabold text-[clamp(12px,1.25vw,18px)] text-[#f5ecd9] tracking-wide drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">
            {modeTitle}
          </span>
        </div>

        {/* Left Page Navigation Arrow */}
        {totalPages > 1 && (
          <button
            type="button"
            aria-label="Previous deck page"
            onClick={() => {
              sound.playButton();
              setPage((p) => (p - 1 + totalPages) % totalPages);
            }}
            style={{ left: '13.5%', top: '44.2%', width: '3.6%', height: '10.8%' }}
            className="absolute flex items-center justify-center rounded-lg hover:bg-amber-400/15 text-amber-200/80 hover:text-amber-100 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Right Page Arrow (when >9 decks exist) */}
        {totalPages > 1 && (
          <button
            type="button"
            aria-label="Next deck page"
            onClick={() => {
              sound.playButton();
              setPage((p) => (p + 1) % totalPages);
            }}
            style={{ left: '57.6%', top: '44.2%', width: '3.2%', height: '10.8%' }}
            className="absolute flex items-center justify-center rounded-lg bg-[#241b18]/80 border border-[#6e5c4c] hover:border-amber-300 text-amber-200 cursor-pointer shadow-lg"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* 3x3 Sculpted Hearthstone Deck Plaques */}
        <div
          style={{ left: '19.8%', top: '20.0%', width: '37.2%', height: '59.2%' }}
          className="absolute grid grid-cols-3 grid-rows-3 gap-x-[2.2%] gap-y-[3.2%]"
        >
          {visibleDecks.map((deck) => {
            const dHero = HERO_BY_ID[deck.heroId] ?? HERO_BY_ID.lich_lord;
            const dPower = POWER_BY_ID[dHero.powerId] ?? POWER_BY_ID.lich_grasp;
            const isSelected = deck.id === selectedDeck.id;
            const ribbonClass =
              FACTION_RIBBON[dHero.faction] ?? FACTION_RIBBON.neutral;

            return (
              <button
                key={deck.id}
                type="button"
                data-testid={`deck-slot-${deck.id}`}
                aria-pressed={isSelected}
                onClick={() => {
                  sound.playButton();
                  onSelectDeck(deck.id);
                }}
                className="group relative w-full h-full flex flex-col items-center cursor-pointer focus:outline-none"
              >
                {/* Pointed Vertical Faction Pennant behind the Iron Plaque */}
                <div
                  style={{
                    clipPath: 'polygon(0% 0%, 100% 0%, 100% 85%, 50% 100%, 0% 85%)',
                  }}
                  className={`absolute inset-x-[12%] top-0 bottom-0 bg-gradient-to-b ${ribbonClass} border-x shadow-inner transition-brightness ${
                    isSelected ? 'brightness-125' : 'group-hover:brightness-115'
                  }`}
                />

                {/* Top Faction Ribbon Cap */}
                <div className="relative z-10 w-[76%] h-[8%] border-t border-white/15" />

                {/* Carved Iron Deck Banner + Portrait (exact 152x60 upper banner) */}
                <div
                  className={`relative z-10 w-full aspect-[152/60] rounded-[4px] overflow-hidden border-[2px] transition-all duration-150 bg-[#141013] ${
                    isSelected
                      ? 'border-sky-300 ring-2 ring-sky-400/90 shadow-[0_0_22px_rgba(56,189,248,0.95)] scale-[1.03]'
                      : 'border-[#6b635e] shadow-[0_4px_10px_rgba(0,0,0,0.85)] group-hover:border-amber-300/80 group-hover:scale-[1.02]'
                  }`}
                >
                  <img
                    src={deck.bannerImage}
                    alt={deck.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-fill group-hover:scale-105 transition-transform duration-200"
                  />
                  {deck.isCustom && (
                    <>
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                      <div className="absolute inset-x-1 bottom-0.5 text-center">
                        <span className="block truncate font-display font-bold text-[clamp(9px,0.88vw,12.5px)] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)]">
                          {deck.name}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                {/* Circular Bronze Hero Power Medallion on Lower Pennant */}
                <div className="relative z-10 mt-[4%] w-[27%] aspect-square rounded-full border-[2px] border-[#9b7e54] bg-[#161218] overflow-hidden shadow-[0_3px_8px_rgba(0,0,0,0.9)] group-hover:border-amber-300 transition-colors">
                  <img
                    src={dPower.iconImage}
                    alt={dPower.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom-Center Sculpted "My Collection" Button Overlay */}
        <button
          type="button"
          data-testid="deck-collection-btn"
          aria-label="My Collection"
          onClick={() => {
            sound.playButton();
            onOpenCollection();
          }}
          style={{ left: '29.0%', top: '89.1%', width: '16.6%', height: '5.6%' }}
          className="absolute rounded-md cursor-pointer transition-all hover:bg-purple-400/15 hover:ring-2 hover:ring-purple-300/65"
        />

        {/* "?" Deck Preview / Help Seal */}
        <button
          type="button"
          aria-label="Inspect selected deck list"
          onClick={() => {
            sound.playButton();
            setShowInspector((v) => !v);
          }}
          style={{ left: '54.4%', top: '83.5%', width: '4.9%', height: '9.0%' }}
          className="absolute rounded-full cursor-pointer transition-all hover:bg-amber-300/15 hover:ring-2 hover:ring-amber-300/70"
        />

        {/* Right Panel: Live Rank Number inside Crimson Diamond Crest */}
        <div
          style={{ left: '64.6%', top: '14.4%', width: '6.4%', height: '6.4%' }}
          className="absolute flex items-center justify-center pointer-events-none"
        >
          <span className="font-display font-extrabold text-[clamp(16px,2.05vw,30px)] text-amber-100 tabular-nums drop-shadow-[0_2px_4px_rgba(0,0,0,0.98)]">
            {profile.rank}
          </span>
        </div>

        {/* Right Panel: Live Hero Arch Portrait */}
        <div
          style={{ left: '66.8%', top: '28.2%', width: '11.3%', height: '24.2%' }}
          className="absolute rounded-t-[999px] rounded-b-sm border-[2.5px] border-[#78716c] bg-[#120e15] overflow-hidden shadow-[inset_0_0_18px_rgba(0,0,0,0.9),0_6px_16px_rgba(0,0,0,0.85)]"
        >
          <img
            src={hero.portraitImage}
            alt={hero.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15 pointer-events-none" />
        </div>

        {/* Hero Level 60 & Purple XP Bar */}
        <div
          style={{ left: '65.7%', top: '53.2%', width: '13.1%', height: '4.2%' }}
          className="absolute flex items-center gap-1.5 px-1 pointer-events-none"
        >
          <span className="px-1.5 py-0.5 rounded bg-[#231d1b] border border-[#84725e] text-[clamp(9px,0.8vw,11px)] font-extrabold text-stone-100 tabular-nums shadow">
            60
          </span>
          <div className="flex-1 h-[55%] rounded-sm bg-[#161218] border border-[#5f524a] overflow-hidden p-[1px]">
            <div className="w-full h-full bg-gradient-to-r from-purple-700 via-fuchsia-500 to-purple-400 rounded-[1px]" />
          </div>
        </div>

        {/* Overlapping Circular Hero Power Medallion + Mana 2 Gem */}
        <div
          style={{ left: '76.1%', top: '41.1%', width: '5.9%', height: '10.8%' }}
          className="absolute"
          title={`${power.name}: ${power.description}`}
        >
          <div className="w-full h-full rounded-full border-[2.5px] border-[#a58657] bg-[#17121b] overflow-hidden shadow-[0_4px_14px_rgba(0,0,0,0.95)]">
            <img
              src={power.iconImage}
              alt={power.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-[36%] aspect-square rounded-full bg-gradient-to-b from-sky-300 to-blue-700 border border-sky-100 text-white font-display font-extrabold text-[clamp(9px,0.85vw,12px)] flex items-center justify-center shadow-md tabular-nums">
            {power.cost}
          </span>
        </div>

        {/* Selected Deck Name & Wins Count */}
        <div
          style={{ left: '62.2%', top: '61.5%', width: '20.2%', height: '9.2%' }}
          className="absolute flex flex-col items-center justify-center text-center px-2 pointer-events-none"
        >
          <div className="font-display font-extrabold text-[clamp(12px,1.2vw,17px)] text-[#f5f0e6] truncate max-w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">
            {selectedDeck.name}
          </div>
          <div className="font-display font-bold text-[clamp(10px,0.9vw,13px)] text-[#c85848] tabular-nums mt-0.5 drop-shadow">
            Wins: {selectedDeck.wins}
          </div>
        </div>

        {/* Glowing Swirling Blue PLAY Button Orb */}
        <button
          type="button"
          data-testid="deck-play-btn"
          aria-label="Play Match"
          onClick={() => {
            sound.playButton();
            onPlay();
          }}
          style={{ left: '67.5%', top: '73.8%', width: '10.6%', height: '19.0%' }}
          className="absolute rounded-full cursor-pointer transition-all duration-150 hover:scale-105 hover:brightness-120 hover:shadow-[0_0_34px_rgba(56,189,248,0.85)] active:scale-95"
        />

        {/* Sculpted Brass Back Button */}
        <button
          type="button"
          data-testid="deck-back-btn"
          aria-label="Back to Main Menu"
          onClick={() => {
            sound.playButton();
            onBack();
          }}
          style={{ left: '78.8%', top: '89.9%', width: '6.8%', height: '5.8%' }}
          className="absolute rounded cursor-pointer transition-all hover:bg-amber-300/15 hover:ring-2 hover:ring-amber-300/75"
        />

        {/* Bottom-Left Deck & Arena Info */}
        <div
          style={{ left: '0.7%', bottom: '0.4%' }}
          className="absolute text-[clamp(9px,0.78vw,11px)] text-stone-300 font-semibold tracking-wide pointer-events-none drop-shadow"
        >
          {equippedArena.name} · {selectedDeck.cardIds.length}/20 Cards
        </div>

        {/* Bottom-Right Live Gold Counter beside the carved coin */}
        <div
          style={{ right: '6.0%', bottom: '0.4%', width: '4.6%', height: '3.0%' }}
          className="absolute flex items-center justify-end pr-1 text-[clamp(10px,0.85vw,12px)] font-extrabold text-amber-200 tabular-nums pointer-events-none"
        >
          {profile.gold.toLocaleString()}
        </div>

        {/* Optional Deck Inspector Popover (triggered by ? seal) */}
        {showInspector && (
          <div
            className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-6"
            onClick={() => setShowInspector(false)}
          >
            <div
              className="wood-panel rounded-2xl w-full max-w-lg p-5 border-2 border-amber-500/45 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#4c392c] pb-2.5">
                <div>
                  <h3 className="font-display font-extrabold text-lg text-amber-200">
                    {selectedDeck.name} · {hero.className}
                  </h3>
                  <p className="text-xs text-stone-400">
                    Hero Power: <span className="text-stone-200">{power.name}</span> —{' '}
                    {power.description}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close deck inspector"
                  onClick={() => setShowInspector(false)}
                  className="w-8 h-8 rounded stone-bevel-btn flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
                {deckBreakdown.map(({ card, count }) => (
                  <div
                    key={card.id}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#211714] border border-[#4c382a] text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded bg-sky-700 text-white font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {card.cost}
                      </span>
                      <span className="truncate text-stone-100">{card.name}</span>
                    </div>
                    <span className="text-amber-300 font-bold tabular-nums ml-2">×{count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

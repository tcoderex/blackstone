import { useMemo, useState } from 'react';
import { ArrowLeft, Gem, Hammer, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { CARD_BACKS, CARD_BY_ID, CARDS, CARD_STYLES, HEROES } from '../data/catalog';
import { sound } from '../game/sound';
import { CardDef, CardFaction, PlayerProfile } from '../types/game';

interface CollectionViewProps {
  profile: PlayerProfile;
  onEquipCardBack: (id: string) => void;
  onUpdateDeck: (deckId: string, cardIds: string[]) => void;
  onCreateDeck: (name: string, heroId: string) => void;
  onCraftCard: (card: CardDef) => void;
  onDisenchantCard: (card: CardDef) => void;
  onBack: () => void;
}

const FACTIONS: { id: 'all' | CardFaction; label: string }[] = [
  { id: 'all', label: 'All Cards' },
  { id: 'lich', label: 'Death Knight' },
  { id: 'vampire', label: 'Blood Coven' },
  { id: 'plague', label: 'Abomination' },
  { id: 'void', label: 'Void Cult' },
  { id: 'briar', label: 'Briar' },
  { id: 'neutral', label: 'Neutral' },
];

export function CollectionView({
  profile,
  onEquipCardBack,
  onUpdateDeck,
  onCreateDeck,
  onCraftCard,
  onDisenchantCard,
  onBack,
}: CollectionViewProps) {
  const [viewMode, setViewMode] = useState<'cards' | 'cardbacks'>('cards');
  const [factionFilter, setFactionFilter] = useState<'all' | CardFaction>('all');
  const [manaFilter, setManaFilter] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [craftingMode, setCraftingMode] = useState(false);
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [newDeckName, setNewDeckName] = useState('');
  const [showNewDeckForm, setShowNewDeckForm] = useState(false);

  const cardStyle =
    CARD_STYLES.find((s) => s.id === profile.equippedCardStyleId) ?? CARD_STYLES[0];

  const filteredCards = useMemo(() => {
    return CARDS.filter((c) => {
      if (factionFilter !== 'all' && c.faction !== factionFilter) return false;
      if (manaFilter !== null) {
        if (manaFilter === 7 && c.cost < 7) return false;
        if (manaFilter < 7 && c.cost !== manaFilter) return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!c.name.toLowerCase().includes(q) && !c.text.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [factionFilter, manaFilter, search]);

  const editingDeck = editingDeckId
    ? profile.decks.find((d) => d.id === editingDeckId) ?? null
    : null;

  const handleCardAction = (card: CardDef) => {
    if (editingDeck) {
      const currentCount = editingDeck.cardIds.filter((id) => id === card.id).length;
      const limit = card.rarity === 'legendary' ? 1 : 2;
      if (editingDeck.cardIds.length >= 20 || currentCount >= limit) return;
      sound.playCardHover();
      onUpdateDeck(editingDeck.id, [...editingDeck.cardIds, card.id]);
      return;
    }
    if (craftingMode) {
      sound.playButton();
      onCraftCard(card);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#1a110e] flex flex-col overflow-hidden">
      {/* Top Faction Ribbon */}
      <div className="bg-[#18100d] border-b-2 border-[#4d392b] pl-24 pr-5 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => {
              sound.playButton();
              setViewMode('cards');
            }}
            className={`px-3.5 py-1.5 rounded text-xs font-display font-bold whitespace-nowrap ${
              viewMode === 'cards'
                ? 'bg-amber-500 text-stone-950'
                : 'stone-bevel-btn text-stone-200'
            }`}
          >
            Cards ({CARDS.length})
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playButton();
              setViewMode('cardbacks');
            }}
            className={`px-3.5 py-1.5 rounded text-xs font-display font-bold whitespace-nowrap ${
              viewMode === 'cardbacks'
                ? 'bg-amber-500 text-stone-950'
                : 'stone-bevel-btn text-stone-200'
            }`}
          >
            Card Backs ({CARD_BACKS.length})
          </button>

          {viewMode === 'cards' && (
            <div className="flex items-center gap-1 ml-2 pl-2 border-l border-[#453226]">
              {FACTIONS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFactionFilter(f.id)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold whitespace-nowrap ${
                    factionFilter === f.id
                      ? 'bg-[#4f3a2c] text-amber-200 border border-amber-400/70'
                      : 'text-stone-400 hover:text-stone-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="flex items-center gap-1.5 px-3 py-1 rounded bg-black/50 border border-sky-500/40 text-xs font-bold text-sky-300 tabular-nums">
            <Gem className="w-3.5 h-3.5" />
            {profile.shards.toLocaleString()} Shards
          </span>
          <button
            type="button"
            onClick={() => {
              sound.playButton();
              onBack();
            }}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded stone-bevel-btn text-xs font-bold text-stone-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
        </div>
      </div>

      {/* Main Book + Right "My Decks" Sidebar */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Left: Leather & Parchment Grimoire Book */}
        <div className="lg:col-span-9 p-5 flex flex-col justify-between overflow-hidden">
          <div className="parchment-page rounded-xl flex-1 p-5 flex flex-col overflow-hidden border-4 border-[#463123]">
            {/* Book Page Header */}
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#9d815a]">
              <h2 className="text-2xl font-display font-extrabold text-[#2a1a10]">
                {viewMode === 'cardbacks'
                  ? 'Card Backs'
                  : FACTIONS.find((f) => f.id === factionFilter)?.label}
              </h2>
              {editingDeck && (
                <div className="text-xs font-bold px-3 py-1 rounded bg-[#2a1c14] text-amber-200">
                  Editing “{editingDeck.name}” — click cards to add ({editingDeck.cardIds.length}/20)
                </div>
              )}
              {craftingMode && !editingDeck && (
                <div className="text-xs font-bold px-3 py-1 rounded bg-purple-900 text-purple-100">
                  Crafting Active — click a card to Craft (+1) or use Disenchant
                </div>
              )}
            </div>

            {/* Book Grid */}
            <div className="flex-1 overflow-y-auto pr-2">
              {viewMode === 'cards' ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-3">
                  {filteredCards.map((card) => {
                    const owned = profile.ownedCardCounts[card.id] ?? 0;
                    const inDeckCount = editingDeck
                      ? editingDeck.cardIds.filter((id) => id === card.id).length
                      : 0;
                    return (
                      <div key={card.id} className="flex flex-col items-center">
                        <button
                          type="button"
                          onClick={() => handleCardAction(card)}
                          className={`group relative w-full max-w-[168px] aspect-[3/4.2] rounded-lg overflow-hidden shadow-lg transition-transform hover:scale-105 ${
                            owned === 0 && !craftingMode ? 'grayscale opacity-60' : ''
                          }`}
                        >
                          <img
                            src={card.cardImage}
                            alt={card.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {cardStyle.sheenClass && (
                            <div
                              className={`absolute inset-0 pointer-events-none ${cardStyle.sheenClass}`}
                            />
                          )}
                          {editingDeck && inDeckCount > 0 && (
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-sky-600 text-white text-[10px] font-extrabold tabular-nums shadow">
                              In Deck ×{inDeckCount}
                            </span>
                          )}
                        </button>
                        <div className="mt-1 flex items-center gap-2 text-xs font-bold text-[#3c2718] tabular-nums">
                          <span>×{owned}</span>
                          {craftingMode && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  sound.playButton();
                                  onCraftCard(card);
                                }}
                                className="px-1.5 py-0.5 rounded bg-purple-800 text-white text-[10px] hover:bg-purple-700"
                              >
                                Craft ({card.craftCost})
                              </button>
                              {owned > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    sound.playButton();
                                    onDisenchantCard(card);
                                  }}
                                  className="px-1.5 py-0.5 rounded bg-stone-700 text-amber-200 text-[10px] hover:bg-stone-600"
                                >
                                  Dust (+{Math.floor(card.craftCost / 4)})
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pb-3">
                  {CARD_BACKS.map((cb) => {
                    const isEquipped = profile.equippedCardBackId === cb.id;
                    return (
                      <div key={cb.id} className="flex flex-col items-center text-center">
                        <button
                          type="button"
                          onClick={() => {
                            sound.playButton();
                            onEquipCardBack(cb.id);
                          }}
                          className={`relative w-36 h-52 rounded-lg overflow-hidden shadow-xl transition-transform hover:scale-105 border-2 ${
                            isEquipped
                              ? 'border-sky-500 ring-4 ring-sky-400/60'
                              : 'border-[#5a4230]'
                          }`}
                        >
                          <img
                            src={cb.image}
                            alt={cb.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                        <div className="mt-1.5 text-sm font-bold text-[#2a1a10]">{cb.name}</div>
                        <div className="text-[11px] font-semibold text-[#6b4d34]">
                          {isEquipped ? 'Favorite · Equipped' : 'Click to Equip'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Filter & Crafting Bar */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 bg-[#150f0d] border border-[#4a3629] rounded-lg px-4 py-2">
            {/* Mana Crystals 0 - 7+ */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setManaFilter(null)}
                className={`px-2 py-1 rounded text-xs font-bold ${
                  manaFilter === null
                    ? 'bg-sky-600 text-white'
                    : 'bg-[#261c17] text-stone-300'
                }`}
              >
                All
              </button>
              {[0, 1, 2, 3, 4, 5, 6, 7].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setManaFilter(manaFilter === m ? null : m)}
                  className={`w-7 h-7 rounded bg-gradient-to-b text-xs font-extrabold tabular-nums border ${
                    manaFilter === m
                      ? 'from-sky-400 to-blue-700 border-sky-200 text-white'
                      : 'from-slate-700 to-slate-900 border-slate-600 text-sky-200'
                  }`}
                >
                  {m === 7 ? '7+' : m}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search cards or keywords..."
                aria-label="Search cards"
                className="w-full pl-8 pr-3 py-1.5 rounded bg-[#211815] border border-[#543e30] text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Crafting Toggle */}
            <button
              type="button"
              onClick={() => {
                sound.playButton();
                setCraftingMode((v) => !v);
              }}
              className={`flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-bold ${
                craftingMode
                  ? 'bg-purple-600 text-white border border-purple-300'
                  : 'stone-bevel-btn text-purple-200'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              {craftingMode ? 'Done Crafting' : 'Crafting'}
            </button>
          </div>
        </div>

        {/* Right Sidebar: My Decks / Deck Editor */}
        <div className="lg:col-span-3 bg-[#17110f] border-l-2 border-[#4d382a] p-4 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#3f2e22]">
            <h3 className="font-display font-bold text-amber-200 text-base">
              {editingDeck ? editingDeck.name : 'My Decks'}
            </h3>
            <span className="text-xs text-stone-400 tabular-nums">
              {editingDeck ? `${editingDeck.cardIds.length}/20` : `${profile.decks.length}/18`}
            </span>
          </div>

          {editingDeck ? (
            <>
              <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                {Array.from(new Set(editingDeck.cardIds))
                  .map((id) => ({
                    card: CARD_BY_ID[id],
                    count: editingDeck.cardIds.filter((x) => x === id).length,
                  }))
                  .filter((x) => x.card)
                  .sort((a, b) => a.card.cost - b.card.cost)
                  .map(({ card, count }) => (
                    <div
                      key={card.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#241a16] border border-[#4c382a] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-5 h-5 rounded bg-sky-700 text-white font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {card.cost}
                        </span>
                        <span className="truncate text-stone-100 font-medium">{card.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-amber-300 font-bold tabular-nums">×{count}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${card.name}`}
                          onClick={() => {
                            const idx = editingDeck.cardIds.indexOf(card.id);
                            if (idx >= 0) {
                              const next = [...editingDeck.cardIds];
                              next.splice(idx, 1);
                              onUpdateDeck(editingDeck.id, next);
                            }
                          }}
                          className="p-1 rounded hover:bg-rose-900/60 text-stone-400 hover:text-rose-200"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playButton();
                  setEditingDeckId(null);
                }}
                className="mt-3 w-full py-2 rounded bg-emerald-700 hover:bg-emerald-600 text-xs font-bold text-white"
              >
                Save Deck
              </button>
            </>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {profile.decks.map((deck) => (
                  <button
                    key={deck.id}
                    type="button"
                    onClick={() => {
                      sound.playButton();
                      setEditingDeckId(deck.id);
                    }}
                    className="w-full relative h-14 rounded-lg overflow-hidden border border-[#5a4332] hover:border-amber-400 text-left group"
                  >
                    <img
                      src={deck.bannerImage}
                      alt={deck.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent flex items-center justify-between px-3">
                      <span className="text-xs font-bold text-stone-100">{deck.name}</span>
                      <span className="text-[10px] text-amber-300 tabular-nums">
                        {deck.cardIds.length}/20
                      </span>
                    </div>
                  </button>
                ))}
              </div>

              {showNewDeckForm ? (
                <div className="mt-3 p-2.5 rounded bg-[#221916] border border-amber-500/50 space-y-2">
                  <input
                    type="text"
                    value={newDeckName}
                    onChange={(e) => setNewDeckName(e.target.value)}
                    placeholder="New deck name..."
                    className="w-full px-2.5 py-1.5 rounded bg-black/50 border border-[#543e30] text-xs text-stone-100"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!newDeckName.trim()) return;
                        const heroId = HEROES[profile.decks.length % HEROES.length].id;
                        onCreateDeck(newDeckName.trim(), heroId);
                        setNewDeckName('');
                        setShowNewDeckForm(false);
                      }}
                      className="flex-1 py-1.5 rounded bg-sky-600 text-xs font-bold text-white"
                    >
                      Create
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewDeckForm(false)}
                      className="px-2.5 py-1.5 rounded bg-stone-800 text-xs text-stone-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNewDeckForm(true)}
                  disabled={profile.decks.length >= 18}
                  className="mt-3 w-full py-2 rounded stone-bevel-btn text-xs font-bold text-amber-200 flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  New Deck ({profile.decks.length}/18)
                </button>
              )}

              <div className="mt-2 pt-2 border-t border-[#3b2c21] flex items-center justify-between text-[11px] text-stone-400">
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-purple-400" />
                  Click any deck to edit
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

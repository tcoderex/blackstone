import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  Flame,
  Gift,
  Layers,
  Map as MapIcon,
  Shield,
  Skull,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import {
  ANIMATIONS_VFX,
  ARENAS,
  CARD_BACKS,
  CARDS,
  CARD_STYLES,
  HEROES,
  HERO_POWERS,
} from '../data/catalog';
import { sound } from '../game/sound';
import { ArchiveTab, CardFaction, PlayerProfile } from '../types/game';

interface CovenArchivesProps {
  profile: PlayerProfile;
  onEquipCardBack: (id: string) => void;
  onEquipHero: (id: string) => void;
  onEquipCardStyle: (id: string) => void;
  onEquipVfx: (id: string) => void;
  onEquipArena: (id: string) => void;
  onToggleFavoriteCardBack: (id: string) => void;
  onClaimQuest: (questId: string) => void;
  onBack: () => void;
}

type CategoryFilter = 'all' | CardFaction | 'favorites';

interface ArchiveEntry {
  id: string;
  tab: ArchiveTab;
  name: string;
  subtitle: string;
  faction: CardFaction;
  image: string;
  lore: string;
  sheenClass?: string;
  colorHex?: string;
  isEquipped: boolean;
  isFavorite?: boolean;
}

const TABS: { id: ArchiveTab; label: string; icon: string; fallbackIcon: typeof Shield }[] = [
  { id: 'portraits', label: 'Hero Portraits', icon: '/assets/extracted/heroes/lich_lord.png', fallbackIcon: Shield },
  { id: 'abilities', label: 'Hero Abilities', icon: '/assets/extracted/powers/vampire_chalice.png', fallbackIcon: Flame },
  { id: 'cardbacks', label: 'Card Backs', icon: '/assets/extracted/cardbacks/deaths_grace.png', fallbackIcon: Layers },
  { id: 'styles', label: 'Card Styles', icon: '/assets/extracted/cards/ashwraith_herald.png', fallbackIcon: Sparkles },
  { id: 'animations', label: 'Animations & VFX', icon: '/assets/extracted/vfx/portal_icon.png', fallbackIcon: Wand2 },
  { id: 'arenas', label: 'Dark Arenas', icon: '/assets/extracted/vfx/dark_arena_icon.png', fallbackIcon: MapIcon },
  { id: 'rewards', label: 'Expansion Rewards', icon: '/assets/extracted/vfx/expansion_chest.png', fallbackIcon: Gift },
];

const SIDEBAR_FILTERS: { id: CategoryFilter; label: string }[] = [
  { id: 'all', label: 'All Collected' },
  { id: 'lich', label: 'Lich & Death Knight' },
  { id: 'vampire', label: 'Vampire & Blood Coven' },
  { id: 'plague', label: 'Abomination & Plague' },
  { id: 'void', label: 'Void & Eldritch Nightmares' },
  { id: 'briar', label: 'Briar & Forest Curses' },
  { id: 'favorites', label: 'Custom Presets' },
];

export function CovenArchives({
  profile,
  onEquipCardBack,
  onEquipHero,
  onEquipCardStyle,
  onEquipVfx,
  onEquipArena,
  onToggleFavoriteCardBack,
  onClaimQuest,
  onBack,
}: CovenArchivesProps) {
  const [activeTab, setActiveTab] = useState<ArchiveTab>('cardbacks');
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [selectedId, setSelectedId] = useState<string>('deaths_grace');
  const [previewingVfx, setPreviewingVfx] = useState(false);

  const allEntries = useMemo<ArchiveEntry[]>(() => {
    const list: ArchiveEntry[] = [];

    for (const h of HEROES) {
      list.push({
        id: h.id,
        tab: 'portraits',
        name: h.name,
        subtitle: `${h.className} · Portrait Unlocked`,
        faction: h.faction,
        image: h.portraitImage,
        lore: h.lore,
        isEquipped: profile.equippedHeroId === h.id,
      });
    }

    for (const p of HERO_POWERS) {
      const heroOwner = HEROES.find((h) => h.powerId === p.id);
      list.push({
        id: p.id,
        tab: 'abilities',
        name: p.name,
        subtitle: `${p.cost} Mana · Ability Unlocked`,
        faction: p.faction,
        image: p.cardPreviewImage ?? p.iconImage,
        lore: `${p.description}${heroOwner ? ` (Signature power of ${heroOwner.name})` : ''}`,
        isEquipped: heroOwner ? profile.equippedHeroId === heroOwner.id : false,
      });
    }

    for (const cb of CARD_BACKS) {
      list.push({
        id: cb.id,
        tab: 'cardbacks',
        name: cb.name,
        subtitle: profile.equippedCardBackId === cb.id ? 'Collected · Active' : 'Collected',
        faction: cb.faction,
        image: cb.image,
        lore: cb.lore,
        isEquipped: profile.equippedCardBackId === cb.id,
        isFavorite: profile.favoriteCardBacks.includes(cb.id),
      });
    }

    for (const st of CARD_STYLES) {
      const sampleCard = CARDS.find((c) => c.faction === st.faction) ?? CARDS[0];
      list.push({
        id: st.id,
        tab: 'styles',
        name: st.name,
        subtitle: profile.equippedCardStyleId === st.id ? 'Style Active' : 'Foil Unlocked',
        faction: st.faction,
        image: sampleCard.cardImage,
        lore: st.description,
        sheenClass: st.sheenClass,
        isEquipped: profile.equippedCardStyleId === st.id,
      });
    }

    for (const v of ANIMATIONS_VFX) {
      list.push({
        id: v.id,
        tab: 'animations',
        name: v.name,
        subtitle: `${v.category.toUpperCase()} · VFX Unlocked`,
        faction: v.faction,
        image: v.iconImage,
        lore: v.description,
        colorHex: v.colorHex,
        isEquipped: profile.equippedVfxId === v.id,
      });
    }

    for (const a of ARENAS) {
      list.push({
        id: a.id,
        tab: 'arenas',
        name: a.name,
        subtitle: profile.equippedArenaId === a.id ? 'Arena Active' : 'Board Unlocked',
        faction: a.faction,
        image: a.boardImage,
        lore: a.description,
        colorHex: a.ambientHex,
        isEquipped: profile.equippedArenaId === a.id,
      });
    }

    return list;
  }, [profile]);

  const tabEntries = useMemo(() => {
    return allEntries.filter((e) => {
      if (e.tab !== activeTab) return false;
      if (filter === 'all') return true;
      if (filter === 'favorites') return e.isEquipped || e.isFavorite;
      return e.faction === filter;
    });
  }, [allEntries, activeTab, filter]);

  const selectedEntry = useMemo(() => {
    return (
      tabEntries.find((e) => e.id === selectedId) ??
      tabEntries[0] ??
      allEntries.find((e) => e.id === 'deaths_grace')!
    );
  }, [tabEntries, selectedId, allEntries]);

  const handleEquip = (entry: ArchiveEntry) => {
    sound.playHeroPower();
    if (entry.tab === 'cardbacks') onEquipCardBack(entry.id);
    else if (entry.tab === 'portraits') onEquipHero(entry.id);
    else if (entry.tab === 'abilities') {
      const owner = HEROES.find((h) => h.powerId === entry.id);
      if (owner) onEquipHero(owner.id);
    } else if (entry.tab === 'styles') onEquipCardStyle(entry.id);
    else if (entry.tab === 'animations') onEquipVfx(entry.id);
    else if (entry.tab === 'arenas') onEquipArena(entry.id);
  };

  const totalItems = allEntries.length + CARDS.length;
  const collectedItems =
    allEntries.length +
    Object.values(profile.ownedCardCounts).filter((c) => c > 0).length;
  const completionPct = Math.round((collectedItems / totalItems) * 100);

  return (
    <div className="fixed inset-0 bg-[#120d16] flex flex-col overflow-hidden">
      {/* Subtle Gothic Iron Backdrop */}
      <div
        className="absolute inset-0 opacity-15 bg-cover bg-center pointer-events-none"
        style={{ backgroundImage: `url('/assets/aistudio/image_2780c6a6.png')` }}
      />

      {/* Top Title Crest & 7 Tabs */}
      <div className="relative z-10 bg-gradient-to-b from-[#1e1624] to-[#140f19] border-b-2 border-[#4e3d4f] px-6 pt-3 pb-3">
        <div className="text-center mb-3">
          <h1 className="text-2xl font-display font-extrabold tracking-[0.18em] text-stone-100">
            COVEN ARCHIVES
          </h1>
          <p className="text-[11px] uppercase tracking-[0.28em] text-amber-400/80 font-semibold">
            Dark Expansion Collection
          </p>
        </div>

        {/* 7 Tabs Strip */}
        <div className="max-w-6xl mx-auto grid grid-cols-7 gap-2">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`archive-tab-${tab.id}`}
                onClick={() => {
                  sound.playButton();
                  setActiveTab(tab.id);
                  setPreviewingVfx(false);
                  const first = allEntries.find((e) => e.tab === tab.id);
                  if (first) setSelectedId(first.id);
                }}
                className={`flex flex-col items-center gap-1.5 py-2 px-2 rounded-lg border-2 transition-all ${
                  active
                    ? 'bg-gradient-to-b from-purple-900/80 to-[#1f162b] border-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.35)]'
                    : 'bg-[#1a1320]/80 border-[#3f3144] hover:border-amber-500/60'
                }`}
              >
                <img
                  src={tab.icon}
                  alt={tab.label}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded object-cover border border-stone-600/70"
                />
                <span className="text-[11px] font-display font-bold text-stone-100 whitespace-nowrap truncate max-w-full">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 3-Column Body: Left Expansion Sidebar | Center Grid | Right Archive Preview */}
      <div className="relative z-10 flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 px-5 py-4 overflow-hidden max-w-7xl w-full mx-auto">
        {/* Left Sidebar: Dark Coven Expansion Filters */}
        <aside className="lg:col-span-3 wood-panel rounded-xl p-3 flex flex-col gap-1.5 overflow-y-auto">
          <div className="text-xs font-display font-bold text-amber-300 text-center py-1.5 border-b border-[#4c392d] mb-1">
            DARK COVEN EXPANSION
          </div>
          {SIDEBAR_FILTERS.map((f) => {
            const isActive = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  sound.playButton();
                  setFilter(f.id);
                }}
                className={`w-full px-3 py-2.5 rounded text-left text-xs font-semibold flex items-center justify-between transition-colors ${
                  isActive
                    ? 'bg-[#35261e] border border-amber-400 text-amber-200'
                    : 'bg-[#19131c]/80 border border-[#3a2d36] text-stone-300 hover:border-stone-500'
                }`}
              >
                <span>{f.label}</span>
                {f.id === 'all' && (
                  <span className="text-[11px] text-amber-400 tabular-nums">
                    {collectedItems}/{totalItems}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Center Grid */}
        <section className="lg:col-span-6 wood-panel rounded-xl p-4 flex flex-col overflow-hidden">
          <div className="text-center pb-2 mb-3 border-b border-[#4a3730]">
            <h2 className="text-sm font-display font-bold tracking-widest text-stone-200 uppercase">
              {TABS.find((t) => t.id === activeTab)?.label} Showcase
            </h2>
          </div>

          {activeTab === 'rewards' ? (
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {profile.quests.map((q) => {
                const ready = q.progress >= q.target && !q.claimed;
                return (
                  <div
                    key={q.id}
                    className="p-4 rounded-lg bg-[#1d1522] border border-[#523f4d] flex items-center justify-between gap-4"
                  >
                    <div>
                      <div className="text-sm font-display font-bold text-amber-200">{q.title}</div>
                      <div className="text-xs text-stone-300 mt-0.5">{q.description}</div>
                      <div className="mt-2 w-56 h-2 rounded-full bg-black/60 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-purple-500 to-amber-400"
                          style={{ width: `${Math.min(100, (q.progress / q.target) * 100)}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-stone-400 mt-1 tabular-nums">
                        Progress: {q.progress}/{q.target} · Reward: {q.goldReward} Gold +{' '}
                        {q.shardReward} Shards
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        sound.playVictory();
                        onClaimQuest(q.id);
                      }}
                      className={`px-4 py-2 rounded text-xs font-bold whitespace-nowrap ${
                        q.claimed
                          ? 'bg-stone-800 text-stone-500 cursor-default'
                          : ready
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                            : 'bg-stone-800 text-stone-400 cursor-not-allowed'
                      }`}
                    >
                      {q.claimed ? 'Claimed' : ready ? 'Claim Reward' : 'In Progress'}
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto pr-1">
              <div
                className={`grid gap-4 ${
                  activeTab === 'arenas' ? 'grid-cols-2' : 'grid-cols-3 sm:grid-cols-4'
                }`}
              >
                {tabEntries.map((entry) => {
                  const isSelected = selectedEntry?.id === entry.id;
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => {
                        sound.playCardHover();
                        setSelectedId(entry.id);
                        setPreviewingVfx(false);
                      }}
                      className={`flex flex-col items-center text-center p-2 rounded-lg border transition-all ${
                        isSelected
                          ? 'bg-[#2a1f33] border-sky-400 ring-2 ring-sky-400/50'
                          : 'bg-[#17111b]/70 border-[#3c2d3b] hover:border-amber-500/60'
                      }`}
                    >
                      <div
                        className={`relative w-full overflow-hidden rounded border border-stone-700 bg-[#0f0c14] ${
                          activeTab === 'arenas' ? 'aspect-video' : 'aspect-[3/4]'
                        }`}
                      >
                        <img
                          src={entry.image}
                          alt={entry.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {entry.sheenClass && (
                          <div className={`absolute inset-0 pointer-events-none ${entry.sheenClass}`} />
                        )}
                        {entry.isEquipped && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 text-stone-950 flex items-center justify-center shadow">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-xs font-bold text-stone-100 truncate w-full">
                        {entry.name}
                      </div>
                      <div
                        className={`text-[10px] truncate w-full ${
                          entry.isEquipped ? 'text-emerald-400 font-semibold' : 'text-stone-400'
                        }`}
                      >
                        {entry.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
              {tabEntries.length === 0 && (
                <div className="h-full flex items-center justify-center text-sm text-stone-400">
                  No items match this expansion filter.
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Panel: Archive Preview */}
        <aside className="lg:col-span-3 wood-panel rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="text-center pb-2 mb-3 border-b border-[#4c392d]">
              <h3 className="text-sm font-display font-bold tracking-widest text-amber-200 uppercase">
                Archive Preview
              </h3>
            </div>

            {selectedEntry && (
              <div className="flex flex-col items-center text-center">
                <div className="relative w-44 h-56 flex items-center justify-center my-2">
                  {previewingVfx ? (
                    <VfxPreviewStage colorHex={selectedEntry.colorHex || '#a855f7'} />
                  ) : (
                    <div
                      className={`archive-float relative overflow-hidden rounded-xl border-2 border-amber-400/70 shadow-[0_14px_30px_rgba(0,0,0,0.8)] ${
                        selectedEntry.tab === 'arenas' ? 'w-44 h-28' : 'w-40 h-56'
                      }`}
                    >
                      <img
                        src={selectedEntry.image}
                        alt={selectedEntry.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {selectedEntry.sheenClass && (
                        <div
                          className={`absolute inset-0 pointer-events-none ${selectedEntry.sheenClass}`}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Parchment Lore Plaque */}
                <div className="parchment-page w-full rounded-lg p-3 mt-2 border-2 border-[#6b4f35] text-xs leading-relaxed">
                  <div className="font-display font-extrabold text-sm text-[#24150c]">
                    {selectedEntry.name}
                  </div>
                  <p className="mt-1 text-[#3d2817]">{selectedEntry.lore}</p>
                </div>
              </div>
            )}
          </div>

          {selectedEntry && activeTab !== 'rewards' && (
            <div className="space-y-2.5 pt-3">
              <button
                type="button"
                data-testid="archive-equip-btn"
                onClick={() => handleEquip(selectedEntry)}
                className="w-full py-2.5 rounded-lg bg-gradient-to-b from-indigo-600 to-purple-950 border border-indigo-300/60 font-display text-xs font-bold tracking-wider text-white shadow-lg hover:brightness-115"
              >
                {selectedEntry.isEquipped
                  ? 'EQUIPPED & ACTIVE'
                  : selectedEntry.tab === 'cardbacks'
                    ? 'EQUIP TO ALL DECKS'
                    : 'EQUIP & ACTIVATE'}
              </button>

              {selectedEntry.tab === 'cardbacks' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.playButton();
                    onToggleFavoriteCardBack(selectedEntry.id);
                  }}
                  className="w-full py-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 flex items-center justify-center gap-1.5"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      selectedEntry.isFavorite ? 'fill-amber-400 text-amber-400' : ''
                    }`}
                  />
                  {selectedEntry.isFavorite ? 'Favorited' : 'Customize Favorites'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  sound.playSpell();
                  setPreviewingVfx((v) => !v);
                }}
                className="w-full py-1.5 text-xs font-semibold text-stone-300 hover:text-white flex items-center justify-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                {previewingVfx ? 'Show Item Art' : 'Preview Animation'}
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Completion Progress & Back to Menu Bar */}
      <div className="relative z-10 bg-[#140f19] border-t-2 border-[#453546] px-6 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 flex-1 max-w-md">
          <span className="text-xs font-display font-bold text-stone-200 whitespace-nowrap tabular-nums">
            TOTAL COMPLETION: {completionPct}% ({collectedItems}/{totalItems} Items)
          </span>
          <div className="flex-1 h-2.5 rounded-full bg-black/70 border border-stone-700 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-purple-600 to-sky-400"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sound.playButton();
              onBack();
            }}
            className="flex items-center gap-1.5 px-5 py-2 rounded stone-bevel-btn font-display text-xs font-bold tracking-wider text-stone-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            BACK TO MENU
          </button>

          <div className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-black/55 border border-[#5a4536] text-xs font-bold text-amber-200 tabular-nums">
            <Skull className="w-4 h-4 text-stone-300" />
            {profile.shards.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}

function VfxPreviewStage({ colorHex }: { colorHex: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    const particles = Array.from({ length: 36 }, (_, i) => ({
      angle: (i / 36) * Math.PI * 2,
      radius: 16 + (i % 5) * 10,
      speed: 0.8 + (i % 3) * 0.5,
      size: 2 + (i % 3),
    }));

    const draw = () => {
      t += 0.035;
      ctx.fillStyle = 'rgba(14, 10, 20, 0.25)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;

      // Swirling portal rings
      ctx.strokeStyle = colorHex;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 46 + Math.sin(t * 2) * 5, t, t + Math.PI * 1.45);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx, cy, 32 + Math.cos(t * 2.3) * 4, -t * 1.4, -t * 1.4 + Math.PI * 1.3);
      ctx.stroke();

      for (const p of particles) {
        const a = p.angle + t * p.speed;
        const r = p.radius + Math.sin(t * 2 + p.angle) * 14;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        ctx.fillStyle = colorHex;
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [colorHex]);

  return (
    <canvas
      ref={canvasRef}
      width={176}
      height={224}
      className="rounded-xl border-2 border-purple-400/70 bg-[#0d0914] shadow-2xl"
    />
  );
}

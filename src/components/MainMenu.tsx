import { useEffect } from 'react';
import { Archive, Gem, Sparkles } from 'lucide-react';
import { sound } from '../game/sound';
import { PlayerProfile } from '../types/game';

interface MainMenuProps {
  profile: PlayerProfile;
  onStartBlackstone: () => void;
  onStartMode: (mode: 'standard' | 'arena' | 'boss') => void;
  onOpenCollection: () => void;
  onOpenArchives: () => void;
  onOpenPacks: () => void;
  onOpenStore: () => void;
  onOpenTreasures: () => void;
  onOpenJournal: () => void;
  onToggleBoxTheme: () => void;
}

export function MainMenu({
  profile,
  onStartBlackstone,
  onStartMode,
  onOpenCollection,
  onOpenArchives,
  onOpenPacks,
  onOpenStore,
  onOpenTreasures,
  onOpenJournal,
  onToggleBoxTheme,
}: MainMenuProps) {
  const isVoid = profile.menuTheme === 'void';
  const bgSrc = isVoid
    ? '/assets/aistudio/image_509afb92.png'
    : '/assets/aistudio/image_8532948c.png';

  const unclaimedQuests = profile.quests.filter(
    (q) => !q.claimed && q.progress >= q.target,
  ).length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT') return;
        e.preventDefault();
        sound.playButton();
        onStartBlackstone();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStartBlackstone]);

  const plaqueClip = 'polygon(6% 0%, 94% 0%, 100% 50%, 94% 100%, 6% 100%, 0% 50%)';

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#08070c] flex items-center justify-center select-none">
      {/* Ambient edge fill matching current box theme */}
      <img
        src={bgSrc}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105 pointer-events-none"
      />
      <div className="absolute inset-0 bg-black/45 pointer-events-none" />

      {/* Top-Right Compact Utility Controls (clear of the carved Blackstone Box) */}
      <div className="fixed top-2.5 right-3 z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            sound.playButton();
            onToggleBoxTheme();
          }}
          className="px-3 py-1.5 rounded-md bg-gradient-to-b from-[#2f2636] to-[#1a1420] border border-[#6f5d7a] text-[11px] font-semibold text-stone-200 shadow-lg hover:border-amber-400 transition-colors whitespace-nowrap"
        >
          {isVoid ? 'Void Corruption' : 'Gothic Thorn'}
        </button>

        <button
          type="button"
          data-testid="open-archives-btn"
          onClick={() => {
            sound.playButton();
            onOpenArchives();
          }}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-gradient-to-b from-purple-700 via-purple-900 to-[#1f1230] border border-purple-300/60 text-[11px] font-display font-bold tracking-wider text-purple-100 shadow-[0_0_14px_rgba(168,85,247,0.35)] hover:brightness-115 whitespace-nowrap"
        >
          <Archive className="w-3.5 h-3.5 text-purple-200" />
          COVEN ARCHIVES
        </button>

        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#130f18]/95 border border-[#5b473a] text-[11px] font-bold text-sky-300 tabular-nums shadow-lg">
          <Gem className="w-3.5 h-3.5" />
          {profile.shards.toLocaleString()}
        </div>
      </div>

      {/* Exact 1272:767 Gothic Box Interactive Stage */}
      <div
        className="relative z-10 w-[min(100vw,calc(100vh*1.6584))] h-[min(100vh,calc(100vw*0.6029))] shadow-[0_0_80px_rgba(0,0,0,0.9)] overflow-hidden"
        role="main"
        aria-label="Blackstone Main Menu"
      >
        <img
          src={bgSrc}
          alt="Blackstone Gothic Box"
          referrerPolicy="no-referrer"
          className="w-full h-full object-fill pointer-events-none"
        />

        {/* Sculpted Central Dial Plaques (1:1 over the circular dial buttons) */}
        <button
          type="button"
          data-start="true"
          data-testid="menu-play-btn"
          onClick={() => {
            sound.playButton();
            onStartBlackstone();
          }}
          style={{
            left: isVoid ? '38.3%' : '39.0%',
            top: isVoid ? '26.9%' : '26.7%',
            width: isVoid ? '20.6%' : '19.1%',
            height: isVoid ? '6.2%' : '5.5%',
            clipPath: plaqueClip,
          }}
          className={`group absolute flex items-center justify-center font-display font-extrabold text-[clamp(13px,1.45vw,21px)] tracking-[0.06em] transition-all duration-150 cursor-pointer hover:scale-[1.04] hover:brightness-125 active:scale-[0.98] shadow-xl ${
            isVoid
              ? 'bg-gradient-to-b from-[#665b76] via-[#453a54] to-[#282034] text-amber-100 border-y border-purple-200/70'
              : 'bg-gradient-to-b from-[#45507d] via-[#2b3252] to-[#181c30] text-[#f5ecd9] border-y border-sky-300/60'
          }`}
        >
          <span className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">Blackstone</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playButton();
            onStartMode('boss');
          }}
          style={{
            left: isVoid ? '38.1%' : '38.6%',
            top: isVoid ? '34.5%' : '34.3%',
            width: isVoid ? '21.0%' : '19.9%',
            height: isVoid ? '6.2%' : '5.5%',
            clipPath: plaqueClip,
          }}
          className={`group absolute flex items-center justify-center font-display font-extrabold text-[clamp(12px,1.35vw,19px)] tracking-[0.05em] transition-all duration-150 cursor-pointer hover:scale-[1.04] hover:brightness-125 active:scale-[0.98] shadow-xl ${
            isVoid
              ? 'bg-gradient-to-b from-[#655a74] via-[#443952] to-[#271f32] text-rose-100 border-y border-purple-200/60'
              : 'bg-gradient-to-b from-[#782c36] via-[#501921] to-[#2d0c11] text-[#f5e7dc] border-y border-rose-400/55'
          }`}
        >
          <span className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">Lich Citadel</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playButton();
            onStartMode('arena');
          }}
          style={{
            left: isVoid ? '38.1%' : '38.6%',
            top: isVoid ? '42.1%' : '41.9%',
            width: isVoid ? '21.0%' : '19.9%',
            height: isVoid ? '6.2%' : '5.5%',
            clipPath: plaqueClip,
          }}
          className={`group absolute flex items-center justify-center font-display font-extrabold text-[clamp(12px,1.35vw,19px)] tracking-[0.06em] transition-all duration-150 cursor-pointer hover:scale-[1.04] hover:brightness-125 active:scale-[0.98] shadow-xl ${
            isVoid
              ? 'bg-gradient-to-b from-[#655a74] via-[#443952] to-[#271f32] text-amber-100 border-y border-purple-200/60'
              : 'bg-gradient-to-b from-[#5d5c35] via-[#3f3e21] to-[#242312] text-[#f5eed8] border-y border-amber-300/50'
          }`}
        >
          <span className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">Arena</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playButton();
            onOpenArchives();
          }}
          style={{
            left: isVoid ? '38.5%' : '39.1%',
            top: isVoid ? '49.7%' : '49.5%',
            width: isVoid ? '20.1%' : '18.9%',
            height: isVoid ? '6.2%' : '5.5%',
            clipPath: plaqueClip,
          }}
          className={`group absolute flex items-center justify-center gap-1 font-display font-extrabold text-[clamp(11px,1.2vw,17px)] tracking-[0.05em] transition-all duration-150 cursor-pointer hover:scale-[1.04] hover:brightness-125 active:scale-[0.98] shadow-xl ${
            isVoid
              ? 'bg-gradient-to-b from-[#655a74] via-[#443952] to-[#271f32] text-purple-100 border-y border-purple-200/60'
              : 'bg-gradient-to-b from-[#694a38] via-[#493124] to-[#291a12] text-[#f5e9dc] border-y border-amber-400/45'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-300 hidden sm:inline" />
          <span className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]">Coven Modes</span>
        </button>

        {/* 5 Sculpted Bottom Dock Interactive Emblems (aligned directly over the box icons) */}
        <button
          type="button"
          aria-label="Store"
          onClick={() => {
            sound.playButton();
            onOpenStore();
          }}
          style={{ left: '25.8%', top: '80.5%', width: '7.6%', height: '15.2%' }}
          className="absolute rounded-xl transition-all cursor-pointer hover:bg-amber-400/12 hover:ring-2 hover:ring-amber-300/70 hover:scale-105"
        />

        <button
          type="button"
          aria-label="Cursed Treasures"
          onClick={() => {
            sound.playButton();
            onOpenTreasures();
          }}
          style={{ left: '35.2%', top: '80.5%', width: '8.4%', height: '15.2%' }}
          className="absolute rounded-xl transition-all cursor-pointer hover:bg-rose-400/12 hover:ring-2 hover:ring-rose-300/70 hover:scale-105"
        />

        <button
          type="button"
          aria-label="Journal"
          onClick={() => {
            sound.playButton();
            onOpenJournal();
          }}
          style={{ left: '44.6%', top: '80.5%', width: '8.8%', height: '15.2%' }}
          className="absolute rounded-xl transition-all cursor-pointer hover:bg-amber-400/12 hover:ring-2 hover:ring-amber-300/70 hover:scale-105"
        >
          {unclaimedQuests > 0 && (
            <span className="absolute -top-1 right-1 w-5 h-5 rounded-full bg-emerald-500 border border-emerald-200 text-stone-950 text-[10px] font-extrabold flex items-center justify-center shadow-lg tabular-nums">
              {unclaimedQuests}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="menu-packs-btn"
          aria-label={`Open Packs (${profile.packsAvailable})`}
          onClick={() => {
            sound.playButton();
            onOpenPacks();
          }}
          style={{ left: '54.4%', top: '80.5%', width: '7.8%', height: '15.2%' }}
          className="absolute rounded-xl transition-all cursor-pointer hover:bg-purple-400/15 hover:ring-2 hover:ring-purple-300/75 hover:scale-105"
        >
          {profile.packsAvailable > 0 && (
            <span className="absolute -top-1 right-1 w-6 h-6 rounded-full bg-gradient-to-b from-sky-400 to-blue-700 border border-sky-200 text-white text-[11px] font-extrabold flex items-center justify-center shadow-[0_0_12px_rgba(56,189,248,0.8)] tabular-nums">
              {profile.packsAvailable}
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="menu-collection-btn"
          aria-label="Collection"
          onClick={() => {
            sound.playButton();
            onOpenCollection();
          }}
          style={{ left: '63.2%', top: '80.5%', width: '8.4%', height: '15.2%' }}
          className="absolute rounded-xl transition-all cursor-pointer hover:bg-amber-400/12 hover:ring-2 hover:ring-amber-300/70 hover:scale-105"
        />

        {/* Bottom-Right Live Gold Counter beside the carved coin icon */}
        <div
          style={{ right: '3.2%', bottom: '0.2%', width: '6.5%', height: '3.2%' }}
          className="absolute flex items-center justify-end rounded-sm bg-[#161217]/95 border border-[#5f4d3d] px-1.5 text-[clamp(10px,0.9vw,13px)] font-extrabold text-amber-200 tabular-nums shadow-inner"
        >
          {profile.gold.toLocaleString()}
        </div>
      </div>
    </div>
  );
}

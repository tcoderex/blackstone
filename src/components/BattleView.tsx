import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Shield, Skull, Swords, Volume2, VolumeX, Pause, Eye, Sparkles } from 'lucide-react';
import {
  ANIMATIONS_VFX,
  ARENAS,
  CARD_BACKS,
  CARD_BY_ID,
  CARD_STYLES,
  HERO_BY_ID,
  POWER_BY_ID,
} from '../data/catalog';
import {
  attackTarget,
  canPlayCard,
  endTurn,
  getEffectiveAttack,
  getValidAttackTargets,
  getValidCardTargets,
  playCard,
  runEnemyTurn,
  TargetChoice,
  useHeroPower,
} from '../game/engine';
import { sound } from '../game/sound';
import { MatchState, MinionInstance, PlayerProfile } from '../types/game';
import { Arena3D } from './Arena3D';

interface BattleViewProps {
  match: MatchState;
  profile: PlayerProfile;
  onUpdateMatch: (next: MatchState) => void;
  onFinishMatch: (winner: 'player' | 'enemy', match: MatchState) => void;
  onRestartMatch: () => void;
  onExitToMenu: () => void;
}

type PendingAction =
  | { kind: 'card'; handUid: string; cardId: string; validTargets: TargetChoice[]; origin: { x: number; y: number } }
  | { kind: 'attack-minion'; minionUid: string; validTargets: TargetChoice[]; origin: { x: number; y: number } }
  | { kind: 'attack-hero'; validTargets: TargetChoice[]; origin: { x: number; y: number } }
  | { kind: 'power'; validTargets: TargetChoice[]; origin: { x: number; y: number } };

interface CombatFloater {
  id: string;
  side: 'player' | 'enemy';
  text: string;
  tone: 'damage' | 'heal' | 'armor';
}

export function BattleView({
  match,
  profile,
  onUpdateMatch,
  onFinishMatch,
  onRestartMatch,
  onExitToMenu,
}: BattleViewProps) {
  const [hoveredCardUid, setHoveredCardUid] = useState<string | null>(null);
  const [hoveredMinion, setHoveredMinion] = useState<MinionInstance | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(sound.muted);
  const [showDeckTooltip, setShowDeckTooltip] = useState<'player' | 'enemy' | null>(null);
  const [hoveredHistoryId, setHoveredHistoryId] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 720, y: 450 });
  const [dragCardUid, setDragCardUid] = useState<string | null>(null);
  const [damageFlash, setDamageFlash] = useState<'player' | 'enemy' | null>(null);
  const [floaters, setFloaters] = useState<CombatFloater[]>([]);
  const [turnBanner, setTurnBanner] = useState<'player' | 'enemy' | null>(null);

  const prevStatsRef = useRef({
    playerHp: match.player.hp,
    playerArmor: match.player.armor,
    enemyHp: match.enemy.hp,
    enemyArmor: match.enemy.armor,
  });
  const prevTurnRef = useRef(match.turn);
  const reportedWinRef = useRef(false);

  const arena = useMemo(
    () => ARENAS.find((a) => a.id === profile.equippedArenaId) ?? ARENAS[0],
    [profile.equippedArenaId],
  );
  const cardBack = useMemo(
    () => CARD_BACKS.find((b) => b.id === profile.equippedCardBackId) ?? CARD_BACKS[0],
    [profile.equippedCardBackId],
  );
  const cardStyle = useMemo(
    () => CARD_STYLES.find((s) => s.id === profile.equippedCardStyleId) ?? CARD_STYLES[0],
    [profile.equippedCardStyleId],
  );
  const equippedVfx = useMemo(
    () => ANIMATIONS_VFX.find((v) => v.id === profile.equippedVfxId) ?? ANIMATIONS_VFX[0],
    [profile.equippedVfxId],
  );

  const playerHero = HERO_BY_ID[match.player.heroId] ?? HERO_BY_ID.vampire_countess;
  const enemyHero = HERO_BY_ID[match.enemy.heroId] ?? HERO_BY_ID.lich_lord;
  const playerPower = POWER_BY_ID[playerHero.powerId] ?? POWER_BY_ID.blood_chalice;
  const enemyPower = POWER_BY_ID[enemyHero.powerId] ?? POWER_BY_ID.lich_grasp;

  // Sync document.body.dataset.state
  useEffect(() => {
    if (match.winner) {
      document.body.dataset.state = 'gameover';
      if (!reportedWinRef.current) {
        reportedWinRef.current = true;
        if (match.winner === 'player') sound.playVictory();
        else sound.playDefeat();
        onFinishMatch(match.winner, match);
      }
    } else if (paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
      reportedWinRef.current = false;
    }
  }, [match, paused, onFinishMatch]);

  // Floating combat numbers & hero flash on HP / Armor changes
  useEffect(() => {
    const prev = prevStatsRef.current;
    const spawned: CombatFloater[] = [];
    const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

    if (match.player.hp < prev.playerHp) {
      setDamageFlash('player');
      spawned.push({ id: `p_dmg_${stamp}`, side: 'player', text: `-${prev.playerHp - match.player.hp}`, tone: 'damage' });
    } else if (match.player.hp > prev.playerHp) {
      spawned.push({ id: `p_heal_${stamp}`, side: 'player', text: `+${match.player.hp - prev.playerHp}`, tone: 'heal' });
    }
    if (match.player.armor > prev.playerArmor) {
      spawned.push({ id: `p_arm_${stamp}`, side: 'player', text: `+${match.player.armor - prev.playerArmor} Armor`, tone: 'armor' });
    }

    if (match.enemy.hp < prev.enemyHp) {
      setDamageFlash('enemy');
      spawned.push({ id: `e_dmg_${stamp}`, side: 'enemy', text: `-${prev.enemyHp - match.enemy.hp}`, tone: 'damage' });
    } else if (match.enemy.hp > prev.enemyHp) {
      spawned.push({ id: `e_heal_${stamp}`, side: 'enemy', text: `+${match.enemy.hp - prev.enemyHp}`, tone: 'heal' });
    }
    if (match.enemy.armor > prev.enemyArmor) {
      spawned.push({ id: `e_arm_${stamp}`, side: 'enemy', text: `+${match.enemy.armor - prev.enemyArmor} Armor`, tone: 'armor' });
    }

    prevStatsRef.current = {
      playerHp: match.player.hp,
      playerArmor: match.player.armor,
      enemyHp: match.enemy.hp,
      enemyArmor: match.enemy.armor,
    };

    if (spawned.length > 0) {
      setFloaters((f) => [...f, ...spawned]);
      const t = window.setTimeout(() => {
        setDamageFlash(null);
        setFloaters((f) => f.filter((item) => !spawned.some((s) => s.id === item.id)));
      }, 920);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [match.player.hp, match.player.armor, match.enemy.hp, match.enemy.armor]);

  // Calligraphic Turn Transition Banner
  useEffect(() => {
    if (prevTurnRef.current !== match.turn && !match.winner) {
      prevTurnRef.current = match.turn;
      setTurnBanner(match.turn);
      const t = window.setTimeout(() => setTurnBanner(null), 950);
      return () => clearTimeout(t);
    }
    prevTurnRef.current = match.turn;
    return undefined;
  }, [match.turn, match.winner]);

  // Enemy AI turn runner
  useEffect(() => {
    if (match.turn === 'enemy' && !match.winner && !paused) {
      const timer = window.setTimeout(() => {
        sound.playSummon();
        const afterAi = runEnemyTurn(match);
        onUpdateMatch(afterAi);
      }, 720);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [match, paused, onUpdateMatch]);

  // Keyboard shortcuts (Escape / P / M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pending) {
          setPending(null);
        } else if (!match.winner) {
          setPaused((prev) => !prev);
        }
      } else if ((e.key === 'p' || e.key === 'P') && !match.winner) {
        setPaused((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        sound.muted = !sound.muted;
        setMuted(sound.muted);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending, match.winner]);

  const consumeAnims = useCallback(() => {
    if (match.pendingAnimations.length > 0) {
      onUpdateMatch({ ...match, pendingAnimations: [] });
    }
  }, [match, onUpdateMatch]);

  const isTargetHighlighted = (type: 'hero' | 'minion', side: 'player' | 'enemy', uid?: string) => {
    if (!pending) return false;
    return pending.validTargets.some(
      (t) => t.type === type && t.side === side && (type === 'hero' || t.uid === uid),
    );
  };

  const executeTargetedChoice = (choice: TargetChoice) => {
    if (!pending) return;
    if (pending.kind === 'card') {
      const def = CARD_BY_ID[pending.cardId];
      if (def?.type === 'spell') sound.playSpell();
      else sound.playSummon();
      onUpdateMatch(playCard(match, 'player', pending.handUid, choice));
    } else if (pending.kind === 'attack-minion') {
      sound.playAttack();
      onUpdateMatch(attackTarget(match, 'player', 'minion', pending.minionUid, choice));
    } else if (pending.kind === 'attack-hero') {
      sound.playAttack();
      onUpdateMatch(attackTarget(match, 'player', 'hero', undefined, choice));
    } else if (pending.kind === 'power') {
      sound.playHeroPower();
      onUpdateMatch(useHeroPower(match, 'player', choice));
    }
    setPending(null);
  };

  const getElementOrigin = (el: HTMLElement | null, fallbackX = 720, fallbackY = 450) => {
    if (!el) return { x: fallbackX, y: fallbackY };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const handleCardClick = (
    handUid: string,
    cardId: string,
    ev?: React.MouseEvent<HTMLElement>,
  ) => {
    if (paused || match.winner || match.turn !== 'player') return;
    if (!canPlayCard(match, 'player', handUid)) return;

    const card = CARD_BY_ID[cardId];
    if (!card) return;
    const targets = getValidCardTargets(match, 'player', card);
    if (card.needsTarget && targets.length > 0) {
      const origin = getElementOrigin(ev?.currentTarget ?? null, 720, 780);
      setPending({ kind: 'card', handUid, cardId, validTargets: targets, origin });
      sound.playButton();
      return;
    }

    if (card.type === 'weapon') sound.playWeapon();
    else if (card.type === 'spell') sound.playSpell();
    else sound.playSummon();

    setPending(null);
    onUpdateMatch(playCard(match, 'player', handUid));
  };

  const handleHeroPowerClick = (ev: React.MouseEvent<HTMLButtonElement>) => {
    if (paused || match.winner || match.turn !== 'player') return;
    if (match.player.heroPowerUsed || match.player.mana < playerPower.cost) return;

    if (playerPower.needsTarget) {
      const targets: TargetChoice[] = [{ type: 'hero', side: 'enemy' }];
      for (const m of match.enemy.board) {
        if (!m.keywords.includes('stealth')) {
          targets.push({ type: 'minion', side: 'enemy', uid: m.uid });
        }
      }
      setPending({
        kind: 'power',
        validTargets: targets,
        origin: getElementOrigin(ev.currentTarget, 840, 650),
      });
      sound.playButton();
      return;
    }

    sound.playHeroPower();
    setPending(null);
    onUpdateMatch(useHeroPower(match, 'player'));
  };

  const handlePlayerHeroClick = (ev: React.MouseEvent<HTMLButtonElement>) => {
    if (paused || match.winner || match.turn !== 'player') return;
    if (pending && isTargetHighlighted('hero', 'player')) {
      executeTargetedChoice({ type: 'hero', side: 'player' });
      return;
    }
    const targets = getValidAttackTargets(match, 'player', 'hero');
    if (targets.length > 0) {
      setPending({
        kind: 'attack-hero',
        validTargets: targets,
        origin: getElementOrigin(ev.currentTarget, 720, 640),
      });
      sound.playButton();
    }
  };

  const handleMinionClick = (
    side: 'player' | 'enemy',
    m: MinionInstance,
    ev: React.MouseEvent<HTMLButtonElement>,
  ) => {
    if (paused || match.winner || match.turn !== 'player') return;

    if (pending && isTargetHighlighted('minion', side, m.uid)) {
      executeTargetedChoice({ type: 'minion', side, uid: m.uid });
      return;
    }

    if (side === 'player') {
      const targets = getValidAttackTargets(match, 'player', 'minion', m.uid);
      if (targets.length > 0) {
        setPending({
          kind: 'attack-minion',
          minionUid: m.uid,
          validTargets: targets,
          origin: getElementOrigin(ev.currentTarget, 720, 500),
        });
        sound.playButton();
      } else {
        setPending(null);
      }
    }
  };

  const handleEnemyHeroClick = () => {
    if (paused || match.winner || match.turn !== 'player') return;
    if (pending && isTargetHighlighted('hero', 'enemy')) {
      executeTargetedChoice({ type: 'hero', side: 'enemy' });
    }
  };

  const handleEndTurn = () => {
    if (paused || match.winner || match.turn !== 'player') return;
    sound.playTurnEnd();
    setPending(null);
    onUpdateMatch(endTurn(match));
  };

  const hasAnyPlayerAction = useMemo(() => {
    if (match.turn !== 'player' || match.winner) return false;
    if (match.player.hand.some((h) => canPlayCard(match, 'player', h.uid))) return true;
    if (
      match.player.board.some(
        (m) => getValidAttackTargets(match, 'player', 'minion', m.uid).length > 0,
      )
    )
      return true;
    if (getValidAttackTargets(match, 'player', 'hero').length > 0) return true;
    if (!match.player.heroPowerUsed && match.player.mana >= playerPower.cost) return true;
    return false;
  }, [match, playerPower.cost]);

  const hoveredHandCard = hoveredCardUid
    ? match.player.hand.find((h) => h.uid === hoveredCardUid)
    : null;
  const hoveredCardDef = hoveredHandCard ? CARD_BY_ID[hoveredHandCard.cardId] : null;

  return (
    <div
      className="fixed inset-0 overflow-hidden select-none"
      onMouseMove={(e) => setCursorPos({ x: e.clientX, y: e.clientY })}
      onContextMenu={(e) => {
        e.preventDefault();
        setPending(null);
      }}
    >
      {/* 3D WebGL Battle Arena Layer */}
      <Arena3D
        boardImage={arena.boardImage}
        cardBackImage={cardBack.image}
        vfxColorHex={equippedVfx.colorHex}
        playerDeckCount={match.player.deck.length}
        enemyDeckCount={match.enemy.deck.length}
        playerMana={match.player.mana}
        playerMaxMana={match.player.maxMana}
        animationEvents={match.pendingAnimations}
        onAnimationsConsumed={consumeAnims}
      />

      {/* Interactive Pointer Layer (zero backdrop-blur over WebGL) */}
      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between">
        {/* Top Bar: Opponent Name / Rank (cleared for top-left VersionBadge) & Utility Buttons */}
        <div className="flex items-start justify-between pl-24 pr-4 pt-2.5">
          {/* Enemy Nameplate */}
          <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1.5 rounded bg-[#141019]/90 border border-[#5a4536] shadow-lg">
            <div className="w-7 h-7 rounded bg-[#2b2019] border border-amber-600/60 flex items-center justify-center text-xs font-bold text-amber-300 tabular-nums">
              {match.mode === 'boss' ? 'BOSS' : `#${profile.rank - 12}`}
            </div>
            <div>
              <div className="text-xs font-bold text-stone-100 leading-tight">{match.enemy.name}</div>
              <div className="text-[10px] text-amber-400/80 uppercase tracking-wider">
                {enemyHero.className} · {match.enemy.mana}/{match.enemy.maxMana} Mana
              </div>
            </div>
          </div>

          {/* Enemy Fanned Card Backs */}
          <div className="flex items-center -space-x-4 pt-0.5" aria-label={`Enemy hand: ${match.enemy.hand.length} cards`}>
            {match.enemy.hand.map((hc, i) => {
              const mid = (match.enemy.hand.length - 1) / 2;
              const rot = (i - mid) * 4;
              return (
                <div
                  key={hc.uid}
                  style={{ transform: `rotate(${rot}deg)` }}
                  className="w-12 h-16 rounded border border-stone-700 overflow-hidden shadow-md bg-[#16121d]"
                >
                  <img
                    src="/assets/extracted/cardbacks/void_nightmare.png"
                    alt="Enemy card"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              );
            })}
          </div>

          {/* Top-Right Compact Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-2">
            <div className="px-2.5 py-1 rounded bg-[#141019]/90 border border-[#4a392d] text-xs font-semibold text-amber-300 tabular-nums">
              Turn {match.turnNumber} · {match.turn === 'player' ? 'Your Turn' : 'Enemy Turn'}
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              onClick={(e) => {
                e.currentTarget.blur();
                sound.muted = !sound.muted;
                setMuted(sound.muted);
              }}
              className="w-9 h-9 rounded stone-bevel-btn flex items-center justify-center text-stone-200 hover:text-amber-300"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause match"
              onClick={(e) => {
                e.currentTarget.blur();
                setPaused(true);
              }}
              className="w-9 h-9 rounded stone-bevel-btn flex items-center justify-center text-stone-200 hover:text-amber-300"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Left Side Match History Ribbon */}
        <div className="pointer-events-auto fixed left-3 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 bg-[#120e16]/85 border border-[#4e3b2e] rounded-lg p-1.5 shadow-xl">
          {match.history.slice(0, 6).map((h) => (
            <div
              key={h.id}
              onMouseEnter={() => setHoveredHistoryId(h.id)}
              onMouseLeave={() => setHoveredHistoryId(null)}
              className={`relative w-9 h-9 rounded border overflow-hidden cursor-default ${
                h.actor === 'player' ? 'border-sky-400/70' : 'border-rose-500/70'
              }`}
            >
              <img
                src={h.iconImage}
                alt={h.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {hoveredHistoryId === h.id && (
                <div className="absolute left-11 top-0 z-40 w-52 p-2 rounded bg-[#141018] border border-amber-500/60 shadow-2xl text-left">
                  <div className="text-xs font-bold text-amber-300">{h.title}</div>
                  <div className="text-[11px] text-stone-300 mt-0.5">{h.detail}</div>
                </div>
              )}
            </div>
          ))}
          {match.history.length === 0 && (
            <div className="w-9 h-9 flex items-center justify-center text-[10px] text-stone-500 font-semibold">
              LOG
            </div>
          )}
        </div>

        {/* Center Battlefield: Enemy Hero + Boards + Player Hero + Right Controls */}
        <div className="relative flex-1 flex flex-col items-center justify-center px-16 -mt-3">
          {/* Enemy Hero Row */}
          <div className="pointer-events-auto flex items-center justify-center gap-6 mb-2">
            {/* Enemy Weapon Slot */}
            <div className="w-14 h-14 flex items-center justify-center">
              {match.enemy.weapon && (
                <div className="relative w-14 h-14 rounded-full border-2 border-stone-400 bg-[#1c1824] overflow-hidden shadow-lg">
                  <img
                    src={match.enemy.weapon.artImage}
                    alt={match.enemy.weapon.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute bottom-0 left-0 px-1.5 rounded-tr bg-amber-600 text-[11px] font-bold text-white tabular-nums">
                    {match.enemy.weapon.attack}
                  </span>
                  <span className="absolute bottom-0 right-0 px-1.5 rounded-tl bg-stone-700 text-[11px] font-bold text-white tabular-nums">
                    {match.enemy.weapon.durability}
                  </span>
                </div>
              )}
            </div>

            {/* Enemy Hero Portrait Arch */}
            <button
              type="button"
              onClick={handleEnemyHeroClick}
              aria-label={`Enemy Hero ${match.enemy.name}, ${match.enemy.hp} Health`}
              className={`relative w-24 h-28 rounded-t-[44px] rounded-b-lg border-2 overflow-visible transition-transform ${
                isTargetHighlighted('hero', 'enemy')
                  ? 'border-rose-400 ring-4 ring-rose-500/70 scale-105 cursor-crosshair'
                  : 'border-[#9e8160]'
              } ${damageFlash === 'enemy' ? 'ring-4 ring-red-500 brightness-125' : ''}`}
            >
              <img
                src={enemyHero.portraitImage}
                alt={match.enemy.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-t-[42px] rounded-b-md"
              />
              {match.enemy.armor > 0 && (
                <div className="absolute -right-2 bottom-7 px-1.5 py-0.5 rounded bg-slate-600 border border-slate-300 text-xs font-bold text-white flex items-center gap-0.5 shadow tabular-nums">
                  <Shield className="w-3 h-3" />
                  {match.enemy.armor}
                </div>
              )}
              <div
                data-testid="enemy-hero-hp"
                className="absolute -right-2 -bottom-2 w-8 h-9 rounded-full bg-gradient-to-b from-red-500 to-red-800 border-2 border-amber-300 flex items-center justify-center text-sm font-extrabold text-white shadow-lg tabular-nums"
              >
                {match.enemy.hp}
              </div>
              {floaters
                .filter((f) => f.side === 'enemy')
                .map((f) => (
                  <span
                    key={f.id}
                    className={`pointer-events-none absolute left-1/2 top-4 z-40 px-2.5 py-0.5 rounded-full text-sm font-display font-extrabold shadow-xl animate-float-combat whitespace-nowrap ${
                      f.tone === 'damage'
                        ? 'bg-red-700 text-white border border-amber-300'
                        : f.tone === 'heal'
                          ? 'bg-emerald-600 text-white border border-emerald-200'
                          : 'bg-slate-600 text-sky-100 border border-slate-200'
                    }`}
                  >
                    {f.text}
                  </span>
                ))}
            </button>

            {/* Enemy Hero Power */}
            <div className="relative w-16 h-16 rounded-full border-2 border-[#6a5646] bg-[#1a1520] shadow-lg overflow-visible">
              <img
                src={enemyPower.iconImage}
                alt={enemyPower.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover rounded-full ${
                  match.enemy.heroPowerUsed ? 'grayscale opacity-55' : ''
                }`}
              />
              <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded bg-sky-600 border border-sky-200 flex items-center justify-center text-[11px] font-bold text-white tabular-nums">
                {enemyPower.cost}
              </div>
            </div>
          </div>

          {/* Enemy Minion Board Row */}
          <div
            data-testid="enemy-board"
            className="pointer-events-auto flex items-center justify-center gap-3 min-h-[104px] py-1"
          >
            {match.enemy.board.map((m) => (
              <MinionToken
                key={m.uid}
                minion={m}
                effectiveAtk={getEffectiveAttack(m, match.enemy.board)}
                isFriendly={false}
                isReady={false}
                isTarget={isTargetHighlighted('minion', 'enemy', m.uid)}
                onHover={(enter) => setHoveredMinion(enter ? m : null)}
                onClick={(e) => handleMinionClick('enemy', m, e)}
              />
            ))}
          </div>

          {/* Center Battlefield Drop Zone (for dragging cards onto board) */}
          <div
            className={`w-[540px] h-4 my-1 rounded-full transition-colors ${
              dragCardUid ? 'pointer-events-auto bg-emerald-400/20 border border-emerald-400/60' : ''
            }`}
            onDragOver={(e) => {
              if (dragCardUid) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragCardUid) {
                const hc = match.player.hand.find((h) => h.uid === dragCardUid);
                if (hc) handleCardClick(hc.uid, hc.cardId);
                setDragCardUid(null);
              }
            }}
          />

          {/* Player Minion Board Row */}
          <div
            data-testid="player-board"
            className="pointer-events-auto flex items-center justify-center gap-3 min-h-[104px] py-1"
          >
            {match.player.board.map((m) => {
              const ready =
                match.turn === 'player' &&
                !match.winner &&
                getValidAttackTargets(match, 'player', 'minion', m.uid).length > 0;
              return (
                <MinionToken
                  key={m.uid}
                  minion={m}
                  effectiveAtk={getEffectiveAttack(m, match.player.board)}
                  isFriendly={true}
                  isReady={ready}
                  isSelected={pending?.kind === 'attack-minion' && pending.minionUid === m.uid}
                  isTarget={isTargetHighlighted('minion', 'player', m.uid)}
                  onHover={(enter) => setHoveredMinion(enter ? m : null)}
                  onClick={(e) => handleMinionClick('player', m, e)}
                />
              );
            })}
          </div>

          {/* Player Hero Row */}
          <div className="pointer-events-auto flex items-center justify-center gap-6 mt-3">
            {/* Player Weapon Socket */}
            <div className="w-16 h-16 flex items-center justify-center">
              {match.player.weapon && (
                <button
                  type="button"
                  onClick={handlePlayerHeroClick}
                  title={`${match.player.weapon.name} (${match.player.weapon.attack}/${match.player.weapon.durability})`}
                  className={`relative w-15 h-15 rounded-full border-2 bg-[#1a1520] overflow-visible shadow-lg transition-transform ${
                    !match.player.heroAttackedThisTurn && match.turn === 'player'
                      ? 'border-emerald-400 ring-2 ring-emerald-400/60 hover:scale-105'
                      : 'border-stone-500 opacity-80'
                  }`}
                >
                  <img
                    src={match.player.weapon.artImage}
                    alt={match.player.weapon.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-full"
                  />
                  <span className="absolute -bottom-1 -left-1 w-6 h-6 rounded-full bg-amber-600 border border-amber-200 flex items-center justify-center text-xs font-extrabold text-white tabular-nums">
                    {match.player.weapon.attack}
                  </span>
                  <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-stone-700 border border-stone-300 flex items-center justify-center text-xs font-extrabold text-white tabular-nums">
                    {match.player.weapon.durability}
                  </span>
                </button>
              )}
            </div>

            {/* Player Hero Arch */}
            <button
              type="button"
              onClick={handlePlayerHeroClick}
              aria-label={`Your Hero ${playerHero.name}, ${match.player.hp} Health`}
              className={`relative w-24 h-28 rounded-t-[44px] rounded-b-lg border-2 overflow-visible transition-transform ${
                isTargetHighlighted('hero', 'player')
                  ? 'border-emerald-400 ring-4 ring-emerald-400/70'
                  : getValidAttackTargets(match, 'player', 'hero').length > 0
                    ? 'border-emerald-400 ring-2 ring-emerald-400/70 hover:scale-105'
                    : 'border-[#8a7058]'
              } ${damageFlash === 'player' ? 'ring-4 ring-red-500 brightness-125' : ''}`}
            >
              <img
                src={playerHero.portraitImage}
                alt={playerHero.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-t-[42px] rounded-b-md"
              />
              {match.player.armor > 0 && (
                <div className="absolute -right-2 bottom-7 px-1.5 py-0.5 rounded bg-slate-600 border border-slate-300 text-xs font-bold text-white flex items-center gap-0.5 shadow tabular-nums">
                  <Shield className="w-3 h-3" />
                  {match.player.armor}
                </div>
              )}
              <div
                data-testid="player-hero-hp"
                className="absolute -right-2 -bottom-2 w-8 h-9 rounded-full bg-gradient-to-b from-red-500 to-red-800 border-2 border-amber-300 flex items-center justify-center text-sm font-extrabold text-white shadow-lg tabular-nums"
              >
                {match.player.hp}
              </div>
              {floaters
                .filter((f) => f.side === 'player')
                .map((f) => (
                  <span
                    key={f.id}
                    className={`pointer-events-none absolute left-1/2 top-4 z-40 px-2.5 py-0.5 rounded-full text-sm font-display font-extrabold shadow-xl animate-float-combat whitespace-nowrap ${
                      f.tone === 'damage'
                        ? 'bg-red-700 text-white border border-amber-300'
                        : f.tone === 'heal'
                          ? 'bg-emerald-600 text-white border border-emerald-200'
                          : 'bg-slate-600 text-sky-100 border border-slate-200'
                    }`}
                  >
                    {f.text}
                  </span>
                ))}
            </button>

            {/* Interactive Player Hero Power */}
            <button
              type="button"
              data-testid="hero-power-btn"
              onClick={handleHeroPowerClick}
              disabled={
                match.turn !== 'player' ||
                match.player.heroPowerUsed ||
                match.player.mana < playerPower.cost
              }
              title={`${playerPower.name}: ${playerPower.description}`}
              className={`relative w-16 h-16 rounded-full border-2 bg-[#1a1520] shadow-lg transition-transform ${
                match.turn === 'player' &&
                !match.player.heroPowerUsed &&
                match.player.mana >= playerPower.cost
                  ? 'border-emerald-400 ring-2 ring-emerald-400/75 hover:scale-105 cursor-pointer'
                  : 'border-[#5a4638] opacity-65 cursor-not-allowed'
              }`}
            >
              <img
                src={playerPower.iconImage}
                alt={playerPower.name}
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover rounded-full ${
                  match.player.heroPowerUsed ? 'grayscale opacity-50' : ''
                }`}
              />
              <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded bg-sky-600 border border-sky-200 flex items-center justify-center text-[11px] font-bold text-white tabular-nums">
                {playerPower.cost}
              </div>
            </button>
          </div>

          {/* Right-Edge END TURN Medallion & Diegetic Deck Stack Counters */}
          <div className="pointer-events-auto fixed right-5 top-[47%] -translate-y-1/2 flex items-center gap-3">
            {/* END TURN Tactile Brass/Emerald Medallion */}
            <button
              type="button"
              data-testid="end-turn-btn"
              onClick={handleEndTurn}
              disabled={match.turn !== 'player' || Boolean(match.winner)}
              className={`mr-14 px-5 py-2.5 rounded-full font-display font-bold text-sm tracking-wide shadow-[0_8px_20px_rgba(0,0,0,0.65)] border-2 transition-all ${
                match.turn !== 'player'
                  ? 'bg-stone-800 border-stone-600 text-stone-400 cursor-not-allowed'
                  : hasAnyPlayerAction
                    ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700 border-amber-100 text-stone-950 hover:brightness-110'
                    : 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-700 border-emerald-100 text-emerald-950 ring-4 ring-emerald-400/50 hover:brightness-110'
              }`}
            >
              {match.turn === 'player' ? 'END TURN' : 'ENEMY TURN'}
            </button>

            <div className="flex flex-col items-end gap-24">
              {/* Enemy Deck Badge */}
              <div
                onMouseEnter={() => setShowDeckTooltip('enemy')}
                onMouseLeave={() => setShowDeckTooltip(null)}
                className="relative px-2.5 py-1 rounded bg-[#140f19]/95 border border-amber-500/50 text-[11px] font-bold text-amber-200 shadow-lg cursor-help tabular-nums"
              >
                {match.enemy.deck.length} Cards
                {showDeckTooltip === 'enemy' && (
                  <div className="absolute right-full mr-2 top-0 w-44 p-2.5 rounded bg-[#141018] border border-amber-500/60 shadow-2xl text-xs">
                    <div className="font-bold text-amber-300">Enemy Deck</div>
                    <div className="text-stone-300 mt-0.5">
                      Opponent has {match.enemy.deck.length} cards remaining.
                    </div>
                  </div>
                )}
              </div>

              {/* Player Deck Badge */}
              <div
                onMouseEnter={() => setShowDeckTooltip('player')}
                onMouseLeave={() => setShowDeckTooltip(null)}
                className="relative px-2.5 py-1 rounded bg-[#140f19]/95 border border-amber-500/50 text-[11px] font-bold text-amber-200 shadow-lg cursor-help tabular-nums"
              >
                {match.player.deck.length} Cards
                {showDeckTooltip === 'player' && (
                  <div className="absolute right-full mr-2 top-0 w-48 p-2.5 rounded bg-[#141018] border border-amber-500/60 shadow-2xl text-xs">
                    <div className="font-bold text-amber-300">Your Deck</div>
                    <div className="text-stone-300 mt-0.5">
                      You have {match.player.deck.length} cards left before Fatigue damage.
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Dock: Player Nameplate, Fanned Cards in Hand, Mana Readout */}
        <div className="relative flex items-end justify-between px-4 pb-2">
          {/* Player Nameplate */}
          <div className="pointer-events-auto flex items-center gap-2.5 px-3 py-1.5 rounded bg-[#141019]/90 border border-[#5a4536] shadow-lg mb-1">
            <div className="w-7 h-7 rounded bg-[#2b2019] border border-amber-500/70 flex items-center justify-center text-xs font-bold text-amber-300 tabular-nums">
              #{profile.rank}
            </div>
            <div>
              <div className="text-xs font-bold text-stone-100 leading-tight">{playerHero.name}</div>
              <div className="text-[10px] text-amber-400/80 uppercase tracking-wider">
                {playerHero.className}
              </div>
            </div>
          </div>

          {/* Player Fanned Hand */}
          <div
            data-testid="player-hand"
            className="pointer-events-auto flex items-end justify-center -space-x-2.5 pb-4"
          >
            {match.player.hand.map((hc, idx) => {
              const def = CARD_BY_ID[hc.cardId];
              if (!def) return null;
              const playable = canPlayCard(match, 'player', hc.uid);
              const isHovered = hoveredCardUid === hc.uid;
              const isSelected = pending?.kind === 'card' && pending.handUid === hc.uid;
              const mid = (match.player.hand.length - 1) / 2;
              const angle = isHovered ? 0 : (idx - mid) * 3;
              const lift = isHovered ? -36 : Math.abs(idx - mid) * 2 - 6;

              return (
                <button
                  key={hc.uid}
                  type="button"
                  draggable={playable}
                  onDragStart={() => playable && setDragCardUid(hc.uid)}
                  onDragEnd={() => setDragCardUid(null)}
                  onMouseEnter={() => {
                    setHoveredCardUid(hc.uid);
                    sound.playCardHover();
                  }}
                  onMouseLeave={() => setHoveredCardUid(null)}
                  onClick={(e) => handleCardClick(hc.uid, hc.cardId, e)}
                  aria-label={`${def.name}, ${def.cost} Mana`}
                  style={{
                    transform: `translateY(${lift}px) rotate(${angle}deg) scale(${isHovered ? 1.24 : 1})`,
                    zIndex: isHovered ? 40 : 10 + idx,
                  }}
                  className={`relative w-26 h-36 rounded-lg overflow-hidden transition-transform duration-150 bg-[#120d15] shadow-2xl ${
                    isSelected
                      ? 'ring-4 ring-amber-400'
                      : playable
                        ? 'ring-2 ring-emerald-400 shadow-emerald-500/30 cursor-pointer'
                        : 'opacity-85 border border-stone-700 cursor-default'
                  }`}
                >
                  <img
                    src={def.cardImage}
                    alt={def.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {cardStyle.sheenClass && (
                    <div className={`absolute inset-0 pointer-events-none ${cardStyle.sheenClass}`} />
                  )}
                </button>
              );
            })}
          </div>

          {/* Player Mana Display */}
          <div
            data-testid="player-mana"
            className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded bg-[#141019]/90 border border-sky-500/40 shadow-lg mb-1"
          >
            <span className="text-sm font-extrabold text-sky-300 tabular-nums">
              {match.player.mana}/{match.player.maxMana}
            </span>
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 10 }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2.5 h-3.5 rounded-xs border ${
                    i < match.player.mana
                      ? 'bg-sky-400 border-sky-200'
                      : i < match.player.maxMana
                        ? 'bg-slate-800 border-slate-600'
                        : 'bg-transparent border-slate-800/60'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Hovered Card or Minion Full Inspection Card */}
      {(hoveredCardDef || hoveredMinion) && !pending && (
        <div className="pointer-events-none fixed left-16 bottom-24 z-30 w-52 rounded-xl overflow-hidden border-2 border-amber-500/70 bg-[#141018] shadow-2xl">
          <img
            src={hoveredCardDef ? hoveredCardDef.cardImage : hoveredMinion!.cardImage}
            alt={hoveredCardDef ? hoveredCardDef.name : hoveredMinion!.name}
            referrerPolicy="no-referrer"
            className="w-full h-auto"
          />
          {cardStyle.sheenClass && (
            <div className={`absolute inset-0 pointer-events-none ${cardStyle.sheenClass}`} />
          )}
          {hoveredMinion && hoveredMinion.keywords.length > 0 && !hoveredMinion.silenced && (
            <div className="p-2 bg-[#140f19] border-t border-amber-500/40 text-[11px] text-amber-200 font-semibold capitalize">
              Keywords: {hoveredMinion.keywords.join(' · ')}
            </div>
          )}
        </div>
      )}

      {/* Non-blocking Turn Transition Calligraphic Banner */}
      {turnBanner && !match.winner && (
        <div className="pointer-events-none fixed inset-x-0 top-1/2 -translate-y-1/2 z-30 flex items-center justify-center">
          <div
            className={`px-10 py-3 rounded-full border-2 shadow-2xl animate-turn-banner font-display text-2xl font-extrabold tracking-[0.22em] ${
              turnBanner === 'player'
                ? 'bg-[#191221]/95 border-amber-400 text-amber-200'
                : 'bg-[#211015]/95 border-rose-500 text-rose-200'
            }`}
          >
            {turnBanner === 'player' ? 'YOUR TURN' : 'ENEMY TURN'}
          </div>
        </div>
      )}

      {/* Curved Targeting Arrow & Live Reticle */}
      {pending && (
        <>
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-1.5 rounded-full bg-[#1a1322] border border-amber-400 shadow-xl">
            <Sparkles className="w-4 h-4 text-amber-300" />
            <span className="text-xs font-bold text-amber-200">
              Select a highlighted target (Right-click or Esc to cancel)
            </span>
            <button
              type="button"
              onClick={() => setPending(null)}
              className="px-2 py-0.5 rounded bg-stone-800 text-[11px] text-stone-200 hover:bg-stone-700"
            >
              Cancel
            </button>
          </div>
          <svg className="fixed inset-0 z-20 pointer-events-none w-full h-full">
            <defs>
              <marker
                id="blackstone-arrowhead"
                markerWidth="10"
                markerHeight="10"
                refX="7"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 10 3.5, 0 7" fill="#ef4444" stroke="#fde68a" strokeWidth="1" />
              </marker>
            </defs>
            <path
              d={`M ${pending.origin.x} ${pending.origin.y} Q ${(pending.origin.x + cursorPos.x) / 2} ${Math.min(pending.origin.y, cursorPos.y) - 90} ${cursorPos.x} ${cursorPos.y}`}
              fill="none"
              stroke="rgba(245, 158, 11, 0.38)"
              strokeWidth={10}
              strokeLinecap="round"
            />
            <path
              d={`M ${pending.origin.x} ${pending.origin.y} Q ${(pending.origin.x + cursorPos.x) / 2} ${Math.min(pending.origin.y, cursorPos.y) - 90} ${cursorPos.x} ${cursorPos.y}`}
              fill="none"
              stroke="#fbbf24"
              strokeWidth={4}
              strokeDasharray="10 7"
              strokeLinecap="round"
              markerEnd="url(#blackstone-arrowhead)"
            />
            <circle cx={cursorPos.x} cy={cursorPos.y} r={14} fill="none" stroke="#fbbf24" strokeWidth={2.5} />
            <circle cx={cursorPos.x} cy={cursorPos.y} r={4} fill="#ef4444" />
          </svg>
        </>
      )}

      {/* Pause Modal */}
      {paused && !match.winner && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="wood-panel rounded-xl w-full max-w-sm p-6 text-center space-y-4">
            <h2 className="text-2xl font-display font-bold text-amber-300">Match Paused</h2>
            <p className="text-sm text-stone-300">
              Arena: {arena.name} · Card Back: {cardBack.name}
            </p>
            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="w-full py-2.5 rounded font-semibold stone-bevel-btn text-stone-100"
              >
                Resume Duel
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  onRestartMatch();
                }}
                className="w-full py-2.5 rounded font-semibold stone-bevel-btn text-amber-200"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  onExitToMenu();
                }}
                className="w-full py-2.5 rounded font-semibold bg-rose-950/80 border border-rose-700/70 text-rose-200 hover:bg-rose-900/80"
              >
                Concede & Exit to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {match.winner && (
        <div
          data-testid="match-gameover-modal"
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
        >
          <div className="wood-panel rounded-xl w-full max-w-md p-7 text-center space-y-5">
            <div
              className={`inline-flex items-center gap-2 px-4 py-1 rounded text-xs font-bold uppercase tracking-widest ${
                match.winner === 'player'
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
              }`}
            >
              {match.winner === 'player' ? 'Victory' : 'Defeat'}
            </div>
            <h2 className="text-3xl font-display font-extrabold text-stone-100">
              {match.winner === 'player' ? 'The Coven Triumphs!' : 'Fallen in Battle'}
            </h2>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded bg-black/40 border border-stone-700/70">
                <div className="text-[11px] text-stone-400 uppercase">Turns</div>
                <div className="text-xl font-bold text-amber-300 tabular-nums">
                  {match.turnNumber}
                </div>
              </div>
              <div className="p-3 rounded bg-black/40 border border-stone-700/70">
                <div className="text-[11px] text-stone-400 uppercase">Damage</div>
                <div className="text-xl font-bold text-rose-300 tabular-nums">
                  {match.damageDealtPlayer}
                </div>
              </div>
              <div className="p-3 rounded bg-black/40 border border-stone-700/70">
                <div className="text-[11px] text-stone-400 uppercase">Reward</div>
                <div className="text-xl font-bold text-emerald-300 tabular-nums">
                  {match.winner === 'player' ? '+120g' : '+30g'}
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                data-start="true"
                onClick={onRestartMatch}
                className="flex-1 py-3 rounded font-display font-bold bg-gradient-to-b from-sky-400 to-sky-700 border border-sky-200 text-white hover:brightness-110"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex-1 py-3 rounded font-display font-bold stone-bevel-btn text-stone-200"
              >
                Return to Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface MinionTokenProps {
  minion: MinionInstance;
  effectiveAtk: number;
  isFriendly: boolean;
  isReady: boolean;
  isSelected?: boolean;
  isTarget: boolean;
  onHover: (enter: boolean) => void;
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

function MinionToken({
  minion,
  effectiveAtk,
  isFriendly,
  isReady,
  isSelected,
  isTarget,
  onHover,
  onClick,
}: MinionTokenProps) {
  const damaged = minion.health < minion.maxHealth;
  const hasTaunt = !minion.silenced && minion.keywords.includes('taunt');
  const hasStealth = !minion.silenced && minion.keywords.includes('stealth');
  const hasDeathrattle = !minion.silenced && minion.hasDeathrattle;
  const hasReborn = !minion.silenced && minion.keywords.includes('reborn') && !minion.rebornUsed;

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      aria-label={`${minion.name} ${effectiveAtk}/${minion.health}`}
      title={`${minion.name} — ${minion.keywords.join(', ') || 'Minion'}`}
      className={`relative w-20 h-24 flex items-center justify-center transition-transform duration-150 ${
        isTarget
          ? 'ring-4 ring-rose-500 rounded-full scale-105 cursor-crosshair'
          : isSelected
            ? 'ring-4 ring-amber-400 rounded-full scale-105'
            : isReady
              ? 'ring-3 ring-emerald-400 rounded-full hover:scale-105 cursor-pointer'
              : 'cursor-default'
      }`}
    >
      {/* Taunt Shield Outer Frame */}
      <div
        className={`w-[74px] h-[90px] overflow-hidden border-2 shadow-xl ${
          hasTaunt
            ? 'rounded-t-2xl rounded-b-[42px] border-stone-300 bg-stone-700'
            : 'rounded-full border-[#8d745a] bg-[#1a141d]'
        } ${hasStealth ? 'opacity-65 ring-2 ring-indigo-400/70' : ''}`}
      >
        <img
          src={minion.artImage}
          alt={minion.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      </div>

      {/* Sleeping Zzz cue */}
      {isFriendly && minion.summonedThisTurn && !isReady && (
        <span className="absolute -top-2 right-0 px-1 rounded bg-indigo-950/90 border border-indigo-400/50 text-[10px] font-bold text-indigo-200">
          zZ
        </span>
      )}

      {/* Reborn / Deathrattle Badges */}
      {hasDeathrattle && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-stone-900 border border-stone-400 flex items-center justify-center">
          <Skull className="w-3 h-3 text-emerald-300" />
        </span>
      )}
      {hasReborn && !hasDeathrattle && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-sky-950 border border-sky-400 flex items-center justify-center">
          <Eye className="w-3 h-3 text-sky-300" />
        </span>
      )}

      {/* Attack Gem (Bottom Left) */}
      <span className="absolute -bottom-1 -left-1 w-7 h-7 rounded-full bg-gradient-to-b from-amber-400 to-amber-700 border-2 border-stone-200 flex items-center justify-center text-xs font-extrabold text-stone-950 shadow-md tabular-nums">
        {effectiveAtk}
      </span>

      {/* Health Gem (Bottom Right) */}
      <span
        className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-2 border-stone-200 flex items-center justify-center text-xs font-extrabold text-white shadow-md tabular-nums ${
          damaged
            ? 'bg-gradient-to-b from-rose-500 to-red-900'
            : 'bg-gradient-to-b from-red-500 to-red-800'
        }`}
      >
        {minion.health}
      </span>

      {/* Keyword small Swords/Lifesteal */}
      {minion.keywords.includes('lifesteal') && !minion.silenced && (
        <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-rose-900 border border-rose-300 flex items-center justify-center text-[10px] text-rose-200">
          <Swords className="w-2.5 h-2.5" />
        </span>
      )}
    </button>
  );
}

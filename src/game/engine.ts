import { CARD_BY_ID, HERO_BY_ID, POWER_BY_ID } from '../data/catalog';
import {
  AnimationEvent,
  CardDef,
  HistoryEntry,
  Keyword,
  MatchState,
  MinionInstance,
  PlayerState,
} from '../types/game';

let _uidCounter = 1;
function nextUid(prefix: string): string {
  _uidCounter += 1;
  return `${prefix}_${_uidCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

export function shuffleArray<T>(arr: T[], rng: () => number = Math.random): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function cloneMatch(state: MatchState): MatchState {
  return JSON.parse(JSON.stringify(state)) as MatchState;
}

export function getEffectiveAttack(minion: MinionInstance, board: MinionInstance[]): number {
  let atk = minion.attack + minion.tempAttackBonus;
  if (!minion.silenced) {
    if (minion.keywords.includes('enrage') && minion.health < minion.maxHealth) {
      atk += 2;
    }
    if (minion.tribe === 'Murloc') {
      const seers = board.filter(
        (m) => m.uid !== minion.uid && !m.silenced && m.cardId === 'murkghoul_seer',
      ).length;
      atk += seers;
    }
  }
  return Math.max(0, atk);
}

export function hasActiveTaunt(board: MinionInstance[]): boolean {
  return board.some(
    (m) => !m.silenced && m.keywords.includes('taunt') && !m.keywords.includes('stealth'),
  );
}

export function createMinionFromDef(
  card: CardDef,
  overrides: Partial<MinionInstance> = {},
): MinionInstance {
  const hasCharge = card.keywords.includes('charge');
  const hasRush = card.keywords.includes('rush');
  return {
    uid: nextUid('m'),
    cardId: card.id,
    name: card.name,
    cost: card.cost,
    attack: card.attack,
    baseAttack: card.attack,
    health: card.health,
    maxHealth: card.health,
    artImage: card.artImage,
    cardImage: card.cardImage,
    keywords: [...card.keywords],
    summonedThisTurn: true,
    attacksRemaining: hasCharge || hasRush ? 1 : 0,
    silenced: false,
    rebornUsed: false,
    tempAttackBonus: 0,
    selfPoisonous: false,
    hasDeathrattle: card.keywords.includes('deathrattle'),
    tribe: card.tribe,
    ...overrides,
  };
}

function createTokenMinion(
  name: string,
  attack: number,
  health: number,
  artImage: string,
  keywords: Keyword[] = [],
  tribe?: string,
): MinionInstance {
  return {
    uid: nextUid('tok'),
    cardId: `token_${name.toLowerCase().replace(/\s+/g, '_')}`,
    name,
    cost: 1,
    attack,
    baseAttack: attack,
    health,
    maxHealth: health,
    artImage,
    cardImage: '/assets/extracted/cards/call_of_the_crypt.png',
    keywords,
    summonedThisTurn: true,
    attacksRemaining: keywords.includes('charge') || keywords.includes('rush') ? 1 : 0,
    silenced: false,
    rebornUsed: false,
    tempAttackBonus: 0,
    selfPoisonous: false,
    hasDeathrattle: false,
    tribe,
  };
}

export interface CreateMatchOptions {
  playerHeroId: string;
  playerDeckIds: string[];
  playerName?: string;
  enemyHeroId?: string;
  enemyDeckIds?: string[];
  enemyName?: string;
  mode?: 'standard' | 'arena' | 'boss';
  rng?: () => number;
}

export function createMatch(opts: CreateMatchOptions): MatchState {
  const rng = opts.rng ?? Math.random;
  const mode = opts.mode ?? 'standard';
  const enemyHeroId = opts.enemyHeroId ?? (mode === 'boss' ? 'lich_lord' : 'lich_lord');
  const defaultEnemyDeck = [
    'cursed_footman', 'cursed_footman', 'nightstalker_raven', 'nightshade_ranger',
    'abyssal_gargoyle', 'abyssal_gargoyle', 'call_of_the_crypt', 'cursed_banshee',
    'soul_reaver_blade', 'gravelord_thorne', 'gravebound_colossus', 'gloomstone_golem',
    'shadowfang_boar', 'witch_doctor', 'acidic_plague_ooze', 'bloodmoon_fang',
    'sanguine_harvest', 'plague_weaver', 'ashwraith_herald', 'malakor_veilborn',
  ];

  const pDeck = shuffleArray(opts.playerDeckIds, rng);
  const eDeck = shuffleArray(opts.enemyDeckIds ?? defaultEnemyDeck, rng);

  const player: PlayerState = {
    id: 'player',
    name: opts.playerName ?? 'Countess Carmilla',
    heroId: opts.playerHeroId,
    hp: 30,
    maxHp: 30,
    armor: 0,
    mana: 1,
    maxMana: 1,
    heroPowerUsed: false,
    heroAttackedThisTurn: false,
    weapon: null,
    deck: pDeck,
    hand: [],
    board: [],
    graveyard: [],
    fatigueCount: 0,
  };

  const enemyMaxHp = mode === 'boss' ? 40 : 30;
  const enemy: PlayerState = {
    id: 'enemy',
    name: opts.enemyName ?? (HERO_BY_ID[enemyHeroId]?.title || 'Lich Lord'),
    heroId: enemyHeroId,
    hp: enemyMaxHp,
    maxHp: enemyMaxHp,
    armor: mode === 'boss' ? 5 : 0,
    mana: mode === 'boss' ? 2 : 1,
    maxMana: mode === 'boss' ? 2 : 1,
    heroPowerUsed: false,
    heroAttackedThisTurn: false,
    weapon: null,
    deck: eDeck,
    hand: [],
    board: [],
    graveyard: [],
    fatigueCount: 0,
  };

  let state: MatchState = {
    mode,
    turn: 'player',
    turnNumber: 1,
    winner: null,
    player,
    enemy,
    history: [],
    pendingAnimations: [],
    damageDealtPlayer: 0,
    minionsDefeated: 0,
  };

  // Initial draws: 3 for player (plus Turn 1 draw = 4 cards total), 4 for enemy
  for (let i = 0; i < 4; i += 1) {
    state = drawCard(state, 'player');
  }
  for (let i = 0; i < 4; i += 1) {
    state = drawCard(state, 'enemy');
  }

  return state;
}

function getSides(state: MatchState, side: 'player' | 'enemy') {
  return side === 'player'
    ? { self: state.player, opp: state.enemy }
    : { self: state.enemy, opp: state.player };
}

function pushHistory(
  state: MatchState,
  actor: 'player' | 'enemy',
  iconImage: string,
  title: string,
  detail: string,
) {
  const entry: HistoryEntry = {
    id: nextUid('h'),
    actor,
    iconImage,
    title,
    detail,
  };
  state.history = [entry, ...state.history].slice(0, 14);
}

function pushAnim(state: MatchState, ev: AnimationEvent) {
  state.pendingAnimations.push(ev);
}

function applyHeroDamage(target: PlayerState, amount: number): number {
  if (amount <= 0) return 0;
  let rem = amount;
  if (target.armor > 0) {
    const absorbed = Math.min(target.armor, rem);
    target.armor -= absorbed;
    rem -= absorbed;
  }
  if (rem > 0) {
    target.hp -= rem;
  }
  return amount;
}

function healHero(target: PlayerState, amount: number) {
  if (amount <= 0) return;
  target.hp = Math.min(target.maxHp, target.hp + amount);
}

function checkWinner(state: MatchState) {
  if (state.enemy.hp <= 0 && state.player.hp <= 0) {
    state.winner = 'player';
  } else if (state.enemy.hp <= 0) {
    state.winner = 'player';
  } else if (state.player.hp <= 0) {
    state.winner = 'enemy';
  }
}

function resolveDeaths(state: MatchState, depth = 0): void {
  if (depth > 4) return;
  let anyDied = false;
  const sides: ('player' | 'enemy')[] = ['player', 'enemy'];

  for (const side of sides) {
    const { self, opp } = getSides(state, side);
    const survivors: MinionInstance[] = [];

    for (const m of self.board) {
      if (m.health <= 0) {
        anyDied = true;
        pushAnim(state, { type: 'death', side, uid: m.uid });
        if (!m.cardId.startsWith('token_')) {
          self.graveyard.push(m.cardId);
        }
        if (side === 'enemy') {
          state.minionsDefeated += 1;
        }

        // Deathrattle triggers if not silenced
        if (!m.silenced && m.hasDeathrattle) {
          if (m.cardId === 'gloomstone_golem') {
            self.armor += 5;
          } else if (m.cardId === 'gravebound_colossus') {
            applyHeroDamage(self, 3);
            applyHeroDamage(opp, 3);
            for (const x of self.board) {
              if (x.uid !== m.uid) x.health -= 3;
            }
            for (const x of opp.board) {
              x.health -= 3;
            }
          } else if (m.cardId === 'cursed_banshee' && opp.board.length > 0) {
            const target = opp.board[0];
            target.silenced = true;
            target.keywords = [];
            target.hasDeathrattle = false;
            target.health -= 2;
          }
        }

        // Reborn triggers if not silenced and not yet reborn
        if (!m.silenced && m.keywords.includes('reborn') && !m.rebornUsed) {
          survivors.push({
            ...m,
            uid: nextUid('reb'),
            health: 1,
            maxHealth: m.maxHealth,
            rebornUsed: true,
            summonedThisTurn: true,
            attacksRemaining: m.keywords.includes('charge') || m.keywords.includes('rush') ? 1 : 0,
          });
        }
      } else {
        survivors.push(m);
      }
    }

    self.board = survivors.slice(0, 7);
  }

  if (anyDied) {
    resolveDeaths(state, depth + 1);
  }
  checkWinner(state);
}

export function drawCard(input: MatchState, side: 'player' | 'enemy'): MatchState {
  const state = cloneMatch(input);
  const { self } = getSides(state, side);

  if (self.deck.length === 0) {
    self.fatigueCount += 1;
    applyHeroDamage(self, self.fatigueCount);
    pushHistory(
      state,
      side,
      '/assets/extracted/vfx/portal_icon.png',
      'Fatigue',
      `${self.name} took ${self.fatigueCount} fatigue damage.`,
    );
    checkWinner(state);
    return state;
  }

  const cardId = self.deck.shift()!;
  if (self.hand.length >= 10) {
    // Burn card if hand full
    return state;
  }

  const uid = nextUid('hc');
  self.hand.push({ uid, cardId });
  pushAnim(state, { type: 'draw', side, cardId, uid });
  return state;
}

export interface TargetChoice {
  type: 'hero' | 'minion';
  side: 'player' | 'enemy';
  uid?: string;
}

export function getValidCardTargets(
  state: MatchState,
  side: 'player' | 'enemy',
  card: CardDef,
): TargetChoice[] {
  const oppSide = side === 'player' ? 'enemy' : 'player';
  const { self, opp } = getSides(state, side);

  if (!card.needsTarget) return [];
  if (card.needsTarget === 'friendly-minion') {
    return self.board.map((m) => ({ type: 'minion', side, uid: m.uid }));
  }
  if (card.needsTarget === 'enemy-1atk') {
    return opp.board
      .filter((m) => getEffectiveAttack(m, opp.board) <= 2 && !m.keywords.includes('stealth'))
      .map((m) => ({ type: 'minion', side: oppSide, uid: m.uid }));
  }
  if (card.needsTarget === 'enemy') {
    const targets: TargetChoice[] = [{ type: 'hero', side: oppSide }];
    for (const m of opp.board) {
      if (!m.keywords.includes('stealth')) {
        targets.push({ type: 'minion', side: oppSide, uid: m.uid });
      }
    }
    return targets;
  }
  // 'any'
  const all: TargetChoice[] = [
    { type: 'hero', side: oppSide },
    { type: 'hero', side },
  ];
  for (const m of opp.board) {
    if (!m.keywords.includes('stealth')) {
      all.push({ type: 'minion', side: oppSide, uid: m.uid });
    }
  }
  for (const m of self.board) {
    all.push({ type: 'minion', side, uid: m.uid });
  }
  return all;
}

export function canPlayCard(
  state: MatchState,
  side: 'player' | 'enemy',
  handUid: string,
): boolean {
  if (state.winner || state.turn !== side) return false;
  const { self } = getSides(state, side);
  const hc = self.hand.find((h) => h.uid === handUid);
  if (!hc) return false;
  const card = CARD_BY_ID[hc.cardId];
  if (!card) return false;
  if (card.cost > self.mana) return false;
  if (card.type === 'minion' && self.board.length >= 7) return false;
  return true;
}

export function playCard(
  input: MatchState,
  side: 'player' | 'enemy',
  handUid: string,
  target?: TargetChoice,
): MatchState {
  if (!canPlayCard(input, side, handUid)) return input;
  let state = cloneMatch(input);
  const { self, opp } = getSides(state, side);
  const oppSide = side === 'player' ? 'enemy' : 'player';

  const idx = self.hand.findIndex((h) => h.uid === handUid);
  const [hc] = self.hand.splice(idx, 1);
  const card = CARD_BY_ID[hc.cardId];
  self.mana -= card.cost;

  const hasSpellLifesteal = self.board.some(
    (m) => !m.silenced && m.cardId === 'vampiric_count',
  );

  if (card.type === 'weapon') {
    self.weapon = {
      cardId: card.id,
      name: card.name,
      attack: card.attack,
      durability: card.health,
      maxDurability: card.health,
      artImage: card.artImage,
    };
    pushAnim(state, { type: 'weapon', side, cardId: card.id });
    pushHistory(state, side, card.artImage, card.name, `Equipped ${card.attack}/${card.health} weapon.`);
    return state;
  }

  if (card.type === 'spell') {
    pushAnim(state, {
      type: 'spell',
      side,
      cardId: card.id,
      targetType: target?.type,
      targetUid: target?.uid,
      color: card.faction === 'vampire' ? '#ef4444' : card.faction === 'lich' ? '#38bdf8' : '#22c55e',
    });

    if (card.id === 'dreadspire_hex') {
      const chosen = target ?? { type: 'hero', side: oppSide };
      if (chosen.type === 'hero') {
        applyHeroDamage(opp, 3);
        if (side === 'player') state.damageDealtPlayer += 3;
      } else if (chosen.uid) {
        const m = opp.board.find((x) => x.uid === chosen.uid);
        if (m) {
          m.health -= 3;
          if (side === 'player') state.damageDealtPlayer += 3;
        }
      }
      if (hasSpellLifesteal) healHero(self, 3);
      if (self.board.length < 7) {
        const shade = createTokenMinion(
          'Shadow Shade',
          1,
          1,
          '/assets/extracted/art/nightstalker_raven.png',
        );
        self.board.push(shade);
        pushAnim(state, {
          type: 'summon',
          side,
          uid: shade.uid,
          cardId: card.id,
          slotIndex: self.board.length - 1,
        });
      }
    } else if (card.id === 'sanguine_harvest') {
      const chosen = target ?? { type: 'hero', side: oppSide };
      let dealt = 0;
      if (chosen.type === 'hero') {
        dealt = applyHeroDamage(opp, 4);
      } else if (chosen.uid) {
        const m = opp.board.find((x) => x.uid === chosen.uid);
        if (m) {
          m.health -= 4;
          dealt = 4;
        }
      }
      if (side === 'player') state.damageDealtPlayer += dealt;
      healHero(self, dealt);
    } else if (card.id === 'call_of_the_crypt') {
      for (let i = 0; i < 3 && self.board.length < 7; i += 1) {
        const skel = createTokenMinion(
          'Skeletal Warrior',
          1,
          1,
          '/assets/extracted/art/cursed_footman.png',
          ['reborn'],
          'Undead',
        );
        self.board.push(skel);
        pushAnim(state, {
          type: 'summon',
          side,
          uid: skel.uid,
          cardId: card.id,
          slotIndex: self.board.length - 1,
        });
      }
    }

    pushHistory(state, side, card.artImage, card.name, card.text);
    resolveDeaths(state);
    return state;
  }

  // Minion summoning
  const minion = createMinionFromDef(card);
  self.board.push(minion);
  pushAnim(state, {
    type: 'summon',
    side,
    uid: minion.uid,
    cardId: card.id,
    slotIndex: self.board.length - 1,
  });
  pushHistory(state, side, card.artImage, card.name, `Summoned ${card.attack}/${card.health} minion.`);

  // Battlecries
  if (card.id === 'ashwraith_herald' && self.board.length < 7) {
    const wisp = createTokenMinion(
      'Shadow Wisp',
      2,
      2,
      '/assets/extracted/art/ashwraith_herald.png',
      [],
      'Undead',
    );
    self.board.push(wisp);
    pushAnim(state, {
      type: 'summon',
      side,
      uid: wisp.uid,
      cardId: 'ashwraith_herald',
      slotIndex: self.board.length - 1,
    });
  } else if (card.id === 'nightstalker_raven') {
    state = drawCard(state, side);
  } else if (card.id === 'abusive_tormentor' && target?.uid) {
    const ally = getSides(state, side).self.board.find((m) => m.uid === target.uid);
    if (ally) ally.tempAttackBonus += 2;
  } else if (card.id === 'nightshade_ranger') {
    const chosen = target ?? { type: 'hero', side: oppSide };
    const { opp: curOpp } = getSides(state, side);
    if (chosen.type === 'hero') {
      applyHeroDamage(curOpp, 1);
      if (side === 'player') state.damageDealtPlayer += 1;
    } else if (chosen.uid) {
      const m = curOpp.board.find((x) => x.uid === chosen.uid);
      if (m) {
        m.health -= 1;
        if (side === 'player') state.damageDealtPlayer += 1;
      }
    }
  } else if (card.id === 'witch_doctor') {
    healHero(getSides(state, side).self, 2);
  } else if (card.id === 'acidic_plague_ooze') {
    getSides(state, side).opp.weapon = null;
  } else if (card.id === 'cursed_puppeteer') {
    const curSides = getSides(state, side);
    const stealTarget = target?.uid
      ? curSides.opp.board.find(
          (m) => m.uid === target.uid && getEffectiveAttack(m, curSides.opp.board) <= 2,
        )
      : curSides.opp.board.find((m) => getEffectiveAttack(m, curSides.opp.board) <= 2);
    if (stealTarget && curSides.self.board.length < 7) {
      curSides.opp.board = curSides.opp.board.filter((m) => m.uid !== stealTarget.uid);
      stealTarget.summonedThisTurn = true;
      stealTarget.attacksRemaining = 0;
      curSides.self.board.push(stealTarget);
    }
  } else if (card.id === 'gravelord_thorne') {
    const curSelf = getSides(state, side).self;
    const pool = [...curSelf.graveyard].slice(-2);
    for (const deadId of pool) {
      if (curSelf.board.length >= 7) break;
      const def = CARD_BY_ID[deadId];
      if (def && def.type === 'minion') {
        const res = createMinionFromDef(def);
        curSelf.board.push(res);
        pushAnim(state, {
          type: 'summon',
          side,
          uid: res.uid,
          cardId: def.id,
          slotIndex: curSelf.board.length - 1,
        });
      }
    }
  } else if (card.id === 'nightmother') {
    const curSelf = getSides(state, side).self;
    while (curSelf.board.length < 7) {
      const raven = createTokenMinion(
        'Cursed Raven',
        1,
        1,
        '/assets/extracted/art/nightstalker_raven.png',
        [],
        'Beast',
      );
      curSelf.board.push(raven);
      pushAnim(state, {
        type: 'summon',
        side,
        uid: raven.uid,
        cardId: 'nightmother',
        slotIndex: curSelf.board.length - 1,
      });
    }
  } else if (card.id === 'malakor_veilborn') {
    const curSides = getSides(state, side);
    for (const m of curSides.self.board) {
      if (m.uid !== minion.uid) m.health = 0;
    }
    for (const m of curSides.opp.board) {
      m.health = 0;
    }
  } else if (card.id === 'lord_malakar') {
    const curSelf = getSides(state, side).self;
    const counts = new Set(curSelf.deck);
    if (counts.size === curSelf.deck.length && curSelf.board.length < 7) {
      const god = createTokenMinion(
        'Dark Old God',
        7,
        7,
        '/assets/extracted/art/lord_malakar.png',
        ['taunt'],
        'Eldritch',
      );
      curSelf.board.push(god);
      pushAnim(state, {
        type: 'summon',
        side,
        uid: god.uid,
        cardId: 'lord_malakar',
        slotIndex: curSelf.board.length - 1,
      });
    }
  }

  resolveDeaths(state);
  return state;
}

export function getValidAttackTargets(
  state: MatchState,
  side: 'player' | 'enemy',
  attackerType: 'minion' | 'hero',
  attackerUid?: string,
): TargetChoice[] {
  if (state.winner || state.turn !== side) return [];
  const { self, opp } = getSides(state, side);
  const oppSide = side === 'player' ? 'enemy' : 'player';

  let rushOnly = false;
  if (attackerType === 'minion') {
    const m = self.board.find((x) => x.uid === attackerUid);
    if (!m || m.attacksRemaining <= 0 || getEffectiveAttack(m, self.board) <= 0) return [];
    if (m.summonedThisTurn && m.keywords.includes('rush') && !m.keywords.includes('charge')) {
      rushOnly = true;
    }
  } else {
    if (self.heroAttackedThisTurn || !self.weapon || self.weapon.attack <= 0) return [];
  }

  const tauntMinions = opp.board.filter(
    (m) => !m.silenced && m.keywords.includes('taunt') && !m.keywords.includes('stealth'),
  );
  if (tauntMinions.length > 0) {
    return tauntMinions.map((m) => ({ type: 'minion', side: oppSide, uid: m.uid }));
  }

  const targets: TargetChoice[] = opp.board
    .filter((m) => !m.keywords.includes('stealth'))
    .map((m) => ({ type: 'minion', side: oppSide, uid: m.uid }));

  if (!rushOnly) {
    targets.push({ type: 'hero', side: oppSide });
  }
  return targets;
}

export function attackTarget(
  input: MatchState,
  side: 'player' | 'enemy',
  attackerType: 'minion' | 'hero',
  attackerUid: string | undefined,
  target: TargetChoice,
): MatchState {
  const legal = getValidAttackTargets(input, side, attackerType, attackerUid);
  const isLegal = legal.some((t) => t.type === target.type && t.uid === target.uid);
  if (!isLegal) return input;

  const state = cloneMatch(input);
  const { self, opp } = getSides(state, side);

  if (attackerType === 'hero') {
    if (!self.weapon) return input;
    const dmg = self.weapon.attack;
    self.heroAttackedThisTurn = true;
    pushAnim(state, {
      type: 'attack',
      attackerSide: side,
      attackerUid: 'hero',
      targetType: target.type,
      targetUid: target.uid,
      damage: dmg,
    });

    if (target.type === 'hero') {
      applyHeroDamage(opp, dmg);
      if (side === 'player') state.damageDealtPlayer += dmg;
    } else if (target.uid) {
      const m = opp.board.find((x) => x.uid === target.uid);
      if (m) {
        const retal = getEffectiveAttack(m, opp.board);
        m.health -= dmg;
        applyHeroDamage(self, retal);
        if (side === 'player') state.damageDealtPlayer += dmg;
      }
    }

    if (self.weapon.cardId === 'soul_reaver_blade') {
      self.armor += 3;
    }
    self.weapon.durability -= 1;
    if (self.weapon.durability <= 0) {
      self.weapon = null;
    }
    pushHistory(
      state,
      side,
      '/assets/extracted/art/soul_reaver_blade.png',
      `${self.name} Attack`,
      `Hero attacked for ${dmg} damage.`,
    );
    resolveDeaths(state);
    return state;
  }

  const attacker = self.board.find((m) => m.uid === attackerUid);
  if (!attacker) return input;
  const dmg = getEffectiveAttack(attacker, self.board);
  attacker.attacksRemaining -= 1;
  // Attacking breaks stealth
  attacker.keywords = attacker.keywords.filter((k) => k !== 'stealth');

  pushAnim(state, {
    type: 'attack',
    attackerSide: side,
    attackerUid: attacker.uid,
    targetType: target.type,
    targetUid: target.uid,
    damage: dmg,
  });

  if (target.type === 'hero') {
    applyHeroDamage(opp, dmg);
    if (side === 'player') state.damageDealtPlayer += dmg;
    if (!attacker.silenced && attacker.keywords.includes('lifesteal')) {
      healHero(self, dmg);
    }
    pushHistory(state, side, attacker.artImage, attacker.name, `Dealt ${dmg} damage to ${opp.name}.`);
  } else if (target.uid) {
    const defender = opp.board.find((m) => m.uid === target.uid);
    if (defender) {
      const defAtk = getEffectiveAttack(defender, opp.board);
      defender.health -= dmg;
      attacker.health -= defAtk;
      if (side === 'player') state.damageDealtPlayer += dmg;

      if (!attacker.silenced && attacker.keywords.includes('poisonous') && dmg > 0) {
        defender.health = 0;
      }
      if (!defender.silenced && defender.keywords.includes('poisonous') && defAtk > 0) {
        attacker.health = 0;
      }
      if (!attacker.silenced && attacker.keywords.includes('lifesteal')) {
        healHero(self, dmg);
      }
      if (!defender.silenced && defender.keywords.includes('lifesteal')) {
        healHero(opp, defAtk);
      }
      pushHistory(
        state,
        side,
        attacker.artImage,
        attacker.name,
        `Struck ${defender.name} for ${dmg} damage.`,
      );
    }
  }

  resolveDeaths(state);
  return state;
}

export function useHeroPower(
  input: MatchState,
  side: 'player' | 'enemy',
  target?: TargetChoice,
): MatchState {
  if (input.winner || input.turn !== side) return input;
  let state = cloneMatch(input);
  const { self, opp } = getSides(state, side);
  const hero = HERO_BY_ID[self.heroId];
  const power = POWER_BY_ID[hero?.powerId ?? 'lich_grasp'];
  if (!power || self.heroPowerUsed || self.mana < power.cost) return input;

  self.mana -= power.cost;
  self.heroPowerUsed = true;

  pushAnim(state, {
    type: 'power',
    side,
    powerId: power.id,
    targetType: target?.type,
    targetUid: target?.uid,
  });

  if (power.id === 'lich_grasp') {
    if (self.board.length < 7) {
      const ghoul = createTokenMinion(
        'Risen Ghoul',
        1,
        1,
        '/assets/extracted/art/cursed_footman.png',
        ['charge'],
        'Undead',
      );
      self.board.push(ghoul);
      pushAnim(state, {
        type: 'summon',
        side,
        uid: ghoul.uid,
        cardId: 'token_risen_ghoul',
        slotIndex: self.board.length - 1,
      });
    }
  } else if (power.id === 'vampire_chalice') {
    const chosen = target ?? { type: 'hero', side: side === 'player' ? 'enemy' : 'player' };
    if (chosen.type === 'hero') applyHeroDamage(opp, 1);
    else if (chosen.uid) {
      const m = opp.board.find((x) => x.uid === chosen.uid);
      if (m) m.health -= 1;
    }
    healHero(self, 2);
  } else if (power.id === 'blood_chalice') {
    applyHeroDamage(opp, 2);
    if (side === 'player') state.damageDealtPlayer += 2;
    applyHeroDamage(self, 1);
  } else if (power.id === 'death_knight_power') {
    const chosen = target ?? { type: 'hero', side: side === 'player' ? 'enemy' : 'player' };
    if (chosen.type === 'hero') applyHeroDamage(opp, 1);
    else if (chosen.uid) {
      const m = opp.board.find((x) => x.uid === chosen.uid);
      if (m) m.health -= 1;
    }
    self.armor += 1;
  } else if (power.id === 'briar_thorns') {
    self.armor += 1;
    if (!self.weapon) {
      self.weapon = {
        cardId: 'token_briar_claws',
        name: 'Briar Claws',
        attack: 2,
        durability: 1,
        maxDurability: 1,
        artImage: power.iconImage,
      };
    } else {
      self.weapon.attack += 1;
    }
  } else if (power.id === 'plague_vial') {
    const m = target?.uid ? opp.board.find((x) => x.uid === target.uid) : opp.board[0];
    if (m) {
      m.health -= 1;
      if (m.health <= 0) {
        state = drawCard(state, side);
      }
    } else {
      applyHeroDamage(opp, 1);
    }
  } else if (power.id === 'warlock_tap') {
    applyHeroDamage(self, 2);
    state = drawCard(state, side);
  } else if (power.id === 'mage_fireblast') {
    const chosen = target ?? { type: 'hero', side: side === 'player' ? 'enemy' : 'player' };
    if (chosen.type === 'hero') applyHeroDamage(opp, 1);
    else if (chosen.uid) {
      const m = opp.board.find((x) => x.uid === chosen.uid);
      if (m) m.health -= 1;
    }
  } else if (power.id === 'paladin_heal') {
    healHero(self, 2);
    if (self.board.length < 7) {
      const init = createTokenMinion(
        'Silver Initiate',
        1,
        1,
        '/assets/extracted/art/cursed_footman.png',
      );
      self.board.push(init);
    }
  } else if (power.id === 'warrior_armor') {
    self.armor += 3;
  }

  pushHistory(state, side, power.iconImage, power.name, power.description);
  resolveDeaths(state);
  return state;
}

export function endTurn(input: MatchState): MatchState {
  if (input.winner) return input;
  let state = cloneMatch(input);
  const currentSide = state.turn;
  const { self, opp } = getSides(state, currentSide);

  // End-of-turn triggers
  for (const m of self.board) {
    if (!m.silenced && m.cardId === 'plague_weaver' && opp.board.length > 0) {
      const victim = opp.board[0];
      victim.health -= 1;
      victim.selfPoisonous = true;
    }
    m.tempAttackBonus = 0;
  }
  resolveDeaths(state);
  if (state.winner) return state;

  // Switch turn
  const nextSide: 'player' | 'enemy' = currentSide === 'player' ? 'enemy' : 'player';
  state.turn = nextSide;
  if (nextSide === 'player') {
    state.turnNumber += 1;
  }

  const nextPlayer = getSides(state, nextSide).self;
  nextPlayer.maxMana = Math.min(10, nextPlayer.maxMana + 1);
  nextPlayer.mana = nextPlayer.maxMana;
  nextPlayer.heroPowerUsed = false;
  nextPlayer.heroAttackedThisTurn = false;
  for (const m of nextPlayer.board) {
    m.summonedThisTurn = false;
    m.attacksRemaining = 1;
  }

  state = drawCard(state, nextSide);
  return state;
}

export function runEnemyTurn(input: MatchState): MatchState {
  if (input.winner || input.turn !== 'enemy') return input;
  let state = cloneMatch(input);

  // 1. Play affordable cards greedily (highest cost first)
  let safety = 0;
  while (safety < 8 && !state.winner) {
    safety += 1;
    const playable = state.enemy.hand
      .map((hc) => ({ hc, card: CARD_BY_ID[hc.cardId] }))
      .filter((x) => x.card && canPlayCard(state, 'enemy', x.hc.uid))
      .sort((a, b) => b.card.cost - a.card.cost);

    if (playable.length === 0) break;
    const chosen = playable[0];
    const targets = getValidCardTargets(state, 'enemy', chosen.card);
    if (chosen.card.needsTarget && targets.length === 0) {
      // Skip unplayable targeted card
      break;
    }
    const target =
      targets.find((t) => t.type === 'minion') ??
      targets[0];
    state = playCard(state, 'enemy', chosen.hc.uid, target);
  }

  // 2. Use Hero Power if 2+ mana left
  if (!state.winner && !state.enemy.heroPowerUsed && state.enemy.mana >= 2) {
    const pTarget: TargetChoice =
      state.player.board.length > 0
        ? { type: 'minion', side: 'player', uid: state.player.board[0].uid }
        : { type: 'hero', side: 'player' };
    state = useHeroPower(state, 'enemy', pTarget);
  }

  // 3. Attack with ready minions
  let atkSafety = 0;
  while (atkSafety < 10 && !state.winner) {
    atkSafety += 1;
    const attacker = state.enemy.board.find(
      (m) => m.attacksRemaining > 0 && getEffectiveAttack(m, state.enemy.board) > 0,
    );
    if (!attacker) break;
    const targets = getValidAttackTargets(state, 'enemy', 'minion', attacker.uid);
    if (targets.length === 0) break;
    const heroTarget = targets.find((t) => t.type === 'hero');
    const chosenTarget = heroTarget ?? targets[0];
    state = attackTarget(state, 'enemy', 'minion', attacker.uid, chosenTarget);
  }

  // 4. Attack with enemy weapon if equipped
  if (!state.winner && state.enemy.weapon && !state.enemy.heroAttackedThisTurn) {
    const targets = getValidAttackTargets(state, 'enemy', 'hero');
    if (targets.length > 0) {
      const heroTarget = targets.find((t) => t.type === 'hero') ?? targets[0];
      state = attackTarget(state, 'enemy', 'hero', undefined, heroTarget);
    }
  }

  // 5. End enemy turn back to player
  if (!state.winner) {
    state = endTurn(state);
  }
  return state;
}

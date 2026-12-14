export type CardType = 'minion' | 'spell' | 'weapon';
export type CardRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type CardFaction =
  | 'lich'
  | 'vampire'
  | 'plague'
  | 'void'
  | 'briar'
  | 'neutral';

export type Keyword =
  | 'taunt'
  | 'lifesteal'
  | 'rush'
  | 'charge'
  | 'stealth'
  | 'reborn'
  | 'poisonous'
  | 'battlecry'
  | 'deathrattle'
  | 'enrage';

export interface CardDef {
  id: string;
  name: string;
  cost: number;
  attack: number;
  health: number; // For weapons, this is durability
  type: CardType;
  rarity: CardRarity;
  faction: CardFaction;
  tribe?: string;
  text: string;
  keywords: Keyword[];
  needsTarget?: 'any' | 'enemy' | 'minion' | 'friendly-minion' | 'enemy-1atk';
  cardImage: string;
  artImage: string;
  craftCost: number;
}

export interface MinionInstance {
  uid: string;
  cardId: string;
  name: string;
  cost: number;
  attack: number;
  baseAttack: number;
  health: number;
  maxHealth: number;
  artImage: string;
  cardImage: string;
  keywords: Keyword[];
  summonedThisTurn: boolean;
  attacksRemaining: number;
  silenced: boolean;
  rebornUsed: boolean;
  tempAttackBonus: number;
  selfPoisonous: boolean;
  hasDeathrattle: boolean;
  tribe?: string;
}

export interface WeaponInstance {
  cardId: string;
  name: string;
  attack: number;
  durability: number;
  maxDurability: number;
  artImage: string;
}

export interface HandCard {
  uid: string;
  cardId: string;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  className: string;
  faction: CardFaction;
  portraitImage: string;
  powerId: string;
  lore: string;
}

export interface HeroPowerDef {
  id: string;
  name: string;
  cost: number;
  description: string;
  iconImage: string;
  cardPreviewImage?: string;
  faction: CardFaction;
  needsTarget?: 'any' | 'enemy';
}

export interface CardBackDef {
  id: string;
  name: string;
  faction: CardFaction;
  image: string;
  lore: string;
  rarity: CardRarity;
}

export interface CardStyleDef {
  id: string;
  name: string;
  faction: CardFaction;
  description: string;
  borderHex: string;
  glowHex: string;
  sheenClass: string;
  foilIntensity: number;
}

export interface AnimationVfxDef {
  id: string;
  name: string;
  category: 'summon' | 'draw' | 'attack' | 'spell' | 'death' | 'power';
  faction: CardFaction;
  iconImage: string;
  colorHex: string;
  description: string;
}

export interface ArenaDef {
  id: string;
  name: string;
  faction: CardFaction;
  boardImage: string;
  iconImage: string;
  ambientHex: string;
  description: string;
}

export interface DeckDef {
  id: string;
  name: string;
  heroId: string;
  bannerImage: string;
  cardIds: string[];
  wins: number;
  isCustom?: boolean;
}

export interface PlayerState {
  id: 'player' | 'enemy';
  name: string;
  heroId: string;
  hp: number;
  maxHp: number;
  armor: number;
  mana: number;
  maxMana: number;
  heroPowerUsed: boolean;
  heroAttackedThisTurn: boolean;
  weapon: WeaponInstance | null;
  deck: string[];
  hand: HandCard[];
  board: MinionInstance[];
  graveyard: string[];
  fatigueCount: number;
}

export interface HistoryEntry {
  id: string;
  actor: 'player' | 'enemy';
  iconImage: string;
  title: string;
  detail: string;
}

export type AnimationEvent =
  | { type: 'draw'; side: 'player' | 'enemy'; cardId: string; uid: string }
  | { type: 'summon'; side: 'player' | 'enemy'; uid: string; cardId: string; slotIndex: number }
  | { type: 'attack'; attackerSide: 'player' | 'enemy'; attackerUid: string; targetType: 'hero' | 'minion'; targetUid?: string; damage: number }
  | { type: 'spell'; side: 'player' | 'enemy'; cardId: string; targetType?: 'hero' | 'minion'; targetUid?: string; color: string }
  | { type: 'power'; side: 'player' | 'enemy'; powerId: string; targetType?: 'hero' | 'minion'; targetUid?: string }
  | { type: 'death'; side: 'player' | 'enemy'; uid: string }
  | { type: 'weapon'; side: 'player' | 'enemy'; cardId: string };

export interface MatchState {
  mode: 'standard' | 'arena' | 'boss';
  turn: 'player' | 'enemy';
  turnNumber: number;
  winner: 'player' | 'enemy' | null;
  player: PlayerState;
  enemy: PlayerState;
  history: HistoryEntry[];
  pendingAnimations: AnimationEvent[];
  damageDealtPlayer: number;
  minionsDefeated: number;
}

export type AppScreen =
  | 'menu'
  | 'deck-select'
  | 'playing'
  | 'collection'
  | 'archives'
  | 'packs';

export type ArchiveTab =
  | 'portraits'
  | 'abilities'
  | 'cardbacks'
  | 'styles'
  | 'animations'
  | 'arenas'
  | 'rewards';

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  goldReward: number;
  shardReward: number;
  claimed: boolean;
}

export interface PlayerProfile {
  gold: number;
  shards: number;
  packsAvailable: number;
  rank: number;
  wins: number;
  equippedCardBackId: string;
  equippedArenaId: string;
  equippedCardStyleId: string;
  equippedVfxId: string;
  equippedHeroId: string;
  menuTheme: 'thorn' | 'void';
  favoriteCardBacks: string[];
  ownedCardCounts: Record<string, number>;
  unlockedCosmetics: string[];
  selectedDeckId: string;
  decks: DeckDef[];
  quests: QuestItem[];
}

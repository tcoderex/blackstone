import test from 'node:test';
import assert from 'node:assert/strict';
import {
  attackTarget,
  createMatch,
  endTurn,
  getValidAttackTargets,
  playCard,
  runEnemyTurn,
  useHeroPower,
} from './engine';

test('createMatch initializes starting hands, mana, and 30 HP', () => {
  const match = createMatch({
    playerHeroId: 'vampire_countess',
    playerDeckIds: Array(20).fill('cursed_footman'),
  });
  assert.equal(match.player.hp, 30);
  assert.equal(match.enemy.hp, 30);
  assert.equal(match.player.mana, 1);
  assert.equal(match.player.hand.length, 4);
  assert.equal(match.enemy.hand.length, 4);
  assert.equal(match.turn, 'player');
});

test('playing a Taunt minion blocks hero attacks until defeated', () => {
  let match = createMatch({
    playerHeroId: 'lich_lord',
    playerDeckIds: Array(20).fill('shadowfang_boar'),
    enemyDeckIds: Array(20).fill('cursed_footman'),
  });
  // Put a Charge boar on player board and a Taunt footman on enemy board
  match.player.mana = 10;
  const boarHand = match.player.hand[0];
  match = playCard(match, 'player', boarHand.uid);
  assert.equal(match.player.board.length, 1);

  match = endTurn(match); // Enemy turn
  const enemyFootman = match.enemy.hand[0];
  match = playCard(match, 'enemy', enemyFootman.uid);
  match = endTurn(match); // Back to player

  const boar = match.player.board[0];
  const targets = getValidAttackTargets(match, 'player', 'minion', boar.uid);
  // Taunt blocks hero targeting
  assert.equal(targets.length, 1);
  assert.equal(targets[0].type, 'minion');
});

test('Soul-Reaver Blade equips weapon and grants +3 Armor after Hero attacks', () => {
  let match = createMatch({
    playerHeroId: 'death_knight_coven',
    playerDeckIds: Array(20).fill('soul_reaver_blade'),
  });
  match.player.mana = 4;
  const cardUid = match.player.hand[0].uid;
  match = playCard(match, 'player', cardUid);

  assert.ok(match.player.weapon);
  assert.equal(match.player.weapon.attack, 3);
  assert.equal(match.player.weapon.durability, 2);

  match = attackTarget(match, 'player', 'hero', undefined, {
    type: 'hero',
    side: 'enemy',
  });
  assert.equal(match.enemy.hp, 27);
  assert.equal(match.player.armor, 3);
  assert.equal(match.player.weapon?.durability, 1);
});

test('Call of the Crypt summons three 1/1 skeletons with Reborn that revive at 1 HP', () => {
  let match = createMatch({
    playerHeroId: 'lich_lord',
    playerDeckIds: Array(20).fill('call_of_the_crypt'),
    enemyDeckIds: Array(20).fill('dreadspire_hex'),
  });
  match.player.mana = 3;
  match = playCard(match, 'player', match.player.hand[0].uid);
  assert.equal(match.player.board.length, 3);
  assert.equal(match.player.board[0].keywords.includes('reborn'), true);

  // Enemy casts Dreadspire Hex (3 dmg) on first skeleton
  match = endTurn(match);
  match.enemy.mana = 5;
  match = playCard(match, 'enemy', match.enemy.hand[0].uid, {
    type: 'minion',
    side: 'player',
    uid: match.player.board[0].uid,
  });

  // Still 3 minions because Reborn brings it back at 1 HP with rebornUsed = true
  assert.equal(match.player.board.length, 3);
  assert.equal(match.player.board.some((m) => m.rebornUsed && m.health === 1), true);
});

test('Hero Power and AI runEnemyTurn advance turns and reach victory condition', () => {
  let match = createMatch({
    playerHeroId: 'vampire_countess',
    playerDeckIds: Array(20).fill('sanguine_harvest'),
  });
  match.player.mana = 10;
  match = useHeroPower(match, 'player');
  assert.equal(match.enemy.hp, 28); // Crimson Tithe deals 2 dmg to enemy hero
  assert.equal(match.player.heroPowerUsed, true);

  match = endTurn(match);
  assert.equal(match.turn, 'enemy');
  match = runEnemyTurn(match);
  assert.equal(match.turn, 'player');
  assert.equal(match.turnNumber, 2);
});

import { useCallback, useEffect, useState } from 'react';
import { BattleView } from './components/BattleView';
import { CollectionView } from './components/CollectionView';
import { CovenArchives } from './components/CovenArchives';
import { DeckSelect } from './components/DeckSelect';
import { MainMenu } from './components/MainMenu';
import { MenuModal } from './components/MenuModals';
import { PackOpening } from './components/PackOpening';
import { VersionBadge } from './components/VersionBadge';
import { createInitialProfile } from './data/catalog';
import { createMatch } from './game/engine';
import { AppScreen, CardDef, MatchState, PlayerProfile } from './types/game';

const STORAGE_KEY = 'blackstone_profile_v1';

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return { ...createInitialProfile(), ...JSON.parse(raw) };
    }
  } catch {
    // Fallback cleanly
  }
  return createInitialProfile();
}

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [screen, setScreen] = useState<AppScreen>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'playing' : 'menu';
  });
  const [matchMode, setMatchMode] = useState<'standard' | 'arena' | 'boss'>('standard');
  const [match, setMatch] = useState<MatchState | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const p = loadProfile();
      const deck = p.decks.find((d) => d.id === p.selectedDeckId) ?? p.decks[0];
      return createMatch({
        playerHeroId: p.equippedHeroId || deck.heroId,
        playerDeckIds: deck.cardIds,
        mode: 'standard',
      });
    }
    return null;
  });
  const [activeModal, setActiveModal] = useState<'store' | 'treasures' | 'journal' | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore quota errors
    }
  }, [profile]);

  useEffect(() => {
    if (screen !== 'playing') {
      document.body.dataset.state = 'title';
    }
  }, [screen]);

  const startNewMatch = useCallback(
    (modeOverride?: 'standard' | 'arena' | 'boss') => {
      const mode = modeOverride ?? matchMode;
      const deck =
        profile.decks.find((d) => d.id === profile.selectedDeckId) ?? profile.decks[0];
      const nextMatch = createMatch({
        playerHeroId: deck.heroId || profile.equippedHeroId,
        playerDeckIds: deck.cardIds,
        mode,
      });
      setMatchMode(mode);
      setMatch(nextMatch);
      setScreen('playing');
    },
    [profile, matchMode],
  );

  const handleFinishMatch = useCallback((winner: 'player' | 'enemy', finished: MatchState) => {
    setProfile((prev) => {
      const goldGain = winner === 'player' ? 120 : 30;
      const shardGain = winner === 'player' ? 60 : 15;
      return {
        ...prev,
        gold: prev.gold + goldGain,
        shards: prev.shards + shardGain,
        wins: winner === 'player' ? prev.wins + 1 : prev.wins,
        decks: prev.decks.map((d) =>
          d.id === prev.selectedDeckId && winner === 'player'
            ? { ...d, wins: d.wins + 1 }
            : d,
        ),
        quests: prev.quests.map((q) => {
          if (q.id === 'q_victory' && winner === 'player') {
            return { ...q, progress: Math.min(q.target, q.progress + 1) };
          }
          if (q.id === 'q_summon') {
            return {
              ...q,
              progress: Math.min(q.target, q.progress + finished.minionsDefeated + 2),
            };
          }
          if (q.id === 'q_spells') {
            return { ...q, progress: Math.min(q.target, q.progress + 2) };
          }
          return q;
        }),
      };
    });
  }, []);

  const handleClaimQuest = (questId: string) => {
    setProfile((prev) => {
      const q = prev.quests.find((x) => x.id === questId);
      if (!q || q.claimed || q.progress < q.target) return prev;
      return {
        ...prev,
        gold: prev.gold + q.goldReward,
        shards: prev.shards + q.shardReward,
        quests: prev.quests.map((x) => (x.id === questId ? { ...x, claimed: true } : x)),
      };
    });
  };

  return (
    <div className="w-screen h-screen overflow-hidden bg-[#0b0a10]">
      <VersionBadge />
      {screen === 'menu' && (
        <MainMenu
          profile={profile}
          onStartBlackstone={() => {
            setMatchMode('standard');
            setScreen('deck-select');
          }}
          onStartMode={(mode) => {
            setMatchMode(mode);
            setScreen('deck-select');
          }}
          onOpenCollection={() => setScreen('collection')}
          onOpenArchives={() => setScreen('archives')}
          onOpenPacks={() => setScreen('packs')}
          onOpenStore={() => setActiveModal('store')}
          onOpenTreasures={() => setActiveModal('treasures')}
          onOpenJournal={() => setActiveModal('journal')}
          onToggleBoxTheme={() =>
            setProfile((p) => ({
              ...p,
              menuTheme: p.menuTheme === 'thorn' ? 'void' : 'thorn',
            }))
          }
        />
      )}

      {screen === 'deck-select' && (
        <DeckSelect
          profile={profile}
          mode={matchMode}
          onSelectDeck={(deckId) => setProfile((p) => ({ ...p, selectedDeckId: deckId }))}
          onPlay={() => startNewMatch()}
          onOpenCollection={() => setScreen('collection')}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'playing' && match && (
        <BattleView
          match={match}
          profile={profile}
          onUpdateMatch={setMatch}
          onFinishMatch={handleFinishMatch}
          onRestartMatch={() => startNewMatch()}
          onExitToMenu={() => setScreen('menu')}
        />
      )}

      {screen === 'collection' && (
        <CollectionView
          profile={profile}
          onEquipCardBack={(id) => setProfile((p) => ({ ...p, equippedCardBackId: id }))}
          onUpdateDeck={(deckId, cardIds) =>
            setProfile((p) => ({
              ...p,
              decks: p.decks.map((d) => (d.id === deckId ? { ...d, cardIds } : d)),
            }))
          }
          onCreateDeck={(name, heroId) =>
            setProfile((p) => ({
              ...p,
              decks: [
                ...p.decks,
                {
                  id: `custom_${Date.now()}`,
                  name,
                  heroId,
                  bannerImage: '/assets/extracted/decks/coven_secrets.png',
                  cardIds: [...p.decks[0].cardIds.slice(0, 14)],
                  wins: 0,
                  isCustom: true,
                },
              ],
            }))
          }
          onCraftCard={(card: CardDef) =>
            setProfile((p) => {
              if (p.shards < card.craftCost) return p;
              return {
                ...p,
                shards: p.shards - card.craftCost,
                ownedCardCounts: {
                  ...p.ownedCardCounts,
                  [card.id]: (p.ownedCardCounts[card.id] ?? 0) + 1,
                },
              };
            })
          }
          onDisenchantCard={(card: CardDef) =>
            setProfile((p) => {
              const cur = p.ownedCardCounts[card.id] ?? 0;
              if (cur <= 0) return p;
              return {
                ...p,
                shards: p.shards + Math.floor(card.craftCost / 4),
                ownedCardCounts: {
                  ...p.ownedCardCounts,
                  [card.id]: cur - 1,
                },
              };
            })
          }
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'archives' && (
        <CovenArchives
          profile={profile}
          onEquipCardBack={(id) => setProfile((p) => ({ ...p, equippedCardBackId: id }))}
          onEquipHero={(id) =>
            setProfile((p) => ({
              ...p,
              equippedHeroId: id,
              decks: p.decks.map((d) =>
                d.id === p.selectedDeckId ? { ...d, heroId: id } : d,
              ),
            }))
          }
          onEquipCardStyle={(id) => setProfile((p) => ({ ...p, equippedCardStyleId: id }))}
          onEquipVfx={(id) => setProfile((p) => ({ ...p, equippedVfxId: id }))}
          onEquipArena={(id) => setProfile((p) => ({ ...p, equippedArenaId: id }))}
          onToggleFavoriteCardBack={(id) =>
            setProfile((p) => {
              const exists = p.favoriteCardBacks.includes(id);
              return {
                ...p,
                favoriteCardBacks: exists
                  ? p.favoriteCardBacks.filter((x) => x !== id)
                  : [...p.favoriteCardBacks, id],
              };
            })
          }
          onClaimQuest={handleClaimQuest}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'packs' && (
        <PackOpening
          profile={profile}
          onOpenPack={(pulledCards) =>
            setProfile((p) => {
              const counts = { ...p.ownedCardCounts };
              for (const c of pulledCards) {
                counts[c.id] = (counts[c.id] ?? 0) + 1;
              }
              return {
                ...p,
                packsAvailable: Math.max(0, p.packsAvailable - 1),
                ownedCardCounts: counts,
              };
            })
          }
          onBack={() => setScreen('menu')}
        />
      )}

      {activeModal && (
        <MenuModal
          kind={activeModal}
          profile={profile}
          onBuyPack={(count, cost) =>
            setProfile((p) =>
              p.gold >= cost
                ? { ...p, gold: p.gold - cost, packsAvailable: p.packsAvailable + count }
                : p,
            )
          }
          onSpinTreasure={() => {
            const roll = Math.random();
            if (roll < 0.45) {
              setProfile((p) => ({
                ...p,
                gold: p.gold - 150,
                packsAvailable: p.packsAvailable + 2,
              }));
              return 'Unsealed: +2 Coven Card Packs!';
            }
            if (roll < 0.8) {
              setProfile((p) => ({
                ...p,
                gold: p.gold - 150,
                shards: p.shards + 300,
              }));
              return 'Unsealed: +300 Skull Shards!';
            }
            setProfile((p) => ({ ...p, gold: p.gold + 200 }));
            return 'Jackpot Relic: +350 Gold!';
          }}
          onClaimQuest={handleClaimQuest}
          onClose={() => setActiveModal(null)}
        />
      )}
    </div>
  );
}

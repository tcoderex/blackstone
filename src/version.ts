export interface VersionEntry {
  version: string;
  title: string;
  summary: string;
  changes: string[];
}

export const BLACKSTONE_VERSION = 'v0.4.0';

export const VERSION_HISTORY: VersionEntry[] = [
  {
    version: 'v0.4.0',
    title: 'Deck Select Tavern Frame & Void Dial Polish',
    summary:
      'Replaced the generic deck grid modal with a 100% faithful carved Tavern Deck Select board featuring sculpted faction pennants, live Hero Arch, Rank crest, and swirling PLAY orb.',
    changes: [
      'Rebuilt Deck Selection onto the carved tavern wood & crimson velvet frame with 3x3 sculpted faction banner plaques and glowing cyan active highlight',
      'Added live Hero Arch portrait, overlapping Hero Power medallion, Legend Rank diamond crest, Season Rewards chest, and clickable "?" deck list inspector',
      'Refined Void Corruption menu dial plaque coverage and bottom-right Gold coin visibility on the Main Menu',
    ],
  },
  {
    version: 'v0.3.0',
    title: 'Gothic Box Main Menu & Gradient Crest Rework',
    summary:
      'Replaced the generic menu overlay with a 100% faithful interactive Gothic Blackstone Box, sculpted dial buttons, native bottom dock emblems, and a top-left gradient version crest.',
    changes: [
      'Upgraded top-left Version Crest with gothic purple-crimson-gold gradient styling and build log',
      'Rebuilt Main Menu directly onto the carved Blackstone Box (Gothic Thorn & Void Corruption themes) with 4 sculpted metallic dial plaques',
      'Wired the 5 sculpted bottom dock emblems (Store, Cursed Treasures, Journal, Open Packs, Collection) and bottom-right Gold bar directly to live game state',
    ],
  },
  {
    version: 'v0.2.0',
    title: 'Battle Arena & Combat Feel Rework',
    summary:
      'Replaced flat board socket patches and basic targeting with seamless 3D stone pedestals, curved targeting arrows, 3D spell bolts, and floating combat numbers.',
    changes: [
      'Added top-left version crest with live rework changelog across all screens',
      'Reworked 3D arena board patching with seamless edge-sampled stone & sandstone blending plus 3D bronze hero pedestals and deck trays',
      'Added curved Hearthstone-style targeting arrow, 3D spell projectile trails, rune shockwaves, and floating damage/heal/armor callouts',
      'Added Turn Start calligraphic banner and refined End Turn medallion & deck counter alignment',
    ],
  },
  {
    version: 'v0.1.0',
    title: 'Initial Blackstone Release',
    summary:
      'Complete 3D WebGL tactical card game foundation with 26 cards, 10 heroes, 8 card backs, 5 arenas, Coven Archives, Collection & Deck Builder, and Pack Opening.',
    changes: [
      'Built Three.js 3D table arena with parabolic card flights, summoning portals, and pooled particle effects',
      'Implemented full Hearthstone-inspired combat rules (Taunt, Rush, Charge, Stealth, Reborn, Lifesteal, Poisonous, Weapons, Deathrattle)',
      'Added 7-tab Coven Archives customization showcase and 18-slot Collection deck builder',
    ],
  },
];

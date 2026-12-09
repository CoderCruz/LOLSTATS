import type { BinSpell, ChampBin } from './services/abilityCalc';

export interface Champion {
  id: string;
  name: string;
  partype?: string;
  image: {
    full: string;
  };
  stats: Record<string, number>;
  [key: string]: any;
}


export interface ChampionSpell {
  id: string;
  name: string;
  description: string;
  tooltip: string;
  maxrank: number;
  cooldown: number[];
  cost: number[];
  resource?: string;
  image: { full: string };
  bin?: BinSpell;
}

export interface ChampionAbilities {
  version: string;
  partype: string;
  passive: { name: string; description: string; image: { full: string } };
  spells: ChampionSpell[];
  bin: ChampBin;
}

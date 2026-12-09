import { growth } from './abilityCalc';

type StatItem = { stats: Record<string, number> };

export type StatRow = {
  key: string;
  label: string;
  value: number; // with items
  base: number; // at this level, without items
  unit?: '%';
};

// Champion stats at a level, with and without the given items.
// Data Dragon conventions: attackspeedperlevel is a percent, hpregen / mpregen are per 5 seconds,
// item FlatHPRegenMod is per second, and item crit / life steal / % move speed are fractions.
export const computeStatRows = (
  base: Record<string, number>,
  items: StatItem[],
  level: number,
  resourceName = 'Mana',
): StatRow[] => {
  const g = growth(level);
  const b = (key: string) => Number(base[key]) || 0;
  const atLevel = (key: string) => b(key) + b(`${key}perlevel`) * g;
  const sum = (key: string) => items.reduce((acc, item) => acc + (Number(item.stats[key]) || 0), 0);

  const asLevelBonus = (b('attackspeedperlevel') / 100) * g;
  const msBase = b('movespeed');
  const hasResource = b('mp') > 0 || sum('FlatMPPoolMod') > 0;

  const rows: (StatRow | false)[] = [
    { key: 'attackdamage', label: 'Attack Damage', base: atLevel('attackdamage'), value: atLevel('attackdamage') + sum('FlatPhysicalDamageMod') },
    { key: 'spelldamage', label: 'Ability Power', base: 0, value: sum('FlatMagicDamageMod') },
    {
      key: 'attackspeed',
      label: 'Attack Speed',
      base: b('attackspeed') * (1 + asLevelBonus),
      value: b('attackspeed') * (1 + asLevelBonus + sum('PercentAttackSpeedMod')),
    },
    { key: 'crit', label: 'Crit Chance', unit: '%', base: b('crit'), value: b('crit') + sum('FlatCritChanceMod') * 100 },
    { key: 'armor', label: 'Armor', base: atLevel('armor'), value: atLevel('armor') + sum('FlatArmorMod') },
    { key: 'spellblock', label: 'Magic Resist', base: atLevel('spellblock'), value: atLevel('spellblock') + sum('FlatSpellBlockMod') },
    { key: 'hp', label: 'Health', base: atLevel('hp'), value: atLevel('hp') + sum('FlatHPPoolMod') },
    hasResource && { key: 'mp', label: resourceName, base: atLevel('mp'), value: atLevel('mp') + sum('FlatMPPoolMod') },
    { key: 'hpregen', label: 'Health Regen /5s', base: atLevel('hpregen'), value: atLevel('hpregen') + sum('FlatHPRegenMod') * 5 },
    hasResource && { key: 'mpregen', label: `${resourceName} Regen /5s`, base: atLevel('mpregen'), value: atLevel('mpregen') },
    {
      key: 'movespeed',
      label: 'Move Speed',
      base: msBase,
      value: (msBase + sum('FlatMovementSpeedMod')) * (1 + sum('PercentMovementSpeedMod')),
    },
    { key: 'attackrange', label: 'Attack Range', base: b('attackrange'), value: b('attackrange') },
    sum('PercentLifeStealMod') > 0 && {
      key: 'lifesteal',
      label: 'Life Steal',
      unit: '%',
      base: 0,
      value: sum('PercentLifeStealMod') * 100,
    },
  ];
  return rows.filter((r): r is StatRow => Boolean(r));
};

export const GROWTH_LABELS: Record<string, string> = {
  hpperlevel: 'Health',
  mpperlevel: 'Mana',
  attackdamageperlevel: 'Attack Damage',
  attackspeedperlevel: 'Attack Speed %',
  armorperlevel: 'Armor',
  spellblockperlevel: 'Magic Resist',
  hpregenperlevel: 'Health Regen',
  mpregenperlevel: 'Mana Regen',
};

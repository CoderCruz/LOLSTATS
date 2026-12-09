// Evaluates League ability formulas from CommunityDragon's champion .bin.json data.
//
// Data Dragon spell tooltips only contain placeholders (e.g. "{{ totaldamage }}"), so the
// actual numbers come from the game's own spell data, where each spell has:
//   DataValues          – named per-rank arrays (index 1 = rank 1)
//   mSpellCalculations  – formulas built from parts (data values, stat ratios, level scaling, ...)
// Placeholder names match these keys case-insensitively.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type BinPart = { __type?: string; [key: string]: any };

export type BinSpell = {
  DataValues?: { name: string; values?: number[] }[];
  mSpellCalculations?: Record<string, BinPart>;
};

export type ChampBin = Record<string, any>;

export type ItemLike = {
  name: string;
  stats: Record<string, number>;
  description?: string;
  image: { full: string };
};

// ---------------------------------------------------------------------------
// Champion stat block
// ---------------------------------------------------------------------------

export type StatBlock = {
  ap: number;
  adBase: number;
  adBonus: number;
  armorBase: number;
  armorBonus: number;
  mrBase: number;
  mrBonus: number;
  hpBase: number;
  hpBonus: number;
  mpBase: number;
  mpBonus: number;
  asBase: number;
  asBonus: number; // fraction, 0.4 = +40%
  msBase: number;
  msFlat: number;
  msPercent: number;
  crit: number;
  lethality: number;
  range: number;
};

// Riot's per-level growth curve: stat = base + growth * (n - 1) * (0.7025 + 0.0175 * (n - 1))
export const growth = (level: number) => (level - 1) * (0.7025 + 0.0175 * (level - 1));

// Lethality isn't in Data Dragon's item stats object, only in the description text.
const lethalityOf = (item: ItemLike) => {
  const match = item.description?.match(/<attention>\s*(\d+(?:\.\d+)?)\s*<\/attention>\s*Lethality/i);
  return match ? Number(match[1]) : 0;
};

export const buildStatBlock = (base: Record<string, number>, items: ItemLike[], level: number): StatBlock => {
  const g = growth(level);
  const sum = (key: string) => items.reduce((acc, item) => acc + (Number(item.stats[key]) || 0), 0);
  const b = (key: string) => Number(base[key]) || 0;

  return {
    ap: sum('FlatMagicDamageMod'),
    adBase: b('attackdamage') + b('attackdamageperlevel') * g,
    adBonus: sum('FlatPhysicalDamageMod'),
    armorBase: b('armor') + b('armorperlevel') * g,
    armorBonus: sum('FlatArmorMod'),
    mrBase: b('spellblock') + b('spellblockperlevel') * g,
    mrBonus: sum('FlatSpellBlockMod'),
    hpBase: b('hp') + b('hpperlevel') * g,
    hpBonus: sum('FlatHPPoolMod'),
    mpBase: b('mp') + b('mpperlevel') * g,
    mpBonus: sum('FlatMPPoolMod'),
    asBase: b('attackspeed'),
    // Attack speed growth counts as bonus attack speed in game.
    asBonus: (b('attackspeedperlevel') / 100) * g + sum('PercentAttackSpeedMod'),
    msBase: b('movespeed'),
    msFlat: sum('FlatMovementSpeedMod'),
    msPercent: sum('PercentMovementSpeedMod'),
    crit: b('crit') + sum('FlatCritChanceMod'),
    lethality: items.reduce((acc, item) => acc + lethalityOf(item), 0),
    range: b('attackrange'),
  };
};

// mStatFormula: 0 = total, 1 = base, 2 = bonus
type Triple = [total: number, base: number, bonus: number];

const statTriple = (s: StatBlock, stat: number): Triple => {
  switch (stat) {
    case 0: return [s.ap, 0, s.ap];
    case 1: return [s.armorBase + s.armorBonus, s.armorBase, s.armorBonus];
    case 2: return [s.adBase + s.adBonus, s.adBase, s.adBonus];
    case 4: return [s.asBase * (1 + s.asBonus), s.asBase, s.asBonus];
    case 6: return [s.mrBase + s.mrBonus, s.mrBase, s.mrBonus];
    case 7: {
      const total = (s.msBase + s.msFlat) * (1 + s.msPercent);
      return [total, s.msBase, total - s.msBase];
    }
    case 8: return [s.crit, 0, s.crit];
    case 9: return [1.75, 1.75, 0]; // crit damage multiplier
    case 12:
    case 14: return [s.hpBase + s.hpBonus, s.hpBase, s.hpBonus];
    case 29: return [s.lethality, 0, s.lethality];
    case 31: return [s.range, s.range, 0];
    default: return [0, 0, 0];
  }
};

const statValue = (s: StatBlock, stat = 0, formula = 0) => statTriple(s, stat)[formula] ?? 0;

const STAT_NAMES: Record<number, string> = {
  0: 'AP', 1: 'Armor', 2: 'AD', 4: 'Attack Speed', 6: 'MR', 7: 'Move Speed',
  8: 'Crit Chance', 9: 'Crit Damage', 12: 'Max Health', 14: 'Health', 29: 'Lethality', 31: 'Attack Range',
};

// Tailwind classes for each scaling stat, roughly matching the in-game tooltip colours.
export const STAT_COLORS: Record<number, string> = {
  0: 'text-violet-300', 2: 'text-orange-300', 1: 'text-yellow-300', 6: 'text-cyan-300',
  12: 'text-green-300', 14: 'text-green-300', 29: 'text-orange-300',
};

const statLabel = (stat = 0, formula = 0) =>
  `${formula === 2 ? 'bonus ' : formula === 1 ? 'base ' : ''}${STAT_NAMES[stat] ?? 'stat'}`;

// ---------------------------------------------------------------------------
// Spell context + formula evaluation
// ---------------------------------------------------------------------------

export type SpellCtx = {
  spell: BinSpell;
  bin: ChampBin;
  rank: number;
  level: number;
};

const lowerKeyed = <T,>(obj: Record<string, T> = {}) =>
  Object.fromEntries(Object.entries(obj).map(([k, v]) => [k.toLowerCase(), v]));

const dataValue = (ctx: SpellCtx, name: string) => {
  const entry = ctx.spell.DataValues?.find(dv => dv.name?.toLowerCase() === name.toLowerCase());
  if (!entry) return 0;
  const values = entry.values ?? [];
  return values[Math.min(ctx.rank, values.length - 1)] ?? 0;
};

const findCalc = (ctx: SpellCtx, name: string) => lowerKeyed(ctx.spell.mSpellCalculations)[name.toLowerCase()];

const evalPart = (part: BinPart | undefined, ctx: SpellCtx, s: StatBlock, depth = 0): number => {
  if (!part || depth > 20) return 0;
  const sub = (p: BinPart | undefined) => evalPart(p, ctx, s, depth + 1);

  switch (part.__type) {
    case 'NamedDataValueCalculationPart':
      return dataValue(ctx, part.mDataValue);
    case 'NumberCalculationPart':
      return part.mNumber ?? 0;
    case 'StatByCoefficientCalculationPart':
      return (part.mCoefficient ?? 0) * statValue(s, part.mStat, part.mStatFormula);
    case 'StatByNamedDataValueCalculationPart':
      return dataValue(ctx, part.mDataValue) * statValue(s, part.mStat, part.mStatFormula);
    case 'StatBySubPartCalculationPart':
      return sub(part.mSubpart) * statValue(s, part.mStat, part.mStatFormula);
    case 'SumOfSubPartsCalculationPart':
      return (part.mSubparts ?? []).reduce((acc: number, p: BinPart) => acc + sub(p), 0);
    case 'ProductOfSubPartsCalculationPart':
      return sub(part.mPart1) * sub(part.mPart2);
    case 'ClampSubPartsCalculationPart': {
      const total = (part.mSubparts ?? []).reduce((acc: number, p: BinPart) => acc + sub(p), 0);
      return Math.min(part.mCeiling ?? Infinity, Math.max(part.mFloor ?? -Infinity, total));
    }
    case 'ByCharLevelInterpolationCalculationPart': {
      const start = part.mStartValue ?? 0;
      const end = part.mEndValue ?? 0;
      return start + ((end - start) * (ctx.level - 1)) / 17;
    }
    case 'ByCharLevelBreakpointsCalculationPart': {
      let value = part.mLevel1Value ?? 0;
      let perLevel = part.mInitialBonusPerLevel ?? 0;
      for (let lvl = 2; lvl <= ctx.level; lvl++) {
        const bp = (part.mBreakpoints ?? []).find((b: BinPart) => b.mLevel === lvl);
        if (bp) {
          value += bp.mAdditionalBonusAtThisLevel ?? 0;
          if (bp.mBonusPerLevelAtAndAfter !== undefined) perLevel = bp.mBonusPerLevelAtAndAfter;
        }
        value += perLevel;
      }
      return value;
    }
    case 'ByCharLevelFormulaCalculationPart': {
      const values: number[] = part.values ?? [];
      return values[Math.min(ctx.level - 1, values.length - 1)] ?? 0;
    }
    case 'AbilityResourceByCoefficientCalculationPart': {
      const total = s.mpBase + s.mpBonus;
      const value = part.mStatFormula === 2 ? s.mpBonus : part.mStatFormula === 1 ? s.mpBase : total;
      return (part.mCoefficient ?? 0) * value;
    }
    case 'CooldownMultiplierCalculationPart':
      return 1;
    case '{f3cbe7b2}': // reference to another calculation in the same spell
      return evalCalc(findCalc(ctx, part.mSpellCalculationKey ?? ''), ctx, s, depth + 1);
    case '{ee18a47b}': { // level interpolation between two data values
      const start = dataValue(ctx, part.StartDataValue ?? '');
      const end = dataValue(ctx, part.EndDataValue ?? '');
      return start + ((end - start) * (ctx.level - 1)) / 17;
    }
    default:
      // Buff stacks, effect slots and other runtime-only values: treated as 0.
      return 0;
  }
};

const evalCalc = (calc: BinPart | undefined, ctx: SpellCtx, s: StatBlock, depth = 0): number => {
  if (!calc || depth > 20) return 0;
  switch (calc.__type) {
    case 'GameCalculation': {
      const total = (calc.mFormulaParts ?? []).reduce((acc: number, p: BinPart) => acc + evalPart(p, ctx, s, depth + 1), 0);
      return calc.mMultiplier ? total * evalPart(calc.mMultiplier, ctx, s, depth + 1) : total;
    }
    case 'GameCalculationModified':
      return (
        evalCalc(findCalc(ctx, calc.mModifiedGameCalculation ?? ''), ctx, s, depth + 1) *
        evalPart(calc.mMultiplier, ctx, s, depth + 1)
      );
    case 'GameCalculationConditional':
      return evalCalc(findCalc(ctx, calc.mDefaultGameCalculation ?? ''), ctx, s, depth + 1);
    default:
      return 0;
  }
};

const isPercent = (calc: BinPart | undefined, ctx: SpellCtx, depth = 0): boolean => {
  if (!calc || depth > 10) return false;
  if (calc.mDisplayAsPercent) return true;
  if (calc.__type === 'GameCalculationModified') return isPercent(findCalc(ctx, calc.mModifiedGameCalculation ?? ''), ctx, depth + 1);
  if (calc.__type === 'GameCalculationConditional') return isPercent(findCalc(ctx, calc.mDefaultGameCalculation ?? ''), ctx, depth + 1);
  return false;
};

// ---------------------------------------------------------------------------
// Tooltip placeholders
// ---------------------------------------------------------------------------

export type ResolvedValue = {
  value: number;
  fromItems: number;
  percent: boolean;
  calcName?: string; // set when this is a formula (vs a raw data value)
};

const findSpellByScriptName = (bin: ChampBin, name: string): BinSpell | undefined => {
  const lower = name.toLowerCase();
  for (const [key, obj] of Object.entries(bin)) {
    if (obj?.__type !== 'SpellObject') continue;
    const script = (obj.mScriptName ?? key.split('/').pop() ?? '').toLowerCase();
    if (script === lower) return obj.mSpell;
  }
  return undefined;
};

// Resolves "{{ name }}", "{{ name*100 }}" and "{{ Spell.OtherSpell:name }}".
// Returns null when the placeholder can't be resolved from the data.
export const resolvePlaceholder = (
  raw: string,
  ctx: SpellCtx,
  withItems: StatBlock,
  withoutItems: StatBlock,
): ResolvedValue | null => {
  let expr = raw.trim();
  let multiplier = 1;
  const mult = expr.match(/^(.*?)\s*\*\s*(-?\d+(?:\.\d+)?)$/);
  if (mult) {
    expr = mult[1];
    multiplier = Number(mult[2]);
  }

  let target = ctx;
  const crossRef = expr.match(/^spell\.([^:]+):(.+)$/i);
  if (crossRef) {
    const other = findSpellByScriptName(ctx.bin, crossRef[1]);
    if (!other) return null;
    target = { ...ctx, spell: other };
    expr = crossRef[2];
  }

  const calc = findCalc(target, expr);
  if (calc) {
    const percent = isPercent(calc, target) && multiplier === 1;
    const scale = multiplier * (percent ? 100 : 1);
    const full = evalCalc(calc, target, withItems) * scale;
    const bare = evalCalc(calc, target, withoutItems) * scale;
    return { value: full, fromItems: full - bare, percent, calcName: crossRef ? undefined : expr };
  }

  const hasDataValue = target.spell.DataValues?.some(dv => dv.name?.toLowerCase() === expr.toLowerCase());
  if (hasDataValue) return { value: dataValue(target, expr) * multiplier, fromItems: 0, percent: false };

  return null;
};

// ---------------------------------------------------------------------------
// Scaling breakdown ("80 + 100% AP")
// ---------------------------------------------------------------------------

export type Term =
  | { kind: 'base'; value: number }
  | { kind: 'stat'; label: string; stat: number; value: number; fromItems: number }
  | { kind: 'other'; value: number; fromItems: number };

export type Breakdown = {
  name: string;
  total: number;
  fromItems: number;
  percent: boolean;
  terms: Term[];
  multiplier: number;
  perItem: { item: ItemLike; delta: number }[];
};

const pct = (n: number) => `${Number((n * 100).toFixed(1))}%`;

const containsStat = (part: BinPart | undefined): boolean => {
  if (!part || typeof part !== 'object') return false;
  if (part.__type?.startsWith('Stat') || part.__type === 'AbilityResourceByCoefficientCalculationPart') return true;
  return Object.values(part).some(v =>
    Array.isArray(v) ? v.some(x => containsStat(x)) : typeof v === 'object' && containsStat(v),
  );
};

const flattenParts = (parts: BinPart[]): BinPart[] =>
  parts.flatMap(p => (p.__type === 'SumOfSubPartsCalculationPart' ? flattenParts(p.mSubparts ?? []) : [p]));

// Follows GameCalculationModified / Conditional down to the underlying GameCalculation,
// accumulating any multipliers on the way.
const rootCalc = (calc: BinPart | undefined, ctx: SpellCtx, s: StatBlock, depth = 0): { calc?: BinPart; multiplier: number } => {
  if (!calc || depth > 10) return { multiplier: 1 };
  if (calc.__type === 'GameCalculation') {
    return { calc, multiplier: calc.mMultiplier ? evalPart(calc.mMultiplier, ctx, s) : 1 };
  }
  if (calc.__type === 'GameCalculationModified') {
    const inner = rootCalc(findCalc(ctx, calc.mModifiedGameCalculation ?? ''), ctx, s, depth + 1);
    return { calc: inner.calc, multiplier: inner.multiplier * evalPart(calc.mMultiplier, ctx, s) };
  }
  if (calc.__type === 'GameCalculationConditional') {
    return rootCalc(findCalc(ctx, calc.mDefaultGameCalculation ?? ''), ctx, s, depth + 1);
  }
  return { multiplier: 1 };
};

const humanize = (name: string) =>
  name
    .replace(/^calc_?/i, '')
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\bTT\b|\bTooltip\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, c => c.toUpperCase());

// Only calculations whose value depends on stats get a breakdown.
export const breakdownFor = (
  calcName: string,
  ctx: SpellCtx,
  base: Record<string, number>,
  items: ItemLike[],
): Breakdown | null => {
  const calc = findCalc(ctx, calcName);
  if (!calc) return null;
  const { calc: root, multiplier } = rootCalc(calc, ctx, buildStatBlock(base, items, ctx.level));
  if (!root || !containsStat(root)) return null;

  const withItems = buildStatBlock(base, items, ctx.level);
  const withoutItems = buildStatBlock(base, [], ctx.level);
  const percent = isPercent(calc, ctx);
  const scale = percent ? 100 : 1;

  let baseValue = 0;
  const terms: Term[] = [];
  for (const part of flattenParts(root.mFormulaParts ?? [])) {
    const full = evalPart(part, ctx, withItems) * multiplier * scale;
    const bare = evalPart(part, ctx, withoutItems) * multiplier * scale;
    if (!containsStat(part)) {
      baseValue += full;
      continue;
    }
    const t = part.__type;
    if (t === 'StatByCoefficientCalculationPart' || t === 'StatByNamedDataValueCalculationPart' || t === 'StatBySubPartCalculationPart') {
      const ratio =
        t === 'StatByCoefficientCalculationPart'
          ? part.mCoefficient ?? 0
          : t === 'StatByNamedDataValueCalculationPart'
            ? dataValue(ctx, part.mDataValue)
            : evalPart(part.mSubpart, ctx, withItems);
      const stat = part.mStat ?? 0;
      terms.push({
        kind: 'stat',
        stat,
        label: `${pct(ratio * multiplier)} ${statLabel(stat, part.mStatFormula ?? 0)}`,
        value: full,
        fromItems: full - bare,
      });
    } else {
      terms.push({ kind: 'other', value: full, fromItems: full - bare });
    }
  }
  if (baseValue !== 0 || terms.length === 0) terms.unshift({ kind: 'base', value: baseValue });

  const total = evalCalc(calc, ctx, withItems) * scale;
  const bareTotal = evalCalc(calc, ctx, withoutItems) * scale;

  // Marginal contribution of each item: total with the full build minus total without that item.
  const perItem = items
    .map(item => {
      const others = items.filter(i => i !== item);
      const delta = total - evalCalc(calc, ctx, buildStatBlock(base, others, ctx.level)) * scale;
      return { item, delta };
    })
    .filter(x => Math.abs(x.delta) >= 0.05);

  // Keep the game's original casing ("TotalDamage") so the label can be split into words.
  const originalName =
    Object.keys(ctx.spell.mSpellCalculations ?? {}).find(k => k.toLowerCase() === calcName.toLowerCase()) ?? calcName;

  return {
    name: humanize(originalName),
    total,
    fromItems: total - bareTotal,
    percent,
    terms,
    multiplier,
    perItem,
  };
};

export const formatNumber = (n: number) => {
  const abs = Math.abs(n);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return String(Number(n.toFixed(digits)));
};

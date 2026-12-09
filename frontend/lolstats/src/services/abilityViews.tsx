import { ItemDelta, Resolver } from '../components/RichText';
import { ChampionAbilities, ChampionSpell } from '../types';
import {
  Breakdown,
  ItemLike,
  SpellCtx,
  breakdownFor,
  buildStatBlock,
  formatNumber,
  resolvePlaceholder,
} from './abilityCalc';

export const KEYS = ['Q', 'W', 'E', 'R'];

// Everything the bar and the detail views need for one Q/W/E/R ability at its current rank.
export type AbilityView = {
  spell: ChampionSpell;
  slot: string;
  rank: number;
  resolve: Resolver;
  breakdowns: Breakdown[];
};

export const computeAbilityViews = (
  data: ChampionAbilities | null,
  ranks: number[],
  level: number,
  baseStats: Record<string, number>,
  items: ItemLike[],
): AbilityView[] => {
    if (!data) return [];
    const withItems = buildStatBlock(baseStats, items, level);
    const withoutItems = buildStatBlock(baseStats, [], level);

    return data.spells.map((spell, i) => {
      const rank = Math.min(ranks[i] ?? 1, spell.maxrank);
      const ctx: SpellCtx | null = spell.bin ? { spell: spell.bin, bin: data.bin, rank, level } : null;

      const resolve: Resolver = expr => {
        const lower = expr.toLowerCase();
        if (lower === 'spellmodifierdescriptionappend') return null;
        if (lower === 'abilityresourcename') return data.partype;
        if (lower === 'cost') return spell.cost[rank - 1] ?? spell.cost[0] ?? '?';
        const resolved = ctx && resolvePlaceholder(expr, ctx, withItems, withoutItems);
        if (!resolved) return <span className="text-stone-500">?</span>;
        return (
          <span className="font-semibold text-stone-100">
            {formatNumber(resolved.value)}
            {resolved.percent ? '%' : ''}
            <ItemDelta value={resolved.fromItems} percent={resolved.percent} />
          </span>
        );
      };

      // One breakdown per stat-scaling calculation referenced by the tooltip.
      const names = new Set<string>();
      for (const m of spell.tooltip.matchAll(/\{\{\s*([^{}]*?)\s*\}\}/g)) {
        const expr = m[1].replace(/\s*\*.*$/, '');
        if (!expr.includes(':')) names.add(expr.toLowerCase());
      }
      const breakdowns = ctx
        ? [...names].map(name => breakdownFor(name, ctx, baseStats, items)).filter((b): b is Breakdown => b !== null)
        : [];

      return { spell, slot: KEYS[i], rank, resolve, breakdowns };
    });
};

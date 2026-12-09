import { ReactNode, useState } from 'react';
import { BottomSheet, FloatingPanel } from './ItemTooltip';
import { useCanHover } from '../hooks/useCanHover';
import GameImage from './GameImage';
import { RichText, ItemDelta } from './RichText';
import { AbilityComparison } from './BuildCompare';
import { ChampionAbilities } from '../types';
import { Breakdown, STAT_COLORS, formatNumber } from '../services/abilityCalc';
import { AbilityView, KEYS } from '../services/abilityViews';
import { BUILD_THEME } from '../services/buildTheme';

const BreakdownRow = ({ row }: { row: Breakdown }) => {
  const unit = row.percent ? '%' : '';
  return (
    <li className="py-1.5 border-t border-stone-800 first:border-t-0">
      <div className="flex flex-wrap items-baseline gap-x-1.5 text-xs sm:text-sm">
        <span className="text-stone-400">{row.name}</span>
        <span className="font-semibold text-stone-100">
          {formatNumber(row.total)}
          {unit}
        </span>
        <ItemDelta value={row.fromItems} percent={row.percent} />
        <span className="text-stone-500">=</span>
        {row.terms.map((term, i) => (
          <span key={i} className="whitespace-nowrap">
            {i > 0 && <span className="text-stone-500 mr-1.5">+</span>}
            {term.kind === 'base' ? (
              <span className="text-stone-300">
                {formatNumber(term.value)}
                {unit}
              </span>
            ) : (
              <span className={term.kind === 'stat' ? STAT_COLORS[term.stat] ?? 'text-stone-200' : 'text-stone-200'}>
                {term.kind === 'stat' ? term.label : 'scaling'}
                <span
                  className={`ml-1 rounded px-1 ${
                    Math.abs(term.fromItems) >= 0.05 ? 'bg-green-950 text-green-400' : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {formatNumber(term.value)}
                  {unit}
                </span>
              </span>
            )}
          </span>
        ))}
      </div>
      {row.perItem.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-1">
          {row.perItem.map(({ item, delta }) => (
            <span
              key={item.name}
              title={item.name}
              className="flex items-center gap-1 rounded bg-stone-800 pr-1.5 text-xs text-green-400"
            >
              <GameImage kind="item" file={item.image.full} alt={item.name} className="w-5 h-5 rounded-l text-[10px]" />
              {delta > 0 ? '+' : ''}
              {formatNumber(delta)}
              {unit}
            </span>
          ))}
        </div>
      )}
    </li>
  );
};

const KeyBadge = ({ slot }: { slot: string }) => (
  <span className="absolute -bottom-1 -right-1 rounded bg-gray-950 border border-stone-700 px-1 text-[10px] font-bold leading-4 text-stone-200">
    {slot}
  </span>
);

const RankButtons = ({ view, onRank }: { view: AbilityView; onRank: (rank: number) => void }) => (
  <div className="flex gap-1.5" role="group" aria-label={`${view.spell.name} rank`}>
    {Array.from({ length: view.spell.maxrank }, (_, i) => i + 1).map(r => (
      <button
        key={r}
        type="button"
        onClick={() => onRank(r)}
        aria-pressed={r === view.rank}
        aria-label={`Rank ${r}`}
        className={`w-9 h-9 rounded-md text-sm font-semibold ${
          r <= view.rank ? 'bg-amber-500 text-gray-950' : 'bg-stone-800 text-stone-400 active:bg-stone-700'
        }`}
      >
        {r}
      </button>
    ))}
  </div>
);

// Full description + scaling breakdown, shown in the hover panel (desktop) or bottom sheet (touch).
const AbilityDetails = ({
  view,
  rankControl,
  extra,
}: {
  view: AbilityView;
  rankControl?: ReactNode;
  extra?: ReactNode;
}) => {
  const { spell, slot, rank, resolve, breakdowns } = view;
  const cooldown = spell.cooldown[rank - 1];
  const cost = spell.cost[rank - 1];

  return (
    <>
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          <GameImage kind="spell" file={spell.image.full} alt="" className="w-11 h-11 rounded border border-stone-700" />
          <KeyBadge slot={slot} />
        </div>
        <div className="min-w-0">
          <div className="font-semibold text-stone-100 leading-tight">{spell.name}</div>
          <div className="text-xs text-stone-400">
            Rank {rank}/{spell.maxrank}
            {cooldown !== undefined && <> · {formatNumber(cooldown)}s cooldown</>}
            {spell.resource && (cost || !spell.resource.includes('{{ cost }}')) && (
              <>
                {' · '}
                <RichText html={spell.resource} resolve={resolve} />
              </>
            )}
          </div>
        </div>
      </div>
      {rankControl && <div className="mt-3">{rankControl}</div>}
      <p className="mt-2 leading-snug">
        <RichText html={spell.tooltip} resolve={resolve} />
      </p>
      {breakdowns.length > 0 && (
        <ul className="mt-2 rounded bg-gray-950/60 px-2 py-0.5">
          {breakdowns.map((row, i) => (
            <BreakdownRow key={i} row={row} />
          ))}
        </ul>
      )}
      {extra}
    </>
  );
};

const PassiveDetails = ({ data }: { data: ChampionAbilities }) => (
  <>
    <div className="flex items-center gap-3">
      <div className="relative shrink-0">
        <GameImage kind="passive" file={data.passive.image.full} alt="" className="w-11 h-11 rounded border border-stone-700" />
        <KeyBadge slot="P" />
      </div>
      <div>
        <div className="font-semibold text-stone-100 leading-tight">{data.passive.name}</div>
        <div className="text-xs text-stone-400">Passive</div>
      </div>
    </div>
    <p className="mt-2 leading-snug">
      <RichText html={data.passive.description} />
    </p>
  </>
);

type Open = { index: number | 'P'; x?: number; y?: number };

const headlineText = (row?: Breakdown) => (row ? `${formatNumber(row.total)}${row.percent ? '%' : ''}` : '–');

interface AbilityBarProps {
  data: ChampionAbilities | null;
  loading: boolean;
  onRetry: () => void;
  // Ability views per build: one entry normally, two when comparing (A, B).
  viewsByBuild: AbilityView[][];
  active: number;
  onRank: (index: number, rank: number) => void;
}

// Compact row of P/Q/W/E/R tiles. Each tile shows its rank and headline number;
// details appear on hover (mouse) or in a bottom sheet (touch).
const AbilityBar = ({ data, loading, onRetry, viewsByBuild, active, onRank }: AbilityBarProps) => {
  const [open, setOpen] = useState<Open | null>(null);
  const canHover = useCanHover();
  const comparing = viewsByBuild.length > 1;
  const views = viewsByBuild[active] ?? [];

  const stepRank = (i: number, delta: number) => {
    const max = views[i].spell.maxrank;
    onRank(i, Math.min(max, Math.max(1, views[i].rank + delta)));
  };

  if (loading) {
    return (
      <div className="flex gap-2" aria-label="Loading abilities">
        {KEYS.concat('P').map(k => (
          <div key={k} className="flex-1 max-w-16 aspect-[4/5] rounded-md bg-stone-900 animate-pulse" />
        ))}
      </div>
    );
  }
  if (!data) {
    return (
      <p className="flex items-center gap-3 text-sm text-stone-400">
        Couldn't load abilities.
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-stone-800 px-3 py-1.5 font-semibold text-stone-200 hover:bg-stone-700 active:bg-stone-700"
        >
          Retry
        </button>
      </p>
    );
  }

  const hoverHandlers = (index: number | 'P') =>
    canHover
      ? {
          onMouseEnter: (e: React.MouseEvent) => setOpen({ index, x: e.clientX, y: e.clientY }),
          onMouseMove: (e: React.MouseEvent) => setOpen({ index, x: e.clientX, y: e.clientY }),
          onMouseLeave: () => setOpen(null),
        }
      : {};

  const tileClass =
    'relative flex-1 min-w-0 max-w-16 flex flex-col items-center gap-1 rounded-md bg-stone-900 border border-stone-800 p-1.5 hover:border-stone-600 cursor-pointer focus-visible:outline-2 focus-visible:outline-stone-300';

  const openIndex = typeof open?.index === 'number' ? open.index : undefined;
  const openView = openIndex !== undefined ? views[openIndex] : undefined;
  const theme = BUILD_THEME[active];
  const details =
    open &&
    (open.index === 'P' ? (
      <PassiveDetails data={data} />
    ) : (
      openView && (
        <AbilityDetails
          view={openView}
          rankControl={!canHover && <RankButtons view={openView} onRank={r => onRank(openIndex!, r)} />}
          extra={
            comparing && (
              <div className="mt-3 border-t border-stone-700 pt-2">
                <p className="mb-1.5 text-xs text-stone-400">
                  Numbers above are for <span className={`font-semibold ${theme.text}`}>Build {theme.name}</span>. Both builds:
                </p>
                <AbilityComparison views={[viewsByBuild[0], viewsByBuild[1]]} only={openIndex} />
              </div>
            )
          }
        />
      )
    ));

  return (
    <>
      <div className="flex gap-1.5 sm:gap-2">
        <button
          type="button"
          aria-label={`Passive: ${data.passive.name}`}
          className={tileClass}
          onClick={() => !canHover && setOpen({ index: 'P' })}
          {...hoverHandlers('P')}
        >
          <GameImage kind="passive" file={data.passive.image.full} alt="" className="w-full aspect-square rounded" />
          <span className="text-[10px] font-bold text-stone-400 leading-none">P</span>
        </button>

        {views.map((view, i) => {
          const headline = view.breakdowns[0];
          return (
            <button
              type="button"
              key={view.spell.id}
              aria-label={`${view.slot}: ${view.spell.name}, rank ${view.rank}`}
              className={tileClass}
              onClick={() => (canHover ? stepRank(i, view.rank >= view.spell.maxrank ? 1 - view.rank : 1) : setOpen({ index: i }))}
              onContextMenu={e => {
                if (!canHover) return;
                e.preventDefault();
                stepRank(i, -1);
              }}
              {...hoverHandlers(i)}
            >
              <div className="relative w-full">
                <GameImage kind="spell" file={view.spell.image.full} alt="" className="w-full aspect-square rounded" />
                <span className="absolute top-0 left-0 rounded-br rounded-tl bg-gray-950/85 px-1 text-[10px] font-bold leading-4 text-stone-100">
                  {view.slot}
                </span>
              </div>
              <div className="flex gap-0.5 w-full" aria-hidden="true">
                {Array.from({ length: view.spell.maxrank }, (_, r) => (
                  <span key={r} className={`h-1 flex-1 rounded-full ${r < view.rank ? 'bg-amber-500' : 'bg-stone-700'}`} />
                ))}
              </div>
              {comparing ? (
                // A over B, each in its build colour; the higher one is bold.
                [0, 1].map(b => {
                  const row = viewsByBuild[b][i]?.breakdowns[0];
                  const otherRow = viewsByBuild[1 - b][i]?.breakdowns[0];
                  const leads = row && otherRow && row.total > otherRow.total + 0.0005;
                  return (
                    <span
                      key={b}
                      className={`text-[11px] sm:text-xs leading-none tabular-nums ${BUILD_THEME[b].text} ${leads ? 'font-bold' : 'opacity-80'}`}
                    >
                      {headlineText(row)}
                    </span>
                  );
                })
              ) : (
                <>
                  <span className="text-[11px] sm:text-xs font-semibold leading-none text-stone-100 tabular-nums">
                    {headlineText(headline)}
                  </span>
                  <span className="text-[10px] leading-none text-green-400 tabular-nums h-2.5">
                    {headline && Math.abs(headline.fromItems) >= 0.5 ? `+${formatNumber(headline.fromItems)}` : ''}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {canHover && open?.x !== undefined && details && (
        <FloatingPanel x={open.x} y={open.y ?? 0} width={380}>
          {details}
          {open.index !== 'P' && (
            <p className="mt-2 border-t border-stone-700 pt-2 text-xs text-stone-500">Click to rank up, right-click to rank down</p>
          )}
        </FloatingPanel>
      )}

      {!canHover && open && details && (
        <BottomSheet label={open.index === 'P' ? data.passive.name : openView?.spell.name ?? 'Ability'} onClose={() => setOpen(null)}>
          {details}
        </BottomSheet>
      )}
    </>
  );
};

export default AbilityBar;

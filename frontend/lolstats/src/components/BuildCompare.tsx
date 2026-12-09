import { ReactNode } from 'react';
import GameImage from './GameImage';
import { ItemType } from './ItemTooltip';
import { BUILD_THEME, buildGold } from '../services/buildTheme';
import { StatRow } from '../services/champStats';
import { AbilityView } from '../services/abilityViews';
import { formatNumber } from '../services/abilityCalc';

type Slots = (ItemType | null)[];

const fmt = (n: number) => formatNumber(n);

const isTie = (a: number, b: number) => {
  const larger = Math.max(Math.abs(a), Math.abs(b));
  return larger === 0 || Math.abs(a - b) / larger < 0.0005;
};

// One value compared across both builds. The bar grows from the centre toward the leading build,
// like the team gold lead on the in-game scoreboard. Its length is the lead relative to the larger
// value at 2x scale (a 50%+ lead fills the half), so small but real leads stay readable.
export const LeadRow = ({ label, a, b, unit = '' }: { label: ReactNode; a: number; b: number; unit?: string }) => {
  const diff = a - b;
  const larger = Math.max(Math.abs(a), Math.abs(b));
  const even = isTie(a, b);
  const leader = even ? null : diff > 0 ? 0 : 1;
  const lead = even ? 0 : Math.min(1, Math.max(0.05, (2 * Math.abs(diff)) / larger));

  const valueClass = (i: 0 | 1) =>
    `w-12 shrink-0 text-sm tabular-nums ${i === 0 ? 'text-right' : ''} ${
      leader === i ? `font-semibold ${BUILD_THEME[i].text}` : 'text-stone-400'
    }`;

  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-[11px] leading-tight">
        <span className="truncate text-stone-400">{label}</span>
        {leader !== null && (
          <span className={`shrink-0 font-semibold tabular-nums ${BUILD_THEME[leader].text}`}>
            {BUILD_THEME[leader].name} +{fmt(Math.abs(diff))}
            {unit}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <span className={valueClass(0)}>
          {fmt(a)}
          {unit}
        </span>
        <div className="relative h-1.5 flex-1 rounded-full bg-stone-800" aria-hidden="true">
          {leader !== null && (
            <span
              className={`absolute inset-y-0 ${leader === 0 ? 'rounded-l-full' : 'rounded-r-full'} ${BUILD_THEME[leader].bar} motion-safe:transition-[width] motion-safe:duration-300`}
              style={leader === 0 ? { right: '50%', width: `${lead * 50}%` } : { left: '50%', width: `${lead * 50}%` }}
            />
          )}
          <span className="absolute -inset-y-1 left-1/2 w-px -translate-x-1/2 bg-stone-500" />
        </div>
        <span className={valueClass(1)}>
          {fmt(b)}
          {unit}
        </span>
      </div>
    </div>
  );
};

const CloseIcon = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
    <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
  </svg>
);

const CompareIcon = () => (
  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
    <path d="M2 5h10m0 0L9.5 2.5M12 5L9.5 7.5M14 11H4m0 0l2.5-2.5M4 11l2.5 2.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CompareButton = ({ onClick, label = 'Compare builds' }: { onClick: () => void; label?: string }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center gap-1.5 rounded-md border border-stone-700 px-2.5 py-1.5 text-xs font-semibold text-stone-200 hover:border-stone-500 active:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-300"
  >
    <CompareIcon />
    {label}
  </button>
);

// Pick which build the item picker edits. `compact` drops the mini item icons (phone bottom bar).
export const BuildTabs = ({
  builds,
  active,
  onSelect,
  onStop,
  compact = false,
}: {
  builds: Slots[];
  active: number;
  onSelect: (index: number) => void;
  onStop: () => void;
  compact?: boolean;
}) => (
  <div className="flex items-stretch gap-1.5">
    <div role="tablist" aria-label="Builds" className="flex flex-1 min-w-0 gap-1.5">
      {builds.map((slots, i) => {
        const theme = BUILD_THEME[i];
        const selected = i === active;
        return (
          <button
            key={theme.name}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-label={`Build ${theme.name}, ${slots.filter(Boolean).length} items, ${buildGold(slots)} gold`}
            onClick={() => onSelect(i)}
            className={`flex flex-1 min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-300 ${
              selected ? theme.selected : 'border-stone-800 bg-stone-900 hover:border-stone-600'
            }`}
          >
            <span className={`grid h-5 w-5 shrink-0 place-items-center rounded text-[11px] font-bold ${theme.chip}`}>{theme.name}</span>
            {!compact && (
              <span className="flex gap-0.5" aria-hidden="true">
                {slots.map((item, j) =>
                  item ? (
                    <GameImage key={j} kind="item" file={item.image.full} alt="" name={item.name} className="h-5 w-5 rounded-sm text-[9px]" />
                  ) : (
                    <span key={j} className="h-5 w-5 rounded-sm bg-stone-800" />
                  ),
                )}
              </span>
            )}
            <span className="ml-auto text-xs tabular-nums text-amber-200/80">{buildGold(slots).toLocaleString()}g</span>
          </button>
        );
      })}
    </div>
    <button
      type="button"
      aria-label="Stop comparing"
      title="Stop comparing"
      onClick={onStop}
      className="grid w-8 shrink-0 place-items-center rounded-md border border-stone-800 text-stone-400 hover:border-stone-600 hover:text-stone-100 focus-visible:outline-2 focus-visible:outline-stone-300"
    >
      <CloseIcon />
    </button>
  </div>
);

type Compared = { key: string; label: ReactNode; plain: string; a: number; b: number; unit?: string };

const ComparedList = ({ rows, empty, single = false }: { rows: Compared[]; empty: string; single?: boolean }) => {
  const differing = rows.filter(r => !isTie(r.a, r.b));
  const ties = rows.filter(r => isTie(r.a, r.b));
  return (
    <>
      {differing.length > 0 ? (
        <div className={`grid ${single ? 'grid-cols-1' : 'grid-cols-1 min-[360px]:grid-cols-2'} gap-x-5 gap-y-2`}>
          {differing.map(r => (
            <LeadRow key={r.key} label={r.label} a={r.a} b={r.b} unit={r.unit} />
          ))}
        </div>
      ) : (
        <p className="text-xs text-stone-400">{empty}</p>
      )}
      {differing.length > 0 && ties.length > 0 && (
        <p className="mt-2 text-xs leading-snug text-stone-500">
          Same in both builds: {ties.map(r => r.plain).join(', ')}
        </p>
      )}
    </>
  );
};

// Stats of both builds side by side, as lead rows.
export const StatComparison = ({ rows }: { rows: [StatRow[], StatRow[]] }) => {
  const [a, b] = rows;
  const keys = [...new Set([...a, ...b].map(r => r.key))];
  const compared = keys.map(key => {
    const ra = a.find(r => r.key === key);
    const rb = b.find(r => r.key === key);
    const row = (ra ?? rb)!;
    return { key, label: row.label, plain: row.label, a: ra?.value ?? 0, b: rb?.value ?? 0, unit: row.unit };
  });
  return <ComparedList rows={compared} empty="Both builds have the same stats. Swap an item to see the difference." />;
};

const SlotKey = ({ slot }: { slot: string }) => (
  <span className="mr-1 inline-grid h-3.5 min-w-3.5 place-items-center rounded-sm bg-stone-800 px-0.5 text-[9px] font-bold text-stone-300">
    {slot}
  </span>
);

// Every stat-scaling ability value, compared across builds. `only` limits it to one ability.
export const AbilityComparison = ({ views, only }: { views: [AbilityView[], AbilityView[]]; only?: number }) => {
  const [a, b] = views;
  const compared: Compared[] = a.flatMap((view, i) =>
    only !== undefined && i !== only
      ? []
      : view.breakdowns.map((row, j) => ({
          key: `${view.spell.id}-${j}`,
          label: (
            <>
              {only === undefined && <SlotKey slot={view.slot} />}
              {row.name}
            </>
          ),
          plain: only === undefined ? `${view.slot} ${row.name}` : row.name,
          a: row.total,
          b: b[i]?.breakdowns[j]?.total ?? 0,
          unit: row.percent ? '%' : '',
        })),
  );
  if (compared.length === 0) return null;
  return (
    <ComparedList
      rows={compared}
      single={only !== undefined}
      empty={only !== undefined ? 'Same in both builds.' : 'Abilities deal the same in both builds.'}
    />
  );
};

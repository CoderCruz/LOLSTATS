import { useLocation, useSearchParams } from 'react-router';
import { useState, useEffect, useMemo } from 'react';
import { findChampion, getItemData } from '../services/lolData.ts';
import { Champion } from '../types';
import ItemTooltip, { ItemSheet, ItemType } from '../components/ItemTooltip';
import AbilityBar from '../components/AbilityBar';
import GameImage from '../components/GameImage';
import { AbilityComparison, BuildTabs, CompareButton, StatComparison } from '../components/BuildCompare';
import { useChampionAbilities } from '../hooks/useChampionAbilities';
import { computeAbilityViews } from '../services/abilityViews';
import { BUILD_THEME } from '../services/buildTheme';
import { useCanHover } from '../hooks/useCanHover';
import { computeStatRows, GROWTH_LABELS } from '../services/champStats';

const SUMMONERS_RIFT_MAP_ID = '11';

const MAX_LEVEL = 18;

type Selection = { item: ItemType; slotIndex?: number };
type Slots = (ItemType | null)[];

const emptySlots = (): Slots => Array(6).fill(null);

// Resolves the champion from the URL (?champ=Ahri), using navigation state when it's complete,
// so refreshes, shared links and every navigation path load the same full data.
const ChampBuilder = () => {
  const location = useLocation();
  const [params] = useSearchParams();
  const fromState = location.state as Partial<Champion> | null;
  const requested = params.get('champ') ?? fromState?.id ?? fromState?.name ?? '';
  const stateIsComplete = Boolean(fromState?.id && fromState.stats && fromState.id === (params.get('champ') ?? fromState.id));

  const [champ, setChamp] = useState<Champion | null>(stateIsComplete ? (fromState as Champion) : null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (stateIsComplete) {
      setChamp(fromState as Champion);
      return;
    }
    let cancelled = false;
    setChamp(null);
    setNotFound(false);
    findChampion(requested).then(found => {
      if (cancelled) return;
      if (found) setChamp(found);
      else setNotFound(true);
    });
    return () => {
      cancelled = true;
    };
    // fromState is only read when stateIsComplete, which is derived from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested, stateIsComplete]);

  if (notFound || (!requested && !champ)) {
    return (
      <div className="flex-1 w-full bg-gray-950 flex items-center justify-center text-stone-300 text-lg py-16 px-4 text-center">
        Champion not found. Pick one from the list or search above.
      </div>
    );
  }
  if (!champ) {
    return (
      <div className="flex-1 w-full bg-gray-950 flex items-center justify-center text-stone-300 text-lg py-16">
        Loading champion...
      </div>
    );
  }
  // key: a new champion gets a fresh build (stats, items, level) instead of reusing the previous one's.
  return <ChampBuilderView key={champ.id} champ={champ} />;
};

const ChampBuilderView = ({ champ }: { champ: Champion }) => {
  const [baseStats] = useState(champ.stats);
  const [level, setLevel] = useState(1);
  const [allItems, setAllItems] = useState<ItemType[]>([]);
  const [items, setItems] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [userInput, setUserInput] = useState<string>('');
  // One build normally; two (A, B) while comparing. Item picks go into the active build.
  const [builds, setBuilds] = useState<Slots[]>(() => [emptySlots()]);
  const [active, setActive] = useState(0);
  const [ranks, setRanks] = useState<number[]>([1, 1, 1, 1]);
  const abilities = useChampionAbilities(champ.id);
  const comparing = builds.length > 1;
  const itemSlots = builds[active];
  const setItemSlots = (slots: Slots) => setBuilds(prev => prev.map((b, i) => (i === active ? slots : b)));
  const [hovered, setHovered] = useState<{ item: ItemType; x: number; y: number } | null>(null);

  const [selected, setSelected] = useState<Selection | null>(null);
  const canHover = useCanHover();

  // Only attach hover handlers on real-hover devices; iOS fires mouseenter on tap.
  const hoverHandlers = (item: ItemType | null) =>
    item && canHover
      ? {
          onMouseEnter: (e: React.MouseEvent) => setHovered({ item, x: e.clientX, y: e.clientY }),
          onMouseMove: (e: React.MouseEvent) => setHovered({ item, x: e.clientX, y: e.clientY }),
          onMouseLeave: () => setHovered(null),
        }
      : {};

  const formatStat = (n: number) => {
    const abs = Math.abs(n);
    return String(Number(n.toFixed(abs >= 100 ? 0 : abs >= 10 ? 1 : 3)));
  };

  const getItems = async () => {
    const data = await getItemData();
    const seenNames = new Set<string>();
    const validItems = Object.entries(data)
      // Lowest ID first, so the base SR version wins when names collide.
      .sort(([a], [b]) => Number(a) - Number(b))
      .filter(([id, item]) => {
        const isSummonersRift = item.maps?.[SUMMONERS_RIFT_MAP_ID];
        // 6-digit IDs (e.g. 32xxxx, 66xxxx) are copies of SR items for other game modes.
        const isBaseItem = /^\d{4}$/.test(id);
        const isChampionLocked = Boolean(item.requiredChampion || item.requiredAlly);
        // Purchasable items, plus upgrades like Muramana / Seraph's that transform from one.
        const isObtainable = item.gold?.purchasable || Boolean(item.specialRecipe);
        if (!isSummonersRift || !isBaseItem || isChampionLocked || !isObtainable) return false;
        if (seenNames.has(item.name)) return false;
        seenNames.add(item.name);
        return true;
      })
      .map(([, item]) => item as ItemType);
    setItems(validItems);
    setAllItems(validItems);
    setLoading(false);
  };

  const filterItems = (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target.value;
    setUserInput(input);

    const filtered = allItems.filter(item =>
      item.name.toLowerCase().includes(input.toLowerCase())
    );

    setItems(filtered);
  };

  const handleAddItem = (item: ItemType) => {
    const slotIndex = itemSlots.findIndex(slot => slot === null);
    if (slotIndex === -1) return;
    const alreadyInSlots = itemSlots.some(slot => slot?.name === item.name);
    if (alreadyInSlots) return;
    const newSlots = [...itemSlots];
    newSlots[slotIndex] = item;
    setItemSlots(newSlots);
  };

  const handleRemoveItem = (index: number) => {
    const newSlots = [...itemSlots];
    newSlots[index] = null;
    setHovered(null);
    setItemSlots(newSlots);
  };

  const isInBuild = (item: ItemType) => itemSlots.some(slot => slot?.name === item.name);
  const buildIsFull = itemSlots.every(slot => slot !== null);
  const buildItems = useMemo(
    () => builds.map(slots => slots.filter((slot): slot is ItemType => slot !== null)),
    [builds],
  );
  const filledCount = buildItems[active].length;
  const statRowsByBuild = useMemo(
    () => buildItems.map(items => computeStatRows(baseStats, items, level, champ.partype || 'Mana')),
    [baseStats, buildItems, level, champ.partype],
  );
  const statRows = statRowsByBuild[active];
  const viewsByBuild = useMemo(
    () => buildItems.map(items => computeAbilityViews(abilities.data, ranks, level, baseStats, items)),
    [abilities.data, ranks, level, baseStats, buildItems],
  );

  // Build B starts as a copy of A, since the usual question is "what if I swap one item?"
  const startComparing = () => {
    setBuilds(prev => [prev[0], [...prev[0]]]);
    setActive(1);
  };
  const stopComparing = () => {
    setBuilds(prev => [prev[active]]);
    setActive(0);
  };
  const theme = BUILD_THEME[active];

  // Mouse: click adds/removes immediately. Touch: open a details sheet first.
  const onItemClick = (item: ItemType) => {
    if (canHover) handleAddItem(item);
    else setSelected({ item });
  };

  const onSlotClick = (slot: ItemType | null, index: number) => {
    if (!slot) return;
    if (canHover) handleRemoveItem(index);
    else setSelected({ item: slot, slotIndex: index });
  };

  const renderSlots = (sizeClass: string) =>
    itemSlots.map((slot, index) => (
      <button
        type="button"
        key={index}
        aria-label={slot ? `Remove ${slot.name}` : `Empty slot ${index + 1}`}
        className={`${sizeClass} aspect-square border ${comparing ? theme.slotBorder : 'border-stone-700'} rounded flex items-center justify-center bg-stone-900 ${
          slot ? 'cursor-pointer' : 'cursor-default'
        }`}
        onClick={() => onSlotClick(slot, index)}
        {...hoverHandlers(slot)}
      >
        {slot ? (
          <GameImage kind="item" file={slot.image.full} alt={slot.name} className="w-[85%] h-[85%] rounded-sm object-contain" />
        ) : (
          <span className="text-stone-600 text-[10px] sm:text-xs">Empty</span>
        )}
      </button>
    ));

  useEffect(() => {
    getItems();
  }, []);

  if (loading) {
    return (
      <div className="flex-1 w-full bg-gray-950 flex items-center justify-center text-stone-300 text-lg py-16">
        Loading page...
      </div>
    );
  }

  return (
    <div className="builder flex-1 flex flex-col wide:flex-row wide:min-h-0 bg-gray-950 text-stone-300">
      {/* Champion, build and stats */}
      <section className="builder-left safe-x py-4 wide:w-[45%] xl:w-2/5 wide:overflow-y-auto wide:border-r border-stone-800">
        <div className="flex items-center gap-3 sm:gap-4 mb-3">
          <GameImage
            kind="champion"
            file={champ.image.full}
            alt={`image of ${champ.name}`}
            className="w-16 h-16 sm:w-20 sm:h-20 object-contain border border-stone-700 rounded shrink-0"
          />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-3xl font-bold truncate">{champ.name}</h1>
            <label className="mt-1 flex items-center gap-2 text-sm text-stone-400">
              Level
              <input
                type="range"
                min={1}
                max={MAX_LEVEL}
                value={level}
                onChange={e => setLevel(Number(e.target.value))}
                className="flex-1 max-w-48 accent-amber-500"
              />
              <span className="w-5 text-right font-semibold text-stone-100 tabular-nums">{level}</span>
            </label>
          </div>
        </div>

        <AbilityBar
          data={abilities.data}
          loading={abilities.loading}
          onRetry={abilities.retry}
          viewsByBuild={viewsByBuild}
          active={active}
          onRank={(i, r) => setRanks(prev => prev.map((v, j) => (j === i ? r : v)))}
        />
        <p className="mt-1.5 mb-3 text-xs text-stone-500">
          {comparing ? (
            <>
              Comparing <span className={BUILD_THEME[0].text}>Build A</span> with{' '}
              <span className={BUILD_THEME[1].text}>Build B</span>. Items you pick go into{' '}
              <span className={`font-semibold ${theme.text}`}>Build {theme.name}</span>.
            </>
          ) : (
            <>
              {canHover
                ? 'Hover abilities and items for details. Click an item to add it, click a slot to remove it.'
                : 'Tap an ability or item for details.'}{' '}
              <span className="text-green-400">Green</span> = from items.
            </>
          )}
        </p>

        {/* Inline build controls on wide layouts; phones / portrait tablets use the bottom bar */}
        {comparing && (
          <div className="hidden wide:block mb-2">
            <BuildTabs builds={builds} active={active} onSelect={setActive} onStop={stopComparing} />
          </div>
        )}
        <div className="hidden wide:flex items-center gap-2 mb-3">
          {renderSlots('w-14')}
          {!comparing && (
            <div className="ml-auto">
              <CompareButton onClick={startComparing} />
            </div>
          )}
        </div>

        {comparing ? (
          <div className="space-y-4">
            <section aria-label="Stats, Build A vs Build B">
              <h2 className="mb-2 text-sm font-semibold text-stone-200">Stats</h2>
              <StatComparison rows={[statRowsByBuild[0], statRowsByBuild[1]]} />
            </section>
            {abilities.data && (
              <section aria-label="Abilities, Build A vs Build B">
                <h2 className="mb-2 text-sm font-semibold text-stone-200">Abilities</h2>
                <AbilityComparison views={[viewsByBuild[0], viewsByBuild[1]]} />
              </section>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 sm:grid-cols-4 wide:grid-cols-3 xl:grid-cols-4 gap-1.5">
            {statRows.map(row => {
              const bonus = row.value - row.base;
              const boosted = bonus > 0.0005;
              return (
                <div
                  key={row.key}
                  className={`px-2 py-1 rounded border transition-colors ${
                    boosted ? 'bg-green-950 border-green-800' : 'bg-stone-900 border-stone-800'
                  }`}
                >
                  <h3 className={`text-[11px] leading-tight truncate ${boosted ? 'text-green-300' : 'text-stone-400'}`}>
                    {row.label}
                  </h3>
                  <p className={`text-sm font-semibold tabular-nums ${boosted ? 'text-green-400' : 'text-stone-100'}`}>
                    {formatStat(row.value)}
                    {row.unit}
                    {boosted && (
                      <span className="ml-1 text-[11px] font-normal">
                        +{formatStat(bonus)}
                        {row.unit}
                      </span>
                    )}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        <details className="mt-2 text-xs text-stone-400">
          <summary className="cursor-pointer select-none py-1 hover:text-stone-200">Growth per level</summary>
          <div className="mt-1 grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-0.5">
            {Object.entries(GROWTH_LABELS)
              .filter(([key]) => Number(baseStats[key]))
              .map(([key, label]) => (
                <div key={key} className="flex justify-between gap-2">
                  <span>{key === 'mpperlevel' || key === 'mpregenperlevel' ? label.replace('Mana', champ.partype || 'Mana') : label}</span>
                  <span className="text-stone-200 tabular-nums">+{formatStat(Number(baseStats[key]))}</span>
                </div>
              ))}
          </div>
        </details>
      </section>

      {/* Item picker */}
      <section className="flex-1 safe-x pb-36 wide:pb-4 border-t wide:border-t-0 border-stone-800 wide:overflow-y-auto">
        <div className="sticky top-0 z-10 bg-gray-950 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Choose Items</h2>
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            value={userInput}
            onChange={filterItems}
            placeholder="Search item..."
            className="w-full sm:w-64 h-10 bg-stone-800 border border-stone-700 rounded-md px-4 text-base text-stone-200 placeholder-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-600"
          />
        </div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2 sm:gap-3">
          {items.map(item => {
            const inBuild = isInBuild(item);
            const holders = comparing ? builds.map(b => b.some(slot => slot?.name === item.name)) : [];
            return (
              <button
                type="button"
                key={item.name}
                onClick={() => onItemClick(item)}
                {...hoverHandlers(item)}
                className={`relative flex flex-col items-center bg-stone-800 p-2 rounded hover:bg-stone-700 active:bg-stone-700 cursor-pointer transition ${
                  inBuild ? `ring-1 ${comparing ? theme.ring : 'ring-green-600'} opacity-60` : ''
                }`}
              >
                {holders.some(Boolean) && (
                  <span className="absolute top-1.5 right-1.5 flex gap-1" aria-label={`In build ${holders.map((h, i) => (h ? BUILD_THEME[i].name : '')).filter(Boolean).join(' and ')}`}>
                    {holders.map((held, i) => held && <span key={i} className={`h-1.5 w-1.5 rounded-full ${BUILD_THEME[i].bar}`} />)}
                  </span>
                )}
                <GameImage kind="item" file={item.image.full} alt="" name={item.name} className="w-12 h-12 object-contain mb-1" loading="lazy" />
                <span className="text-xs sm:text-sm text-center leading-tight">{item.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom build bar on phones / portrait tablets */}
      <div className="wide:hidden fixed bottom-0 inset-x-0 z-40 bg-gray-950/95 backdrop-blur border-t border-stone-800 safe-x pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="mb-1.5 max-w-md">
          {comparing ? (
            <BuildTabs builds={builds} active={active} onSelect={setActive} onStop={stopComparing} compact />
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-stone-400">Build {filledCount}/6</span>
              <CompareButton onClick={startComparing} label="Compare" />
            </div>
          )}
        </div>
        <div className="flex gap-2 max-w-md">{renderSlots('flex-1 min-w-0 max-w-14')}</div>
      </div>

      {hovered && canHover && (
        <ItemTooltip
          item={hovered.item}
          x={hovered.x}
          y={hovered.y}
        />
      )}

      {selected && (
        <ItemSheet
          item={selected.item}
          onClose={() => setSelected(null)}
          {...(selected.slotIndex !== undefined
            ? {
                actionLabel: comparing ? `Remove from Build ${theme.name}` : 'Remove from build',
                onAction: () => {
                  handleRemoveItem(selected.slotIndex!);
                  setSelected(null);
                },
              }
            : {
                actionLabel: isInBuild(selected.item)
                  ? 'Already in build'
                  : buildIsFull
                    ? 'Build is full'
                    : comparing
                      ? `Add to Build ${theme.name}`
                      : 'Add to build',
                actionDisabled: isInBuild(selected.item) || buildIsFull,
                onAction: () => {
                  handleAddItem(selected.item);
                  setSelected(null);
                },
              })}
        />
      )}
    </div>
  );
};

export default ChampBuilder;


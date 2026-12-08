import { useLocation } from 'react-router';
import { useState, useEffect } from 'react';
import { getItemData } from '../services/lolData.ts';
import { Champion } from '../types';
import ItemTooltip, { ItemSheet, ItemType } from '../components/ItemTooltip';

const SUMMONERS_RIFT_MAP_ID = '11';

const STAT_LABELS: Record<string, string> = {
  hp: 'Health',
  hpperlevel: 'Health / lvl',
  mp: 'Mana',
  mpperlevel: 'Mana / lvl',
  movespeed: 'Move Speed',
  armor: 'Armor',
  armorperlevel: 'Armor / lvl',
  spellblock: 'Magic Resist',
  spellblockperlevel: 'Magic Resist / lvl',
  attackrange: 'Attack Range',
  hpregen: 'Health Regen',
  hpregenperlevel: 'Health Regen / lvl',
  mpregen: 'Mana Regen',
  mpregenperlevel: 'Mana Regen / lvl',
  crit: 'Crit Chance',
  critperlevel: 'Crit / lvl',
  attackdamage: 'Attack Damage',
  attackdamageperlevel: 'Attack Damage / lvl',
  attackspeed: 'Attack Speed',
  attackspeedperlevel: 'Attack Speed / lvl',
  spelldamage: 'Ability Power',
};

// True for mouse / trackpad (desktop, iPad with trackpad); false for touch-only (iPhone, iPad).
const HOVER_QUERY = '(hover: hover) and (pointer: fine)';
const useCanHover = () => {
  const [canHover, setCanHover] = useState(() => window.matchMedia(HOVER_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(HOVER_QUERY);
    const onChange = () => setCanHover(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return canHover;
};

type Selection = { item: ItemType; slotIndex?: number };

const ChampBuilder = () => {
  const location = useLocation();
  const champ = location.state as Champion;

  const imageBaseURL = 'https://ddragon.leagueoflegends.com/cdn/15.2.1/img/champion/';
  const itemBaseURL = 'https://ddragon.leagueoflegends.com/cdn/15.2.1/img/item/';

  const [baseStats] = useState(champ.stats);
  const [champStats, setChampStats] = useState(champ.stats);
  const [allItems, setAllItems] = useState<ItemType[]>([]);
  const [items, setItems] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [userInput, setUserInput] = useState<string>('');
  const [itemSlots, setItemSlots] = useState<(ItemType | null)[]>(Array(6).fill(null));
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

  const formatStat = (n: number) => Number(n.toFixed(3));

  const statKeyMap: Record<string, string> = {
    FlatHPPoolMod: 'hp',
    FlatMPPoolMod: 'mp',
    FlatPhysicalDamageMod: 'attackdamage',
    FlatMagicDamageMod: 'spelldamage',
    FlatArmorMod: 'armor',
    FlatSpellBlockMod: 'spellblock',
    PercentAttackSpeedMod: 'attackspeed',
    FlatCritChanceMod: 'crit',
    FlatMovementSpeedMod: 'movespeed',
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

  const updateStats = (slots: (ItemType | null)[]) => {
    const newStats = { ...baseStats };

    slots.forEach(slot => {
      if (slot) {
        Object.entries(slot.stats).forEach(([statKey, value]) => {
          const mappedKey = statKeyMap[statKey] || statKey;
          newStats[mappedKey] = (Number(newStats[mappedKey]) || 0) + Number(value);
        });
      }
    });

    setChampStats(newStats);
  };

  const handleAddItem = (item: ItemType) => {
    const slotIndex = itemSlots.findIndex(slot => slot === null);
    if (slotIndex === -1) return;
    const alreadyInSlots = itemSlots.some(slot => slot?.name === item.name);
    if (alreadyInSlots) return;
    const newSlots = [...itemSlots];
    newSlots[slotIndex] = item;
    setItemSlots(newSlots);
    updateStats(newSlots);
  };

  const handleRemoveItem = (index: number) => {
    const newSlots = [...itemSlots];
    newSlots[index] = null;
    setHovered(null);
    setItemSlots(newSlots);
    updateStats(newSlots);
  };

  const isInBuild = (item: ItemType) => itemSlots.some(slot => slot?.name === item.name);
  const buildIsFull = itemSlots.every(slot => slot !== null);
  const filledCount = itemSlots.filter(Boolean).length;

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
        className={`${sizeClass} aspect-square border border-stone-700 rounded flex items-center justify-center bg-stone-900 ${
          slot ? 'cursor-pointer' : 'cursor-default'
        }`}
        onClick={() => onSlotClick(slot, index)}
        {...hoverHandlers(slot)}
      >
        {slot ? (
          <img src={`${itemBaseURL}${slot.image.full}`} alt={slot.name} className="w-[85%] h-[85%] object-contain" />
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
        <div className="flex items-center gap-4 mb-4">
          <img
            className="w-20 h-20 sm:w-28 sm:h-28 object-contain border border-stone-700 rounded shrink-0"
            src={`${imageBaseURL}${champ.image.full}`}
            alt={`image of ${champ.name}`}
          />
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold truncate">{champ.name}</h1>
            <p className="text-sm text-stone-400">
              {canHover ? 'Click an item to add it, click a slot to remove it.' : 'Tap an item for details.'}
            </p>
          </div>
        </div>

        {/* Inline build slots on wide layouts; phones / portrait tablets use the bottom bar */}
        <div className="hidden wide:flex gap-2 mb-4">{renderSlots('w-14')}</div>

        <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-2 sm:gap-3">
          {Object.entries(champStats).map(([key, value]) => {
            const bonus = Number(value) - (Number(baseStats[key]) || 0);
            const boosted = bonus > 0;
            return (
              <div
                key={key}
                className={`p-2 rounded shadow transition-colors ${
                  boosted ? 'bg-green-950 border border-green-700' : 'bg-stone-800 border border-transparent'
                }`}
              >
                <h3 className={`text-xs sm:text-sm [overflow-wrap:anywhere] ${boosted ? 'text-green-300' : 'text-stone-400'}`}>
                  {STAT_LABELS[key] ?? key}
                </h3>
                <p className={`text-base font-semibold ${boosted ? 'text-green-400' : ''}`}>
                  {formatStat(Number(value))}
                  {boosted && <span className="ml-1 text-xs font-normal">(+{formatStat(bonus)})</span>}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Item picker */}
      <section className="flex-1 safe-x pb-32 wide:pb-4 border-t wide:border-t-0 border-stone-800 wide:overflow-y-auto">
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
            return (
              <button
                type="button"
                key={item.name}
                onClick={() => onItemClick(item)}
                {...hoverHandlers(item)}
                className={`flex flex-col items-center bg-stone-800 p-2 rounded hover:bg-stone-700 active:bg-stone-700 cursor-pointer transition ${
                  inBuild ? 'ring-1 ring-green-600 opacity-60' : ''
                }`}
              >
                <img
                  className="w-12 h-12 object-contain mb-1"
                  src={`${itemBaseURL}${item.image.full}`}
                  alt=""
                  loading="lazy"
                />
                <span className="text-xs sm:text-sm text-center leading-tight">{item.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom build bar on phones / portrait tablets */}
      <div className="wide:hidden fixed bottom-0 inset-x-0 z-40 bg-gray-950/95 backdrop-blur border-t border-stone-800 safe-x pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <div className="text-xs text-stone-400 mb-1">Build {filledCount}/6</div>
        <div className="flex gap-2 max-w-md">{renderSlots('flex-1 min-w-0 max-w-14')}</div>
      </div>

      {hovered && canHover && (
        <ItemTooltip
          item={hovered.item}
          imageURL={`${itemBaseURL}${hovered.item.image.full}`}
          x={hovered.x}
          y={hovered.y}
        />
      )}

      {selected && (
        <ItemSheet
          item={selected.item}
          imageURL={`${itemBaseURL}${selected.item.image.full}`}
          onClose={() => setSelected(null)}
          {...(selected.slotIndex !== undefined
            ? {
                actionLabel: 'Remove from build',
                onAction: () => {
                  handleRemoveItem(selected.slotIndex!);
                  setSelected(null);
                },
              }
            : {
                actionLabel: isInBuild(selected.item) ? 'Already in build' : buildIsFull ? 'Build is full' : 'Add to build',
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


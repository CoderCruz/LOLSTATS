import { ReactNode } from 'react';
import GameImage from './GameImage';

export type ItemType = {
  stats: Record<string, number>;
  image: { full: string };
  name: string;
  description?: string;
  plaintext?: string;
  gold?: { total: number };
  maps?: Record<string, boolean>;
};

type EffectLine = { label?: string; kind?: 'passive' | 'active'; text: string };

const textOf = (html: string) => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
};

// Data Dragon item descriptions look like:
// <mainText><stats><attention>40</attention> Attack Damage<br>...</stats><br><br><passive>Name</passive><br>Effect text...</mainText>
// The parsed DOM is inert (never attached to the page), so this is safe to run on API data.
const parseDescription = (description = '') => {
  const doc = new DOMParser().parseFromString(description, 'text/html');

  const statsEl = doc.querySelector('stats');
  const stats = statsEl
    ? statsEl.innerHTML.split(/<br\s*\/?>/i).map(textOf).filter(Boolean)
    : [];
  statsEl?.remove();

  const root = doc.querySelector('mainText') ?? doc.body;
  const effects: EffectLine[] = [];
  root.innerHTML
    .split(/<br\s*\/?>/i)
    .forEach(chunk => {
      const match = chunk.match(/^\s*(?:<li>)?\s*<(passive|active)>(.*?)<\/\1>(.*)$/is);
      if (match) {
        effects.push({
          kind: match[1].toLowerCase() as 'passive' | 'active',
          label: textOf(match[2]).replace(/:\s*$/, ''),
          text: textOf(match[3]).replace(/^[:\s]+/, ''),
        });
        return;
      }
      const text = textOf(chunk);
      if (!text) return;
      // Effect text often sits on the line after the passive's name; attach it there.
      const last = effects[effects.length - 1];
      if (last && last.label && !last.text) last.text = text;
      else effects.push({ text });
    });

  return { stats, effects };
};

export const ItemDetails = ({ item }: { item: ItemType }) => {
  const { stats, effects } = parseDescription(item.description);

  return (
    <>
      <div className="flex items-center gap-3 mb-2">
        <GameImage kind="item" file={item.image.full} alt={item.name} className="w-12 h-12 shrink-0 rounded border border-stone-700" />
        <div>
          <div className="font-semibold text-stone-100">{item.name}</div>
          {item.gold && <div className="text-yellow-400 text-xs">{item.gold.total} gold</div>}
        </div>
      </div>

      {stats.length > 0 && (
        <ul className="mb-2 space-y-0.5">
          {stats.map((stat, i) => (
            <li key={i} className="text-green-400">{stat}</li>
          ))}
        </ul>
      )}

      {effects.length > 0 ? (
        <div className="space-y-1.5 border-t border-stone-700 pt-2">
          {effects.map((effect, i) => (
            <p key={i} className="leading-snug">
              {effect.label && (
                <span className={effect.kind === 'active' ? 'text-sky-400 font-semibold' : 'text-amber-400 font-semibold'}>
                  {effect.kind === 'active' ? 'Active – ' : ''}{effect.label}
                  {effect.text ? ': ' : ''}
                </span>
              )}
              {effect.text}
            </p>
          ))}
        </div>
      ) : (
        item.plaintext && <p className="text-stone-400 italic border-t border-stone-700 pt-2">{item.plaintext}</p>
      )}
    </>
  );
};

const TOOLTIP_WIDTH = 320;
const OFFSET = 16;

// Floating panel that follows the cursor (mouse / trackpad devices).
export const FloatingPanel = ({ x, y, width = TOOLTIP_WIDTH, children }: { x: number; y: number; width?: number; children: ReactNode }) => {
  const w = Math.min(width, window.innerWidth - 16);
  const flipX = x + OFFSET + w > window.innerWidth;
  const flipY = y > window.innerHeight / 2;
  const style: React.CSSProperties = {
    width: w,
    left: flipX ? Math.max(8, x - OFFSET - w) : x + OFFSET,
    ...(flipY ? { bottom: window.innerHeight - y + OFFSET } : { top: y + OFFSET }),
  };

  return (
    <div
      style={style}
      className="fixed z-50 pointer-events-none bg-gray-900 border border-stone-600 rounded-md shadow-xl p-3 text-sm text-stone-300 max-h-[80dvh] overflow-hidden"
    >
      {children}
    </div>
  );
};

// Bottom sheet used on touch devices (iPhone / iPad), where there is no hover.
export const BottomSheet = ({
  label,
  onClose,
  children,
  actions,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  actions?: ReactNode;
}) => (
  <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label={label}>
    <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
    <div className="relative w-full sm:max-w-md max-h-[85dvh] overflow-y-auto overscroll-contain bg-gray-900 border border-stone-700 rounded-t-2xl sm:rounded-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-stone-300 shadow-2xl">
      <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-stone-600 sm:hidden" />
      {children}
      <div className="mt-4 flex gap-2">
        {actions}
        <button
          type="button"
          onClick={onClose}
          className="flex-1 min-h-11 rounded-lg bg-stone-800 font-semibold active:bg-stone-700"
        >
          Close
        </button>
      </div>
    </div>
  </div>
);

interface ItemTooltipProps {
  item: ItemType;
  x: number;
  y: number;
}

const ItemTooltip = ({ item, x, y }: ItemTooltipProps) => (
  <FloatingPanel x={x} y={y}>
    <ItemDetails item={item} />
  </FloatingPanel>
);

interface ItemSheetProps {
  item: ItemType;
  actionLabel?: string;
  actionDisabled?: boolean;
  onAction?: () => void;
  onClose: () => void;
}

export const ItemSheet = ({ item, actionLabel, actionDisabled, onAction, onClose }: ItemSheetProps) => (
  <BottomSheet
    label={item.name}
    onClose={onClose}
    actions={
      actionLabel &&
      onAction && (
        <button
          type="button"
          disabled={actionDisabled}
          onClick={onAction}
          className="flex-1 min-h-11 rounded-lg bg-green-700 font-semibold text-white active:bg-green-800 disabled:bg-stone-700 disabled:text-stone-400"
        >
          {actionLabel}
        </button>
      )
    }
  >
    <ItemDetails item={item} />
  </BottomSheet>
);

export default ItemTooltip;

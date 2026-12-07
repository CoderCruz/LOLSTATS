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

interface ItemTooltipProps {
  item: ItemType;
  imageURL: string;
  x: number;
  y: number;
}

const TOOLTIP_WIDTH = 320;
const OFFSET = 16;

const ItemTooltip = ({ item, imageURL, x, y }: ItemTooltipProps) => {
  const { stats, effects } = parseDescription(item.description);

  const flipX = x + OFFSET + TOOLTIP_WIDTH > window.innerWidth;
  const flipY = y > window.innerHeight / 2;
  const style: React.CSSProperties = {
    width: TOOLTIP_WIDTH,
    left: flipX ? Math.max(8, x - OFFSET - TOOLTIP_WIDTH) : x + OFFSET,
    ...(flipY ? { bottom: window.innerHeight - y + OFFSET } : { top: y + OFFSET }),
  };

  return (
    <div
      style={style}
      className="fixed z-50 pointer-events-none bg-gray-900 border border-stone-600 rounded-md shadow-xl p-3 text-sm text-stone-300 max-h-[80vh] overflow-hidden"
    >
      <div className="flex items-center gap-3 mb-2">
        <img src={imageURL} alt={item.name} className="w-12 h-12 rounded border border-stone-700" />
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
    </div>
  );
};

export default ItemTooltip;

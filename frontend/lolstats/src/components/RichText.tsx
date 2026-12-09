import { Fragment, ReactNode } from 'react';
import { formatNumber } from '../services/abilityCalc';

// Data Dragon tooltip tags → in-game-ish colours.
const TAG_CLASSES: Record<string, string> = {
  magicdamage: 'text-violet-300',
  physicaldamage: 'text-orange-300',
  truedamage: 'text-stone-50 font-semibold',
  scaleap: 'text-violet-300',
  scalead: 'text-orange-300',
  scalebonus: 'text-orange-300',
  scalehealth: 'text-green-300',
  scalemana: 'text-sky-300',
  scalearmor: 'text-yellow-300',
  scalemr: 'text-cyan-300',
  healing: 'text-green-400',
  shield: 'text-stone-100',
  status: 'text-amber-300',
  speed: 'text-yellow-200',
  attackspeed: 'text-yellow-200',
  keywordmajor: 'text-amber-200',
  keywordstealth: 'text-purple-300',
  spellname: 'text-amber-200',
  recast: 'text-sky-300',
  onhit: 'text-amber-200',
  lifesteal: 'text-red-300',
  rules: 'block italic text-stone-400 text-xs mt-1',
  passive: 'text-amber-400 font-semibold',
  active: 'text-sky-400 font-semibold',
};

export type Resolver = (expr: string) => ReactNode;

// Converts Data Dragon tooltip markup to React nodes. Placeholders are swapped for marker elements
// before parsing; the parsed DOM is inert and only text / known tags are rendered.
export const RichText = ({ html, resolve }: { html: string; resolve?: Resolver }) => {
  const placeholders: string[] = [];
  const marked = html.replace(/\{\{\s*([^{}]*?)\s*\}\}/g, (_, expr: string) => {
    placeholders.push(expr);
    return `<ph data-i="${placeholders.length - 1}"></ph>`;
  });
  const doc = new DOMParser().parseFromString(`<div>${marked}</div>`, 'text/html');

  const walk = (node: Node, key: number): ReactNode => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (!(node instanceof Element)) return null;
    const tag = node.tagName.toLowerCase();
    if (tag === 'br') return <br key={key} />;
    if (tag === 'ph') {
      const expr = placeholders[Number(node.getAttribute('data-i'))] ?? '';
      return <Fragment key={key}>{resolve ? resolve(expr) : null}</Fragment>;
    }
    const children = Array.from(node.childNodes).map(walk);
    const cls = TAG_CLASSES[tag];
    return cls ? <span key={key} className={cls}>{children}</span> : <Fragment key={key}>{children}</Fragment>;
  };

  return <>{Array.from(doc.body.firstChild?.childNodes ?? []).map(walk)}</>;
};

// Green "(+N)" showing how much of a value comes from items.
export const ItemDelta = ({ value, percent }: { value: number; percent?: boolean }) =>
  Math.abs(value) >= 0.05 ? (
    <span className="text-green-400 text-xs font-normal ml-0.5">
      ({value > 0 ? '+' : ''}
      {formatNumber(value)}
      {percent ? '%' : ''})
    </span>
  ) : null;

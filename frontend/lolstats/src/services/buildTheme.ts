// Build A = blue side, Build B = red side, like the two teams in game.
// Full class strings so Tailwind picks them up.
export const BUILD_THEME = [
  {
    name: 'A',
    text: 'text-sky-300',
    bar: 'bg-sky-400',
    chip: 'bg-sky-400 text-gray-950',
    selected: 'border-sky-400/80 bg-sky-400/10',
    slotBorder: 'border-sky-500/60',
    ring: 'ring-sky-400',
  },
  {
    name: 'B',
    text: 'text-rose-300',
    bar: 'bg-rose-400',
    chip: 'bg-rose-400 text-gray-950',
    selected: 'border-rose-400/80 bg-rose-400/10',
    slotBorder: 'border-rose-500/60',
    ring: 'ring-rose-400',
  },
] as const;

// Total gold of a build's items.
export const buildGold = (slots: ({ gold?: { total: number } } | null)[]) =>
  slots.reduce((sum, item) => sum + (item?.gold?.total ?? 0), 0);

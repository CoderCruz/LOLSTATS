import { useEffect, useState } from 'react';
import { useGameVersion } from '../hooks/useGameVersion';

type ImageKind = 'champion' | 'item' | 'spell' | 'passive';

interface GameImageProps {
  kind: ImageKind;
  file: string; // Data Dragon image file, e.g. "Ahri.png" or "3089.png"
  alt: string;
  name?: string; // used for the placeholder's initial; defaults to alt without an "Image of" prefix
  className?: string;
  loading?: 'lazy' | 'eager';
}

// Data Dragon image for the current patch. Champions fall back to CommunityDragon's copy;
// anything that still fails to load shows a placeholder with the name's initial instead of a broken icon.
const GameImage = ({ kind, file, alt, name, className = '', loading }: GameImageProps) => {
  const version = useGameVersion();
  const [attempt, setAttempt] = useState(0);

  // A different image (e.g. a slot now holding another item) gets a fresh set of attempts.
  useEffect(() => setAttempt(0), [file]);

  const sources = version
    ? [
        `https://ddragon.leagueoflegends.com/cdn/${version}/img/${kind}/${file}`,
        ...(kind === 'champion'
          ? [`https://cdn.communitydragon.org/latest/champion/${file.replace(/\.png$/, '')}/square`]
          : []),
      ]
    : [];
  const src = sources[attempt];

  if (!src) {
    return (
      <span
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        className={`${className} inline-flex items-center justify-center bg-stone-800 text-stone-400 font-semibold select-none ${
          version ? '' : 'animate-pulse'
        }`}
      >
        {version ? (name ?? alt.replace(/^image of /i, '')).trim().charAt(0).toUpperCase() : ''}
      </span>
    );
  }

  return <img src={src} alt={alt} className={className} loading={loading} onError={() => setAttempt(a => a + 1)} />;
};

export default GameImage;

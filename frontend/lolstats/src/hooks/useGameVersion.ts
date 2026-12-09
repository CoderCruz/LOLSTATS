import { useEffect, useState } from 'react';
import { getVersion } from '../services/lolData';

// Shared current patch version for image URLs (null until loaded).
let cachedVersion: string | null = null;
export const useGameVersion = () => {
  const [version, setVersion] = useState(cachedVersion);
  useEffect(() => {
    if (version) return;
    let cancelled = false;
    getVersion()
      .then(v => {
        cachedVersion = v;
        if (!cancelled) setVersion(v);
      })
      .catch(error => console.error(`ERROR loading game version: ${error}`));
    return () => {
      cancelled = true;
    };
  }, [version]);
  return version;
};

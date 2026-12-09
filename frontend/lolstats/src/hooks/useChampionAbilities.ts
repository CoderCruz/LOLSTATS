import { useEffect, useState } from 'react';
import { getChampionAbilities } from '../services/lolData';
import { ChampionAbilities } from '../types';

// Loads a champion's abilities (Data Dragon text + CommunityDragon numbers), with a retry.
export const useChampionAbilities = (champId: string) => {
  const [data, setData] = useState<ChampionAbilities | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getChampionAbilities(champId).then(result => {
      if (cancelled) return;
      setData(result);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [champId, attempt]);

  return { data, loading, retry: () => setAttempt(a => a + 1) };
};

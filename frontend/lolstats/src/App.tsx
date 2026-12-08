import { useState, useEffect } from 'react';
import ChampIcon from './components/ChampIcon.tsx';
import { getLeagueData } from './services/lolData.ts';
import { Champion } from './types';

function App() {
  const [lolData, setLolData] = useState<Record<string, Champion> | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchData = async () => {
      const leagueData = await getLeagueData();
      setLolData(leagueData);
      setLoading(false);
    };

    fetchData();
  }, []);

  if (loading || !lolData) {
    return (
      <div className="flex-1 w-full bg-gray-950 flex items-center justify-center text-stone-300 text-lg py-16">
        Loading champions...
      </div>
    );
  }

  return (
    <div className="flex-1 bg-gray-950 text-stone-300 py-6 sm:py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="text-center mb-6 sm:mb-8 safe-x">
        <h1 className="text-3xl sm:text-4xl font-bold mb-2">Build Your Champion</h1>
        <p className="text-stone-400 text-sm sm:text-base">
          Select a champion below to view stats and customize builds.
        </p>
      </div>

      <ChampIcon champData={lolData} />
    </div>
  );
}

export default App;


import { Champion } from '../types';
import { useNavigate } from "react-router";
import { getChampData } from '../services/lolData.ts';

interface ChampIconProps {
  champData: Record<string, Champion>;
}

const ChampIcon = ({ champData }: ChampIconProps) => {
  const navigate = useNavigate();
  const champsArray = Object.values(champData);
  const imageBaseURL = 'https://ddragon.leagueoflegends.com/cdn/15.2.1/img/champion/';

  const navigateChampBuilder = async (name: string) => {
    const champInfo = await getChampData(name, champsArray);
    navigate('/champ-builder', {
      state: champInfo,
    });
  };

  return (
    <div className="w-full flex justify-center">
      <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] sm:grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2 sm:gap-4 max-w-7xl w-full safe-x">
        {champsArray.map((champ) => (
          <button
            type="button"
            key={champ.name}
            className="bg-stone-800 hover:bg-stone-700 active:bg-stone-700 cursor-pointer p-2 rounded-md text-center transition duration-150"
            onClick={() => navigateChampBuilder(champ.name)}
          >
            <img
              src={`${imageBaseURL}${champ.image.full}`}
              alt={`Image of ${champ.name}`}
              className="w-16 h-16 sm:w-20 sm:h-20 object-contain mx-auto rounded"
              loading="lazy"
            />
            <h4 className="mt-2 text-stone-300 text-xs sm:text-sm leading-tight [overflow-wrap:anywhere]">{champ.name}</h4>
          </button>
        ))}
      </div>
    </div>
  );
};

export default ChampIcon;


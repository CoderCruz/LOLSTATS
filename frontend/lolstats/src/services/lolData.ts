import axios from 'axios';
import { Champion, ChampionAbilities } from '../types';
import type { ChampBin } from './abilityCalc';

// Latest patch, fetched once and shared by every data request and image URL.
let versionPromise: Promise<string> | null = null;
export const getVersion = (): Promise<string> => {
  versionPromise ??= axios
    .get<string[]>('https://ddragon.leagueoflegends.com/api/versions.json')
    .then(res => res.data[0])
    .catch(error => {
      versionPromise = null; // allow a retry on the next call
      throw error;
    });
  return versionPromise;
};

export const getLeagueData = async (): Promise<Record<string, Champion>> => {
  try {
    const version = await getVersion();
    const res = await axios.get(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion.json`);
    const championsMap = res.data.data;
    return championsMap;
  } catch (error) {
    console.error(`ERROR in getLeagueData: ${error}`);
    return {};
  }
};

export const getChampData = async (name: string, champArray?: Champion[]): Promise<Champion | undefined> => {
  if (champArray && champArray.length > 0) {
    return champArray.find(champ => champ.name === name);
  }
  
  const champsMap = await getLeagueData();
  return Object.values(champsMap).find(champ => champ.name === name);
};

// Looks a champion up by Data Dragon id ("MonkeyKing") or display name ("Wukong"), case-insensitively.
export const findChampion = async (idOrName: string): Promise<Champion | undefined> => {
  const wanted = idOrName.trim().toLowerCase();
  if (!wanted) return undefined;
  const champs = Object.values(await getLeagueData());
  return champs.find(c => c.id?.toLowerCase() === wanted) ?? champs.find(c => c.name.toLowerCase() === wanted);
};

export const getItemData = async (): Promise<{ [key: string]: any }> => {
  try {
    const version = await getVersion();
    const itemData = await axios.get(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/item.json`);
    return itemData.data.data;
  } catch (error) {
    console.log(`ERROR: ${error}`);
    return {};
  }
};


const cdragonBinURL = (patch: string, name: string) =>
  `https://raw.communitydragon.org/${patch}/game/data/characters/${name}/${name}.bin.json`;

// Spell names / text / icons come from Data Dragon; the numbers behind the tooltips
// come from CommunityDragon's copy of the game's champion data (see abilityCalc.ts).
export const getChampionAbilities = async (champId: string): Promise<ChampionAbilities | null> => {
  try {
    const version = await getVersion();
    const binName = champId.toLowerCase();
    const [ddragon, cdragon] = await Promise.all([
      axios.get(`https://ddragon.leagueoflegends.com/cdn/${version}/data/en_US/champion/${champId}.json`),
      // Same patch as Data Dragon ("16.24.1" -> "16.24") so tooltips and numbers always match;
      // falls back to "latest" if CommunityDragon hasn't published that patch yet.
      axios
        .get<ChampBin>(cdragonBinURL(version.split('.').slice(0, 2).join('.'), binName))
        .catch(() => axios.get<ChampBin>(cdragonBinURL('latest', binName)))
        .catch(error => {
          console.error(`ERROR loading ability values for ${champId}: ${error}`);
          return { data: {} as ChampBin };
        }),
    ]);
    const champ = ddragon.data.data[champId];
    const bin = cdragon.data;

    const record = Object.entries(bin).find(
      ([key, value]) => key.endsWith('/Root') && value?.__type === 'CharacterRecord',
    )?.[1];
    const spellPaths: string[] = record?.spells ?? [];

    return {
      version,
      partype: champ.partype,
      passive: champ.passive,
      spells: champ.spells.map((spell: ChampionAbilities['spells'][number], i: number) => ({
        ...spell,
        bin: bin[spellPaths[i]]?.mSpell,
      })),
      bin,
    };
  } catch (error) {
    console.error(`ERROR in getChampionAbilities: ${error}`);
    return null;
  }
};

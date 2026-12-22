// Official Riot Data Dragon CDN champion portrait resolver (Season 16 latest)
const DDRAGON_VERSION = '16.24.1';

const SPECIAL_IDS: Record<string, string> = {
  "Aurelion Sol": 'AurelionSol',
  "Bel'Veth": 'Belveth',
  "Cho'Gath": 'Chogath',
  "Dr. Mundo": 'DrMundo',
  "Jarvan IV": 'JarvanIV',
  "K'Sante": 'KSante',
  "Kai'Sa": 'Kaisa',
  "Kha'Zix": 'Khazix',
  "Kog'Maw": 'KogMaw',
  "LeBlanc": 'Leblanc',
  "Lee Sin": 'LeeSin',
  "Master Yi": 'MasterYi',
  "Miss Fortune": 'MissFortune',
  "Nunu & Willump": 'Nunu',
  "Rek'Sai": 'RekSai',
  "Renata Glasc": 'Renata',
  "Tahm Kench": 'TahmKench',
  "Twisted Fate": 'TwistedFate',
  "Vel'Koz": 'Velkoz',
  "Wukong": 'MonkeyKing',
  "Xin Zhao": 'XinZhao',
};

export function championToDDragonId(name: string): string {
  if (!name) return '';
  if (SPECIAL_IDS[name]) return SPECIAL_IDS[name];
  return name.replace(/['.\s&]/g, '');
}

export function getChampionIconUrl(name: string): string {
  const id = championToDDragonId(name);
  if (!id) return '';
  return `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${id}.png`;
}

export function formatClock(sec: number): string {
  if (!sec || sec <= 0) return '—';
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

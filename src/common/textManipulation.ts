export const kebabToCapitalized = (text: string) => {
  const words = text.split('-');

  const capitalizedWords = words.map((word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });

  return capitalizedWords.join(' ');
};

const NAME_REPLACEMENTS: Record<string, string> = {
  'Nidoran F': 'Nidoran♀',
  'Nidoran M': 'Nidoran♂',
  'Farfetchd': "Farfetch'd",
  'Ho Oh': 'Ho-oh',
  'Mime Jr': 'Mr. Mime',
  'Mr Mime': 'Mr. Mime',
  'Porygon Z': 'Porygon-Z',
  'Deerling Spring': 'Deerling',
  'Sawsbuck Spring': 'Sawsbuck',
  'Zen': 'Zen Mode',
  'Kyurem Black': 'Black Kyurem',
  'Kyurem White': 'White Kyurem',
  'Flabebe': 'Flabébé',
  'Flabébé Red': 'Flabébé',
  'Floette Red': 'Floette',
  'Florges Red': 'Florges',
  'Mimikyu Disguised': 'Mimikyu',
  'Pumpkaboo Average': 'Pumpkaboo',
  'Gourgeist Average': 'Gourgeist',
  'Jangmo O': 'Jangmo-o',
  'Hakamo O': 'Hakamo-o',
  'Kommo O': 'Kommo-o',
  'Necrozma Dusk': 'Dusk Mane Necrozma',
  'Necrozma Dawn': 'Dawn Wings Necrozma',
  'Necrozma Ultra': 'Ultra Necrozma',
  'Type Null': 'Type: Null',
  'Sirfetchd': "Sirfetch'd",
  'Mr Rime': 'Mr. Rime',
  'Calyrex Ice': 'Ice Rider Calyrex',
  'Calyrex Shadow': 'Shadow Rider Calyrex',
  'Dialga Origin': 'Dialga Origin Forme',
  'Palkia Origin': 'Palkia Origin Forme',
  'Giratina Origin': 'Giratina Origin Forme',
  'Wo Chien': 'Wo-Chien',
  'Chi Yu': 'Chi-Yu',
  'Chien Pao': 'Chien-Pao',
  'Ting Lu': 'Ting-Lu',
  // Megas
  'Venusaur Mega': 'Mega Venusaur',
  'Charizard Mega X': 'Mega Charizard X',
  'Charizard Mega Y': 'Mega Charizard Y',
  'Blastoise Mega': 'Mega Blastoise',
  'Beedrill Mega': 'Mega Beedrill',
  'Pidgeot Mega': 'Mega Pidgeot',
  'Raichu Mega X': 'Mega Raichu X',
  'Raichu Mega Y': 'Mega Raichu Y',
  'Clefable Mega': 'Mega Clefable',
  'Alakazam Mega': 'Mega Alakazam',
  'Victreebel Mega': 'Mega Victreebel',
  'Slowbro Mega': 'Mega Slowbro',
  'Gengar Mega': 'Mega Gengar',
  'Kangaskhan Mega': 'Mega Kangaskhan',
  'Starmie Mega': 'Mega Starmie',
  'Pinsir Mega': 'Mega Pinsir',
  'Gyarados Mega': 'Mega Gyarados',
  'Aerodactyl Mega': 'Mega Aerodactyl',
  'Dragonite Mega': 'Mega Dragonite',
  'Mewtwo Mega X': 'Mega Mewtwo X',
  'Mewtwo Mega Y': 'Mega Mewtwo Y',

  'Meganium Mega': 'Mega Meganium',
  'Feraligatr Mega': 'Mega Feraligatr',
  'Ampharos Mega': 'Mega Ampharos',
  'Steelix Mega': 'Mega Steelix',
  'Scizor Mega': 'Mega Scizor',
  'Heracross Mega': 'Mega Heracross',
  'Skarmory Mega': 'Mega Skarmory',
  'Houndoom Mega': 'Mega Houndoom',
  'Tyranitar Mega': 'Mega Tyranitar',

  'Sceptile Mega': 'Mega Sceptile',
  'Blaziken Mega': 'Mega Blaziken',
  'Swampert Mega': 'Mega Swampert',
  'Gardevoir Mega': 'Mega Gardevoir',
  'Sableye Mega': 'Mega Sableye',
  'Mawile Mega': 'Mega Mawile',
  'Aggron Mega': 'Mega Aggron',
  'Medicham Mega': 'Mega Medicham',
  'Manectric Mega': 'Mega Manectric',
  'Sharpedo Mega': 'Mega Sharpedo',
  'Camerupt Mega': 'Mega Camerupt',
  'Altaria Mega': 'Mega Altaria',
  'Banette Mega': 'Mega Banette',
  'Chimecho Mega': 'Mega Chimecho',
  'Absol Mega': 'Mega Absol',
  'Absol Mega Z': 'Mega Absol Z',
  'Glalie Mega': 'Mega Glalie',
  'Salamence Mega': 'Mega Salamence',
  'Metagross Mega': 'Mega Metagross',
  'Latias Mega': 'Mega Latias',
  'Latios Mega': 'Mega Latios',
  'Rayquaza Mega': 'Mega Rayquaza',

  'Staraptor Mega': 'Mega Staraptor',
  'Lopunny Mega': 'Mega Lopunny',
  'Garchomp Mega': 'Mega Garchomp',
  'Garchomp Mega Z': 'Mega Garchomp Z',
  'Lucario Mega': 'Mega Lucario',
  'Lucario Mega Z': 'Mega Lucario Z',
  'Abomasnow Mega': 'Mega Abomasnow',
  'Gallade Mega': 'Mega Gallade',
  'Froslass Mega': 'Mega Froslass',
  'Heatran Mega': 'Mega Heatran',
  'Darkrai Mega': 'Mega Darkrai',

  'Emboar Mega': 'Mega Emboar',
  'Excadrill Mega': 'Mega Excadrill',
  'Audino Mega': 'Mega Audino',
  'Scolipede Mega': 'Mega Scolipede',
  'Scrafty Mega': 'Mega Scrafty',
  'Eelektross Mega': 'Mega Eelektross',
  'Chandelure Mega': 'Mega Chandelure',
  'Golurk Mega': 'Mega Golurk',

  'Chesnaught Mega': 'Mega Chesnaught',
  'Delphox Mega': 'Mega Delphox',
  'Greninja Mega': 'Mega Greninja',
  'Pyroar Mega': 'Mega Pyroar',
  'Floette Mega': 'Mega Floette',
  'Meowstic Mega': 'Mega Meowstic',
  'Malamar Mega': 'Mega Malamar',
  'Barbaracle Mega': 'Mega Barbaracle',
  'Dragalge Mega': 'Mega Dragalge',
  'Hawlucha Mega': 'Mega Hawlucha',
  'Zygarde Mega': 'Mega Zygarde',
  'Diancie Mega': 'Mega Diancie',

  'Crabominable Mega': 'Mega Crabominable',
  'Minior Red': 'Minior',
  'Minior Red Meteor': 'Minior Meteor',
  'Golisopod Mega': 'Mega Golisopod',
  'Drampa Mega': 'Mega Drampa',
  'Magearna Mega': 'Mega Magearna',
  'Zeraora Mega': 'Mega Zeraora',

  'Falinks Mega': 'Mega Falinks',

  'Scovillain Mega': 'Mega Scovillain',
  'Glimmora Mega': 'Mega Glimmora',
  'Tatsugiri Mega': 'Mega Tatsugiri',
  'Baxcalibur Mega': 'Mega Baxcalibur',
};
export const replaceSpecialNames = (text: string): string => {
  let result = text;

  // Replace each name
  Object.entries(NAME_REPLACEMENTS).forEach(([plainName, formattedName]) => {
    const escapedName = plainName.replaceAll(/[.*+?^${}()|[\]\\]/g, (char) => `\\${char}`);
    const regex = new RegExp(String.raw`\b${escapedName}\b`, 'g');
    result = result.replace(regex, formattedName);
  });

  return result;
};

export const fixPokeApiName = (text: string) => {
  return replaceSpecialNames(kebabToCapitalized(text));
};

export const capitalizeFirstLetter = (text: string) => {
  return text.charAt(0).toUpperCase() + text.slice(1);
};

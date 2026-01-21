import type { Pokemonevolution, Pokemonstat } from '@/common/graphql/PokemonQuery';
import { kebabToCapitalized } from './textManipulation';

export const getPokemonStats = (pokemonStats: Pokemonstat[]) => {
  let stats = { 'hp': 0, 'attack': 0, 'defense': 0, 'special-attack': 0, 'special-defense': 0, 'speed': 0, 'total': 0 };
  let total = 0;
  pokemonStats.forEach((stat) => {
    total += stat.base_stat;
    stats = { ...stats, [stat.stat.name]: stat.base_stat, total: total };
  });
  return stats;
};

const evolutionMethodExceptions = new Map([
  // Eeveelutions
  ['Espeon', ['Level up with high friendship at day']],
  ['Umbreon', ['Level up with high friendship at night']],
  ['Leafeon', ['Level up near Moss Rock', 'Use Leaf Stone']],
  ['Glaceon', ['Level up near Ice Rock', 'Use Ice Stone']],
  ['Sylveon', ['Level up with high friendship and a Fairy-type move']],
  // Megas

  ['Mega Venusaur', ['Holding Venusaurite']],
  ['Mega Charizard X', ['Holding Charizardite X']],
  ['Mega Charizard Y', ['Holding Charizardite Y']],
  ['Mega Blastoise', ['Holding Blastoiseite']],
  ['Mega Beedrill', ['Holding Beedrillite']],
  ['Mega Pidgeot', ['Holding Pidgeotite']],
  ['Mega Raichu X', ['Holding Raichunite X ']],
  ['Mega Raichu Y', ['Holding Raichunite Y']],
  ['Mega Clefable', ['Holding Clefablite']],
  ['Mega Alakazam', ['Holding Alakazite']],
  ['Mega Victreebel', ['Holding Victreebelite']],
  ['Mega Slowbro', ['Holding Slowbronite']],
  ['Mega Gengar', ['Holding Gengarite']],
  ['Mega Kangaskhan', ['Holding Kangaskhanite']],
  ['Mega Starmie', ['Holding Starminite']],
  ['Mega Pinsir', ['Holding Pinsirite']],
  ['Mega Gyarados', ['Holding Gyaradosite']],
  ['Mega Aerodactyl', ['Holding Aerodactylite']],
  ['Mega Dragonite', ['Holding Dragoninite']],
  ['Mega Mewtwo X', ['Holding Mewtwonite X']],
  ['Mega Mewtwo Y', ['Holding Mewtwonite Y']],

  ['Mega Meganium', ['Holding Meganiumite']],
  ['Mega Feraligatr', ['Holding Feraligite']],
  ['Mega Ampharos', ['Holding Ampharosite']],
  ['Mega Steelix', ['Holding Steelixite']],
  ['Mega Scizor', ['Holding Scizorite']],
  ['Mega Heracross', ['Holding Heracronite']],
  ['Mega Skarmory', ['Holding Skarmorite']],
  ['Mega Houndoom', ['Holding Houndoominite']],
  ['Mega Tyranitar', ['Holding Tyranitarite']],

  ['Mega Sceptile', ['Holding Sceptilite']],
  ['Mega Blaziken', ['Holding Blazikenite']],
  ['Mega Swampert', ['Holding Swampertite']],
  ['Mega Gardevoir', ['Holding Gardevoirite']],
  ['Mega Sableye', ['Holding Sablenite']],
  ['Mega Mawile', ['Holding Mawilite']],
  ['Mega Aggron', ['Holding Aggronite']],
  ['Mega Medicham', ['Holding Medichamite']],
  ['Mega Manectric', ['Holding Manectite']],
  ['Mega Sharpedo', ['Holding Sharpedonite']],
  ['Mega Camerupt', ['Holding Cameruptite']],
  ['Mega Altaria', ['Holding Altarianite']],
  ['Mega Banette', ['Holding Banettite']],
  ['Mega Chimecho', ['Holding Chimechite']],
  ['Mega Absol', ['Holding Absolite']],
  ['Mega Absol Z', ['Holding Absolite Z']],
  ['Mega Glalie', ['Holding Glalitite']],
  ['Mega Salamence', ['Holding Salamencite']],
  ['Mega Metagross', ['Holding Metagrossite']],
  ['Mega Latias', ['Holding Latiasite']],
  ['Mega Latios', ['Holding Latiosite']],
  ['Kyogre Primal', ['Holding Blue Orb']],
  ['Groudon Primal', ['Holding Red Orb']],
  ['Mega Rayquaza', ['Know Dragon Ascent']],

  ['Mega Staraptor', ['Holding Staraptite']],
  ['Mega Lopunny', ['Holding Lopunnite']],
  ['Mega Garchomp', ['Holding Garchompite']],
  ['Mega Garchomp Z', ['Holding Garchompite Z']],
  ['Mega Lucario', ['Holding Lucarionite']],
  ['Mega Lucario Z', ['Holding Lucarionite Z']],
  ['Mega Abomasnow', ['Holding Abomasite']],
  ['Mega Gallade', ['Holding Galladite']],
  ['Mega Froslass', ['Holding Froslassite']],
  ['Mega Heatran', ['Holding Heatranite']],
  ['Mega Darkrai', ['Holding Darkranite']],

  ['Mega Emboar', ['Holding Emboarite']],
  ['Mega Excadrill', ['Holding Excadrite']],
  ['Mega Audino', ['Holding Audinite']],
  ['Mega Scolipede', ['Holding Scolipite']],
  ['Mega Scrafty', ['Holding Scraftinite']],
  ['Mega Eelektross', ['Holding Eelektrossite']],
  ['Mega Chandelure', ['Holding Chandelurite']],
  ['Mega Golurk', ['Holding Golurkite']],

  ['Mega Chesnaught', ['Holding Chesnaughtite']],
  ['Mega Delphox', ['Holding Delphoxite']],
  ['Mega Greninja', ['Holding Greninjite']],
  ['Mega Pyroar', ['Holding Pyroarite']],
  ['Mega Floette', ['Holding Floettite']],
  ['Mega Meowstic', ['Holding Meowsticite']],
  ['Mega Malamar', ['Holding Malamarite']],
  ['Mega Barbaracle', ['Holding Barbaracite']],
  ['Mega Dragalge', ['Holding Dragalgite']],
  ['Mega Hawlucha', ['Holding Hawluchanite']],
  ['Mega Zygarde', ['Holding Zygardite']],
  ['Mega Diancie', ['Holding Diancite']],

  ['Mega Crabominable', ['Holding Crabominite']],
  ['Mega Golisopod', ['Holding Golisopite']],
  ['Mega Drampa', ['Holding Drampanite']],
  ['Mega Magearna', ['Holding Magearnite']],
  ['Mega Zeraora', ['Holding Zeraorite']],

  ['Mega Falinks', ['Holding Falinksite']],

  ['Mega Scovillain', ['Holding Scovillainite']],
  ['Mega Glimmora', ['Holding Glimmoranite']],
  ['Mega Tatsugiri', ['Holding Tatsugirinite']],
  ['Mega Baxcalibur', ['Holding Baxcalibrite']],
  // Kanto
  ['Chansey', ['Level up holding Oval Stone at day']],
  ['Hitmonlee', ['Level 20 (Attack > Defense)']],
  ['Hitmonchan', ['Level 20 (Attack < Defense)']],
  ['Chansey', ['Level up holding Oval Stone at day']],
  ['Slowbro Galar', ['Use Galarica Cuff on Slowpoke Galar']],
  // Johto
  ['Slowking', ["Trade holding King's Rock"]],
  ['Slowking Galar', ['Use Galarica Wreath on Slowpoke Galar']],
  ['Politoed', ["Trade holding King's Rock"]],
  ['Steelix', ['Trade holding Metal Coat']],
  ['Scizor', ['Trade holding Metal Coat']],
  ['Kingdra', ['Trade holding Dragon Scale']],
  ['Porygon2', ['Trade holding Upgrade']],
  ['Mantine', ['Level up with Remoraid in party']],
  ['Hitmontop', ['Level 20 (Attack = Defense)']],

  // Hoenn
  ['Shedinja', ['Evolve Nincada with space in party and a Poke Ball in bag']],
  ['Milotic', ['Level up with high (170+) Beauty', 'Trade holding Prism Scale']],
  ['Huntail', ['Trade holding Deep Sea Tooth']],
  ['Gorebyss', ['Trade holding Deep Sea Scale']],
  // Sinnoh
  ['Weavile', ['Level up holding Razor Claw at night']],
  ['Magnezone', ['Level up in areas with a special magnetic field', 'Use Thunder Stone']],
  ['Rhyperior', ['Trade holding Protector']],
  ['Electivire', ['Trade holding Electirizer']],
  ['Magmortar', ['Trade holding Magmarizer']],
  ['Gliscor', ['Level up holding Razor Fang at night']],
  ['Porygon-Z', ['Trade holding Dubious Disc']],
  ['Probopass', ['Level up in areas with a special magnetic field', 'Use Thunder Stone']],
  ['Dusknoir', ['Trade holding Reaper Cloth']],
  ['Dialga Origin Forme', ['Holding an Adamant Crystal']],
  ['Palkia Origin Forme', ['Holding a Lustrous Globe']],
  ['Giratina Origin Forme', ['While in Distortion World', 'Holding a Griseous Core']],
  // Unova
  ['Escavalier', ['Trade for Shelmet']],
  ['Accelgor', ['Trade for Karrablast']],
  ['Black Kyurem', ['Use DNA Splicers with Zekrom']],
  ['White Kyurem', ['Use DNA Splicers with Reshiram']],

  // Kalos
  ['Aromatisse', ['Trade holding Sachet']],
  ['Slurpuff', ['Trade Whipped Dream']],
  ['Pangoro', ['Level 32 with a Dark-type Pokémon in the party']],
  ['Goodra', ['Level 50 during rain']],
  ['Malamar', ['Level 30 while holding game system upside-down']],
  // Alola
  ['Raichu Alola', ['Use Thunder Stone in Alola']],
  ['Exeggutor Alola', ['Use Leaf Stone in Alola']],
  ['Marowak Alola', ['Level 28 at night in Alola']],
  ['Vikavolt', ['Level up with high friendship and a Electric-type move', 'Use Thunder Stone']],
  ['Crabominable', ['Level up at Mount Lanakila', 'Use Ice Stone']],
  ['Lycanroc Dusk', ['Level 25 at dusk from Own Tempo Rockruff']],
  ['Solgaleo', ['Level 53 in Sun, Ultra Sun, Sword, or Scarlet']],
  ['Lunala', ['Level 53 in Moon, Ultra Moon, Shield, or Violet']],
  ['Dusk Mane Necrozma', ['Use N-Solarizer with Solgaleo']],
  ['Dawn Wings Necrozma', ['Use N-Lunarizer with Lunala']],
  ['Ultra Necrozma', ['Ultra Burst Dusk Mane Necrozma or Dawn Wings Necrozma while holding Ultranecrozium Z']],
  // Galar
  ["Sirfetch'd", ['Land three critical hits in one battle']],
  ['Weezing Galar', ['Level 35 in Galar']],
  ['Mr. Mime Galar', ['Level up knowing Mimic in Galar']],
  [
    'Runerigus',
    [
      'Go through the stone arch found at the Dusty Bowl or under the bridge at Coulant Waterway after taking at least 49 HP in damage from attacks without fainting',
    ],
  ],
  ['Ice Rider Calyrex', ['Use Reins of Unity with Glastrier']],
  ['Shadow Rider Calyrex', ['Use Reins of Unity with Spectrier']],
  ['Urshifu Single Strike', ['Interact with Scroll of Darkness']],
  ['Urshifu Rapid Strike', ['Interact with Scroll of Waters']],
  // Hisui
  ['Typhlosion Hisui', ['Level 35 in Hisui']],
  ['Samurott Hisui', ['Level 36 in Hisui']],
  ['Lilligant Hisui', ['Use Sun Stone in Hisui']],
  ['Braviary Hisui', ['Level 54 in Hisui']],
  ['Sliggoo Hisui', ['Level 40 in Hisui']],
  ['Goodra Hisui', ['Level 50 during rain']],
  ['Avalugg Hisui', ['Level 37 in Hisui']],
  ['Decidueye Hisui', ['Level 36 in Hisui']],
  ['Wyrdeer', ['Use Psyshield Bash in the agile style 20 times']],
  ['Ursaluna', ['Use Peat Block during a full moon']],
  ['Overqwil', ['Use Barb Barrage in the strong style 20 times', 'Level up knowing Barb Barrage']],
  ['Sneasler', ['Level up holding Razor Claw at day']],
  ['Basculegion Male', ['Level up White-Striped Basculin after losing at least 294 HP from recoil damage']],
  ['Basculegion Female', ['Level up White-Striped Basculin after losing at least 294 HP from recoil damage']],
  // Paldea
  ['Brambleghast', ["Level up whilst outside of its Poké Ball after walking 1,000 steps using the Let's Go! feature"]],
  ['Pawmot', ["Level up whilst outside of its Poké Ball after walking 1,000 steps using the Let's Go! feature"]],
  ['Rabsca', ["Level up whilst outside of its Poké Ball after walking 1,000 steps using the Let's Go! feature"]],
  ['Palafin', ['Level 38 while in a Union Circle group']],
  ['Kingambit', ["Level up after defeating three Bisharp that hold a Leader's Crest"]],
  ['Gholdengo', ['Level up with 999 Gimmighoul Coins in the Bag']],
  ['Ursaluna Bloodmoon', []],
  ['Annihilape', ['Level up after using Rage Fist 20 times']],
  ['Dipplin', ['Use Syrupy Apple']],
  ['Hydrapple', ['Level up Dipplin knowing Dragon Cheer']],
]);

export const getPokemonEvolutionMethod = (pokemonForm: string, evolution: Pokemonevolution): string[] => {
  const evolutionTrigger = evolution?.evolutiontrigger;

  if (evolutionMethodExceptions.has(pokemonForm)) {
    return evolutionMethodExceptions.get(pokemonForm) ?? [];
  }

  if (evolutionTrigger?.name === 'level-up') {
    const minLevel = evolution?.min_level;
    const minHappiness = evolution?.min_happiness;
    const move = evolution?.move;
    const timeOfDay = evolution?.time_of_day;
    const genderId = evolution?.gender_id;

    const evolutionText = [
      'Level',
      minLevel ? ` ${minLevel}` : '',
      minHappiness ? ' up with high friendship' : '',
      move ? ` up knowing ${kebabToCapitalized(move?.name)}` : '',
      timeOfDay ? ` at ${timeOfDay}` : '',
      genderId === 1 ? ' Female only' : genderId === 2 ? ' Male only' : '',
    ]
      .filter(Boolean)
      .join(' ');

    return [evolutionText.trim()];
  }

  if (evolutionTrigger?.name === 'trade') {
    const item = evolution?.item;

    const evolutionText = ['Trade', item ? ` with ${kebabToCapitalized(item?.name)}` : ''].filter(Boolean).join(' ');

    return [evolutionText.trim()];
  }

  if (evolutionTrigger?.name === 'use-item') {
    const item = evolution?.item;
    const genderId = evolution?.gender_id;

    const evolutionText = [`Use ${kebabToCapitalized(item?.name)}`, genderId === 1 ? ' Female only' : genderId === 2 ? ' Male only' : '']
      .filter(Boolean)
      .join(' ');

    return [evolutionText.trim()];
  }

  return [''];
};

export const POKEMON_TYPES = {
  '1': 'normal',
  '10': 'fire',
  '2': 'fighting',
  '11': 'water',
  '3': 'flying',
  '12': 'grass',
  '4': 'poison',
  '13': 'electric',
  '5': 'ground',
  '14': 'psychic',
  '6': 'rock',
  '15': 'ice',
  '7': 'bug',
  '16': 'dragon',
  '8': 'ghost',
  '17': 'dark',
  '9': 'steel',
  '18': 'fairy',
  // '19': 'stellar',
} as const;

export type PokemonType = keyof typeof POKEMON_TYPES;

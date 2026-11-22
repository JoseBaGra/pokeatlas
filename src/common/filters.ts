import { PokemonData } from './graphql/PokemonByTypeQuery';

export const CUSTOM_ORDER = {
  'zygarde-50': 0,
  'zygarde-10': 1,
  'zygarde-complete': 2,
  'zygarde-mega': 3,
  'maushold-family-of-three': 4,
  'maushold-family-of-four': 5,
};

export const filterPokemonByType = (
  pokemonData: PokemonData[],
  type1: string,
  type2: string,
): PokemonData[] => {
  const filtered =
    type1 === type2 && type1 !== 'any'
      ? pokemonData.filter(
          (pokemon) =>
            pokemon.pokemontypes.length === 1 && pokemon.pokemontypes[0].type.name === type1,
        )
      : pokemonData;

  return filtered.toSorted((a, b) => {
    const aOrder = CUSTOM_ORDER[a.name as keyof typeof CUSTOM_ORDER];
    const bOrder = CUSTOM_ORDER[b.name as keyof typeof CUSTOM_ORDER];

    if (aOrder !== undefined && bOrder !== undefined) {
      return aOrder - bOrder;
    }

    return a.pokemon_species_id === b.pokemon_species_id
      ? Number(a.id) - Number(b.id)
      : Number(a.pokemon_species_id) - Number(b.pokemon_species_id);
  });
};

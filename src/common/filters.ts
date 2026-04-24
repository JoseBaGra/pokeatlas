import { PokemonData } from './graphql/PokemonByTypeQuery';

export const filterPokemonByType = (pokemonData: PokemonData[], type1: string, type2: string): PokemonData[] => {
  const filtered =
    type1 === type2 && type1 !== 'any'
      ? pokemonData.filter((pokemon) => pokemon.pokemontypes.length === 1 && pokemon.pokemontypes[0].type.name === type1)
      : pokemonData;

  return filtered.toSorted((a, b) =>
    a.pokemon_species_id === b.pokemon_species_id ? Number(a.id) - Number(b.id) : Number(a.pokemon_species_id) - Number(b.pokemon_species_id),
  );
};

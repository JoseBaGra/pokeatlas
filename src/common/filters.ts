import { PokemonData } from './graphql/PokemonByTypeQuery';

export const filterPokemonByType = (pokemonData: PokemonData[], type1: string, type2: string) => {
  let newPokemonData = pokemonData;

  if (type1 === type2) {
    if (type1 !== 'any') {
      newPokemonData = pokemonData.filter((pokemon) => {
        if (pokemon.pokemontypes.length === 1) {
          return pokemon.pokemontypes[0].type.name === type1;
        }
        return false;
      });
    }
  }

  return newPokemonData.toSorted((a, b) => Number(a.pokemon_species_id) - Number(b.pokemon_species_id));
};

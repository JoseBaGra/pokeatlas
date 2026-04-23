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

  console.log(newPokemonData);

  return newPokemonData.toSorted((a, b) => {
    if (a.pokemon_species_id === b.pokemon_species_id) {
      return Number(a.id) - Number(b.id); // order for megas and regionals forms after the original one
    }
    return Number(a.pokemon_species_id) - Number(b.pokemon_species_id);
  });
};

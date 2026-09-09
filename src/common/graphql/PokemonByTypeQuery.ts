import { gql } from '@apollo/client';
import { unwantedPokemon } from './commons';

export interface PokemonByTypeData {
  pokemon: PokemonData[];
}

export interface PokemonData {
  id: string;
  is_default: boolean;
  name: string;
  pokemon_species_id: string;
  pokemontypes: PokemonTypes[];
  pokemonsprites: Pokemonsprite[];
}

interface Pokemonsprite {
  id: number;
  pokemon_id: number;
  sprites: Sprites;
}

interface Sprites {
  other: Other;
  back_shiny: string;
  back_female: null | string;
  front_shiny: string;
  back_default: string;
  front_female: null | string;
  front_default: string;
  back_shiny_female: null | string;
  front_shiny_female: null | string;
}

interface Other {
  'official-artwork': OfficialArtwork;
  'home': OfficialArtwork;
}

interface OfficialArtwork {
  front_shiny: string;
  front_default: string;
}

interface PokemonTypes {
  type_id: number;
  type: Type;
}

interface Type {
  name: string;
}

export const getPokemonByType = gql`
  query getPokemonByType($type1: Int!, $type2: Int!) {
    pokemon(
      where: {
        _and: [
          { pokemontypes: { type_id: { _eq: $type1 } } }
          { pokemontypes: { type_id: { _eq: $type2 } } }
          ${unwantedPokemon}
        ]
      }
    ) {
      id
      is_default
      name
      pokemon_species_id
      pokemontypes {
        type_id
        type {
          name
        }
      }
      pokemonsprites {
        id
        pokemon_id
        sprites
      }
    }
  }
`;

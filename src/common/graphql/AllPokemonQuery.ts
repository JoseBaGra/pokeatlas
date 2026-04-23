import { gql } from '@apollo/client';
import { unwantedPokemon } from './commons';

export const getAllPokemon = gql`
  query getAllPokemon {
    pokemon(
      where: {
        _and: [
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

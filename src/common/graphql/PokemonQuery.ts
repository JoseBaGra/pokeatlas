import { gql } from '@apollo/client';
import { unwantedPokemon } from './commons';

export interface PokemonWithEvolutions {
  pokemon: DataPokemon[];
}

export interface DataPokemon {
  id: number;
  pokemon_species_id: number;
  name: string;
  height: number;
  weight: number;
  pokemonabilities: Pokemonability[];
  pokemontypes: Pokemontype[];
  pokemonstats: Pokemonstat[];
  pokemonsprites: Pokemonsprite[];
  pokemonspecy: PokemonPokemonspecy;
}

export interface PokemonSpeciesNames {
  name: string;
}

export interface PokemonPokemonspecy {
  pokemonspeciesnames: PokemonSpeciesNames[];
  evolution_chain_id: number;
  evolutionchain: Evolutionchain;
}

export interface Evolutionchain {
  pokemonspecies: PokemonspecyElement[];
}

export interface PokemonspecyElement {
  id: number;
  name: string;
  evolves_from_species_id: number | null;
  pokemons: PokemonspecyPokemon[];
  pokemonevolutions: Pokemonevolution[];
}

export interface Pokemonevolution {
  min_level: number;
  min_happiness: null;
  min_beauty: null;
  min_affection: null;
  time_of_day: string;
  gender_id: null;
  item: Stat;
  location: null;
  move: Stat;
  evolutiontrigger: Stat;
}

export interface Stat {
  name: string;
}

export interface PokemonspecyPokemon {
  pokemonforms: Pokemonform[];
}

export interface Pokemonform {
  id: number;
  name: string;
  form_name: string;
  is_mega: boolean;
  is_battle_only: boolean;
  is_default: boolean;
  pokemon: DataPokemon;
}

export interface Pokemonsprite {
  sprites: Sprites;
}

export interface Sprites {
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

export interface Other {
  'official-artwork': OfficialArtwork;
  'home': OfficialArtwork;
}

export interface OfficialArtwork {
  front_shiny: string;
  front_default: string;
}

export interface Pokemonstat {
  base_stat: number;
  stat: Stat;
}

export interface Pokemontype {
  type_id: number;
  type: Stat;
}

export interface Pokemonability {
  is_hidden: boolean;
  ability: Ability;
}

export interface Ability {
  name: string;
  abilityeffecttexts: Abilityeffecttext[];
}

export interface Abilityeffecttext {
  short_effect: string;
}

export const getPokemonWithEvolutions = gql`
  query PokemonWithEvolutionsFormsStatsAndSprites($pokemonId: Int!) {
    pokemon(where: { id: { _eq: $pokemonId } }) {
      id
      pokemon_species_id
      name
      height
      weight
      pokemontypes {
        type_id
        type {
          name
        }
      }
      pokemonstats {
        base_stat
        stat {
          name
        }
      }
      pokemonsprites {
        sprites
      }
      pokemonabilities {
        is_hidden
        ability {
          name
          abilityeffecttexts(where: { language_id: { _eq: 9 } }) {
            short_effect
          }
        }
      }
      pokemonspecy {
        pokemonspeciesnames(
          where: {
            _or: [ 
            { language_id: { _eq: 1 } } # japanese-hiragana
            { language_id: { _eq: 2 } } # japanese-romanji
            ]
          }
        ) {
          name
        }
        evolution_chain_id
        evolutionchain {
          pokemonspecies(order_by: { order: asc }) {
            id
            name
            evolves_from_species_id
            pokemons(
              where: {
                _and: [
                  ${unwantedPokemon}
                ]
              }
            ) {
              pokemonforms {
                id
                name
                form_name
                is_mega
                is_battle_only
                is_default
                pokemon {
                  id
                  pokemonsprites {
                    sprites
                  }
                  pokemonstats {
                    base_stat
                    stat {
                      name
                    }
                  }
                  pokemontypes {
                    type_id
                    type {
                      name
                    }
                  }
                }
              }
            }
            pokemonevolutions {
              min_level
              min_happiness
              min_beauty
              min_affection
              time_of_day
              gender_id
              item {
                name
              }
              location {
                name
              }
              move {
                name
              }
              evolutiontrigger {
                name
              }
            }
          }
        }
      }
    }
  }
`;

import { gql } from '@apollo/client';
import { unwantedPokemon } from './commons';

export interface PokemonWithEvolutions {
  pokemon: Pokemon[];
  pokemonspeciesflavortext: SpeciesFlavorText[];
}

export interface SpeciesFlavorText {
  flavor_text: string;
}

export interface Pokemon {
  id: number;
  pokemon_species_id: number;
  name: string;
  height: number;
  weight: number;
  pokemontypes: PokemonType[];
  pokemonabilities: PokemonAbility[];
  pokemonstats: PokemonStat[];
  pokemonsprites: PokemonSprites[];
  pokemonspecy: PokemonSpecies;
  pokemonforms: PokemonFormSummary[];
}

export interface NamedResource {
  name: string;
}

export interface PokemonType {
  type_id: number;
  type: NamedResource;
}

export interface PokemonStat {
  base_stat: number;
  stat: NamedResource;
}

export interface PokemonAbility {
  is_hidden: boolean;
  ability: Ability;
}

export interface Ability {
  name: string;
  abilityeffecttexts: AbilityEffectText[];
}

export interface AbilityEffectText {
  short_effect: string;
}

export interface PokemonSprites {
  sprites: Sprites;
}

export interface Sprites {
  front_default: string;
  front_shiny: string;
  front_female: null | string;
  front_shiny_female: null | string;
  back_default: string;
  back_shiny: string;
  back_female: null | string;
  back_shiny_female: null | string;
  other: OtherSprites;
}

export interface OtherSprites {
  'official-artwork': FrontSprites;
  'home': FrontSprites;
}

export interface FrontSprites {
  front_default: string;
  front_shiny: string;
}

export interface PokemonFormSummary {
  id: number;
  pokemonformflavortexts: PokemonFormFlavorText[];
}

export interface PokemonFormFlavorText {
  flavor_text: string;
}

export interface PokemonSpecies {
  gender_rate: number;
  pokemonspeciesnames: SpeciesName[];
  evolution_chain_id: number;
  evolutionchain: EvolutionChain;
}

export interface SpeciesName {
  name: string;
  genus: string;
}

export interface EvolutionChain {
  pokemonspecies: EvolutionChainSpecies[];
}

export interface EvolutionChainSpecies {
  id: number;
  name: string;
  evolves_from_species_id: number | null;
  pokemonevolutions: PokemonEvolution[];
  pokemons: EvolutionChainPokemon[];
}

export interface PokemonEvolution {
  min_level: number;
  min_happiness: null;
  min_beauty: null;
  min_affection: null;
  time_of_day: string;
  gender_id: null;
  item: NamedResource;
  location: null;
  move: NamedResource;
  evolutiontrigger: NamedResource;
}

export interface EvolutionChainPokemon {
  pokemonforms: PokemonForm[];
}

export interface PokemonForm {
  id: number;
  name: string;
  form_name: string;
  is_default: boolean;
  is_mega: boolean;
  is_battle_only: boolean;
  pokemon: Pokemon;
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
            { language_id: { _eq: 9 } } # english
            ]
          }
        ) {
          name
          genus
        }
        gender_rate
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
      pokemonforms {
        id
        pokemonformflavortexts(where: { language_id: { _eq: 9 } } , limit: 1) {
          id
          flavor_text
        }
      }
    }
    pokemonspeciesflavortext (
      where: {
        _and: [
          { pokemon_species_id: { _eq: $pokemonId } }
          { language_id: { _eq: 9 } }
        ]
      }
      limit: 1
      order_by: { version_id: desc }
    ) {
      flavor_text
    }
  }
`;

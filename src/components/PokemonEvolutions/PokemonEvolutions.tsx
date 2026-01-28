import { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  getPokemonWithEvolutions,
  type Pokemonevolution,
  type Pokemontype,
  type PokemonWithEvolutions,
  type Sprites,
} from '@/common/graphql/PokemonQuery';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { capitalizeFirstLetter, fixPokeApiName } from '@/common/textManipulation';
import { useCurrentPokemonId, useLocalStoreActions } from '@/store/localStore';
import './PokemonEvolutions.scss';
import type { pokemonStats } from '../PokemonStatsTable/PokemonStatsTable';
import { getPokemonEvolutionMethod, getPokemonStats } from '@/common/pokemon';
import { useTabs } from '@chakra-ui/react';

interface PokemonEvolutions {
  [key: string]: Forms[];
}
interface Forms {
  id: string;
  name: string;
  types: Pokemontype[];
  stats: pokemonStats;
  sprites: Sprites;
  evolution: Pokemonevolution;
}

const pokebabyId = new Set([
  172, // Pichu
  173, // Clefa
  174, // Igglybuff
  175, // Togepi
  236, // Tyrogue
  238, // Smoochum
  239, // Elekid
  240, // Magby
  298, // Azurill
  360, // Wynaut
  406, // Budew
  433, // Chingling
  438, // Bonsly
  439, // Mime Jr
  440, // Happiny
  446, // Munchlax
  447, // Riolu
  458, // Mantyke
  848, // Toxel
]);

type Props = {
  tabs: ReturnType<typeof useTabs>;
};

const PokemonEvolutions = ({ tabs }: Props) => {
  const currentPokemonId = useCurrentPokemonId();
  const { setCurrentPokemonId } = useLocalStoreActions();
  const { data, loading } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });
  const [evolutions, setEvolutions] = useState<PokemonEvolutions>({});

  useEffect(() => {
    if (data) {
      // parse all evolutions and put them in an array with an array with all the forms of each evolution
      const evolutions = {} as PokemonEvolutions;
      data.pokemon[0].pokemonspecy.evolutionchain.pokemonspecies.forEach((evolution) => {
        const evolutionForms: Forms[] = [];
        let timesSkipped = 0;
        evolution.pokemons.forEach((form, evolutionFormIndex) => {
          if (form.pokemonforms.length > 0) {
            evolutionForms.push({
              id: String(form.pokemonforms[0].pokemon.id),
              name: fixPokeApiName(form.pokemonforms[0].name),
              types: form.pokemonforms[0].pokemon.pokemontypes,
              stats: getPokemonStats(form.pokemonforms[0].pokemon.pokemonstats),
              sprites: form.pokemonforms[0].pokemon.pokemonsprites[0]?.sprites,
              evolution: evolution.pokemonevolutions[evolutionFormIndex - timesSkipped] ?? evolution.pokemonevolutions[0],
            });
          } else {
            timesSkipped++;
          }
        });

        if (evolutions[evolution.evolves_from_species_id ?? 0] === undefined) {
          if (pokebabyId.has(evolution.evolves_from_species_id as number)) {
            if (evolutions[1]) {
              evolutions[1] = [...evolutions[1], ...evolutionForms] as Forms[];
              return;
            }
            evolutions[1] = evolutionForms;
            return;
          }
          evolutions[evolution.evolves_from_species_id ?? 0] = evolutionForms;
          return;
        }

        evolutions[evolution.evolves_from_species_id ?? 0] = [...evolutions[evolution.evolves_from_species_id ?? 0], ...evolutionForms] as Forms[];
      });

      setEvolutions(evolutions);
    }
  }, [data]);

  const createFormImage = (form: Forms) => {
    return (
      <ImageWithMultipleFallback
        className='pokemon-evolution-image'
        srcList={[
          form.sprites?.other?.['official-artwork']?.front_default ?? 'null1',
          form.sprites?.front_default ?? 'null2',
          '/assets/balls/poke-ball.svg',
        ]}
        alt={form.name}
      />
    );
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  if (!data) {
    return <div>No data available</div>;
  }

  return (
    <div className='pokemon-evolution-container'>
      <div className='pokemon-evolution-stats-definition-container'>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--hp'> HP</p>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--attack'>ATK</p>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--special-attack'>S.ATK</p>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--defense'>DEF</p>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--special-defense'>S.DEF</p>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--speed'>Speed</p>
        <p className='pokemon-evolution-stat-definition pokemon-evolution-stat-definition--total'>TOTAL</p>
      </div>
      <div className='pokemon-evolution-group-container'>
        {Object.keys(evolutions).map((evolutionKey: string) => {
          const evolution = evolutions[evolutionKey];
          return (
            <div className='pokemon-evolution-group' key={evolution[0].name}>
              {evolution.map((form) => (
                <div key={form.name} className='pokemon-evolution-form'>
                  <p>
                    <b>{form.name}</b>
                  </p>

                  <div className='pokemon-evolution-image-stats-container'>
                    {String(form.id) === String(currentPokemonId) ? (
                      createFormImage(form)
                    ) : (
                      <button
                        className='pokemon-evolution-button-image'
                        onClick={() => {
                          tabs.setValue('description');
                          setCurrentPokemonId(form.id);
                        }}
                      >
                        {createFormImage(form)}
                      </button>
                    )}

                    <div className='pokemon-evolution-stats-container'>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--hp'>{form.stats.hp}</p>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--attack'>{form.stats.attack}</p>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--special-attack'>{form.stats['special-attack']}</p>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--defense'>{form.stats.defense}</p>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--special-defense'>{form.stats['special-defense']}</p>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--speed'>{form.stats.speed}</p>
                      <p className='pokemon-evolution-stat pokemon-evolution-stat--total'>{form.stats.total}</p>
                    </div>
                  </div>
                  <div className='pokemon-evolution-types-method-container'>
                    <div className='pokemon-evolution-types-container'>
                      {form.types?.map((type) => (
                        <div key={type.type.name} className={`pokemon-evolution-type pokemon-evolution-type--${type.type.name}`}>
                          <img className='typeButton_icon' src={`/assets/types/${type.type.name}.svg`} alt={`type icon`} />
                          <span>{capitalizeFirstLetter(type.type.name)}</span>
                        </div>
                      ))}
                    </div>
                    <div className='pokemon-evolution-methods'>
                      {getPokemonEvolutionMethod(form.name, form.evolution).map((method) => (
                        <p className='pokemon-evolution-method' key={method}>
                          {method}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PokemonEvolutions;

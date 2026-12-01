import { useEffect, useState } from 'react';
import { useQuery } from '@apollo/client/react';
import {
  getPokemonWithEvolutions,
  type PokemonEvolution,
  type PokemonType,
  type PokemonWithEvolutions,
  type Sprites,
} from '@/common/graphql/PokemonQuery';
import { CUSTOM_ORDER } from '@/common/filters';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { capitalizeFirstLetter, fixPokeApiName } from '@/common/textManipulation';
import PokemonName from '../PokemonName/PokemonName';
import { useCurrentPokemonId, useLocalStoreActions, useShowShiny } from '@/store/localStore';
import './PokemonEvolutions.scss';
import type { pokemonStats } from '../PokemonStatsTable/PokemonStatsTable';
import { getPokemonEvolutionMethod, getPokemonStats } from '@/common/pokemon';
import { useTabs } from '@chakra-ui/react';
import FALLBACK_POKEBALL from '@/assets/balls/poke-ball.svg?url';
import FALLBACK_ULTRABALL from '@/assets/balls/ultra-ball.svg?url';

const BABY_POKEMON_IDS = new Set([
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

const STAT_DEFINITIONS = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'ATK' },
  { key: 'special-attack', label: 'S.ATK' },
  { key: 'defense', label: 'DEF' },
  { key: 'special-defense', label: 'S.DEF' },
  { key: 'speed', label: 'Speed' },
  { key: 'total', label: 'TOTAL' },
] as const;

interface Forms {
  id: string;
  name: string;
  types: PokemonType[];
  stats: pokemonStats;
  sprites: Sprites;
  evolution: PokemonEvolution;
}

interface PokemonEvolutions {
  [key: string]: Forms[];
}

type Props = {
  tabs: ReturnType<typeof useTabs>;
};

const buildEvolutions = (data: PokemonWithEvolutions): PokemonEvolutions => {
  const evolutions = {} as PokemonEvolutions;

  data.pokemon[0].pokemonspecy.evolutionchain.pokemonspecies.forEach((evolution) => {
    const newPokemonOrder = evolution.pokemons.toSorted((pokemon1, pokemon2) => {
      const pokemon1Form = pokemon1.pokemonforms[0];
      const pokemon2Form = pokemon2.pokemonforms[0];
      return (
        (CUSTOM_ORDER[pokemon1Form.name as keyof typeof CUSTOM_ORDER] ?? pokemon1Form.id) -
        (CUSTOM_ORDER[pokemon2Form.name as keyof typeof CUSTOM_ORDER] ?? pokemon2Form.id)
      );
    });

    const forms: Forms[] = [];
    let timesSkipped = 0;

    newPokemonOrder.forEach((form, index) => {
      if (form.pokemonforms.length === 0) {
        timesSkipped++;
        return;
      }

      const { pokemon, name } = form.pokemonforms[0];
      forms.push({
        id: String(pokemon.id),
        name: fixPokeApiName(name),
        types: pokemon.pokemontypes,
        stats: getPokemonStats(pokemon.pokemonstats),
        sprites: pokemon.pokemonsprites[0]?.sprites,
        evolution:
          evolution.pokemonevolutions[index - timesSkipped] ?? evolution.pokemonevolutions[0],
      });
    });

    const parentId = evolution.evolves_from_species_id ?? 0;
    const isBaby = BABY_POKEMON_IDS.has(evolution.evolves_from_species_id as number);
    const groupKey = isBaby ? 1 : parentId;

    evolutions[groupKey] = evolutions[groupKey] ? [...evolutions[groupKey], ...forms] : forms;
  });

  return evolutions;
};

const PokemonEvolutions = ({ tabs }: Props) => {
  const currentPokemonId = useCurrentPokemonId();
  const showShiny = useShowShiny();
  const { setCurrentPokemonId } = useLocalStoreActions();
  const [evolutions, setEvolutions] = useState<PokemonEvolutions>({});

  const { data, loading } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });

  useEffect(() => {
    if (!data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEvolutions(buildEvolutions(data));
  }, [data]);

  const createFormImage = (form: Forms, showShiny: boolean) => {
    const isTerapagosStellar = form.name === 'Terapagos Stellar';
    return (
      <ImageWithMultipleFallback
        className='pokemon-evolution-image'
        srcList={
          showShiny
            ? [
                form.sprites?.other?.['official-artwork']?.front_shiny ?? 'null1',
                (isTerapagosStellar
                  ? form.sprites?.front_shiny
                  : form.sprites?.other?.home?.front_shiny) ?? 'null2',
                FALLBACK_ULTRABALL,
              ]
            : [
                form.sprites?.other?.['official-artwork']?.front_default ?? 'null1',
                form.sprites?.other?.home?.front_default ?? 'null2',
                FALLBACK_POKEBALL,
              ]
        }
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
        {STAT_DEFINITIONS.map(({ key, label }) => (
          <p
            key={key}
            className={`pokemon-evolution-stat-definition pokemon-evolution-stat-definition--${key}`}
          >
            {label}
          </p>
        ))}
      </div>
      <div className='pokemon-evolution-group-container'>
        {Object.keys(evolutions).map((evolutionKey: string) => {
          const evolution = evolutions[evolutionKey];
          return (
            <div className='pokemon-evolution-group' key={evolution[0].name}>
              {evolution.map((form) => (
                <div key={form.name} className='pokemon-evolution-form'>
                  <p>
                    <b>
                      <PokemonName name={form.name} />
                    </b>
                  </p>

                  <div className='pokemon-evolution-image-stats-container'>
                    <button
                      className='pokemon-evolution-button-image'
                      onClick={() => {
                        tabs.setValue('description');
                        if (form.id === currentPokemonId) return;
                        setCurrentPokemonId(form.id);
                      }}
                    >
                      {createFormImage(form, showShiny)}
                    </button>

                    <div className='pokemon-evolution-stats-container'>
                      {STAT_DEFINITIONS.map(({ key }) => (
                        <p
                          key={key}
                          className={`pokemon-evolution-stat pokemon-evolution-stat--${key}`}
                        >
                          {form.stats[key]}
                        </p>
                      ))}
                    </div>
                  </div>

                  <div className='pokemon-evolution-types-method-container'>
                    <div className='pokemon-evolution-types-container'>
                      {form.types?.map((type) => (
                        <div
                          key={type.type.name}
                          className={`pokemon-evolution-type pokemon-evolution-type--${type.type.name}`}
                        >
                          <img
                            className='typeButton_icon'
                            src={`/assets/types/${type.type.name}.svg`}
                            alt={`type icon`}
                          />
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

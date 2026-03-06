import { useCurrentPokemonId } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import TypeLabel from '../TypeLabel/TypeLabel';
import { useEffect, useState } from 'react';
import { getPokemonWithEvolutions, type PokemonWithEvolutions } from '@/common/graphql/PokemonQuery';
import { fixPokeApiName } from '@/common/textManipulation';
import { kgToLbs, metersToFeetInches } from '@/common/conversions';
import PokemonStatsTable from '../PokemonStatsTable/PokemonStatsTable';
import './PokemonDescription.scss';
import { HStack, Skeleton, Spinner, Table, VStack } from '@chakra-ui/react';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { getPokemonStats } from '@/common/pokemon';
import { useThemeStore } from '@/store/themeStore';

type PokemonDescriptionSkeletonProps = {
  toggleSprite: () => void;
  isShiny: boolean;
  theme: string;
};

const PokemonDescriptionSkeleton = ({ toggleSprite, isShiny, theme }: PokemonDescriptionSkeletonProps) => {
  return (
    <div className='pokemon-description-container'>
      <div className='pokemon-description-data'>
        <div className='pokemon-description-data-text'>
          <Skeleton height='1.75rem' width='150px' />
          <Skeleton height='1.25rem' width='150px' />
          <HStack flex='0'>
            <Skeleton height='2.125rem' width='96px' />
            <Skeleton height='2.125rem' width='96px' />
          </HStack>
          <Skeleton height='1.25rem' width='125px' />
          <Skeleton height='1.25rem' width='125px' />
        </div>
        <button className='pokemon-description-sprite-image-skeleton' onClick={() => toggleSprite()}>
          <img className='pokemon-description-sprite-shiny' src={isShiny ? '/assets/shiny.svg' : `/assets/shiny-off-${theme}.svg`} alt='shiny' />
          <Spinner />
        </button>
      </div>
      <div className='pokemon-description-stats'>
        <VStack>
          <Skeleton height='3.8125rem' width='318.383px' />
        </VStack>
      </div>
      <div className='pokemon-description-abilities'>
        <div className='pokemon-description-abilities-title'>
          <Skeleton height='1rem' width='64px' />
          <div className='pokemon-description-abilities-title-bottom pokemon-description-abilities-title-bottom--normal-normal' />
        </div>
        <VStack gap='0.25rem'>
          <Skeleton height='2.78125rem' width='100%' />
          <Skeleton height='2.78125rem' width='100%' />
          <Skeleton height='2.78125rem' width='100%' />
        </VStack>
      </div>
    </div>
  );
};

const PokemonDescription = () => {
  const currentPokemonId = useCurrentPokemonId();
  const theme = useThemeStore((state) => state.theme);

  const [pokemonStats, setPokemonStats] = useState({
    'hp': 0,
    'attack': 0,
    'defense': 0,
    'special-attack': 0,
    'special-defense': 0,
    'speed': 0,
    'total': 0,
  });
  const [isShiny, setIsShiny] = useState(false);
  const { data, loading } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });

  useEffect(() => {
    if (data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPokemonStats(getPokemonStats(data.pokemon[0].pokemonstats));
      setIsShiny(false);
    }
  }, [data]);

  const toggleSprite = () => {
    setIsShiny(!isShiny);
  };

  if (loading) {
    return <PokemonDescriptionSkeleton toggleSprite={toggleSprite} isShiny={isShiny} theme={theme} />;
  }

  return (
    <div className='pokemon-description-container'>
      <div className='pokemon-description-data'>
        <div className='pokemon-description-data-text'>
          <p className='pokemon-description-name'>
            <span>{'#' + data?.pokemon[0].pokemon_species_id.toString().padStart(4, '0')}</span>
            <span>{fixPokeApiName(data?.pokemon[0].name || '')}</span>
          </p>
          <p className='pokemon-description-name-japanese'>
            {data?.pokemon[0].pokemonspecy?.pokemonspeciesnames?.[0]?.name && (
              <span>{`${data?.pokemon[0]?.name?.includes('mega') ? 'メガ' : ''}${data?.pokemon[0].pokemonspecy?.pokemonspeciesnames?.[0]?.name || ''}`}</span>
            )}
            {data?.pokemon[0].pokemonspecy?.pokemonspeciesnames?.[1]?.name && (
              <span className='pokemon-description-name-japanese-romanji'>{`(${data?.pokemon[0]?.name?.includes('mega') ? 'Mega ' : ''}${data?.pokemon[0].pokemonspecy?.pokemonspeciesnames?.[1]?.name || ''})`}</span>
            )}
          </p>
          <div className='pokemon-description-types'>
            <TypeLabel text={data?.pokemon[0].pokemontypes[0].type.name || ''} />
            {data?.pokemon[0].pokemontypes[1]?.type.name && <TypeLabel text={data?.pokemon[0].pokemontypes[1]?.type.name} />}
          </div>
          <p>
            Height: {(data?.pokemon[0].height ?? 0) / 10}m ({metersToFeetInches((data?.pokemon[0].height ?? 0) / 10)})
          </p>
          <p>
            Weight: {(data?.pokemon[0].weight ?? 0) / 10}kg ({kgToLbs((data?.pokemon[0].weight ?? 0) / 10)}lbs)
          </p>
        </div>
        <button className='pokemon-description-sprite-button' onClick={() => toggleSprite()}>
          <img className='pokemon-description-sprite-shiny' src={isShiny ? '/assets/shiny.svg' : `/assets/shiny-off-${theme}.svg`} alt='shiny' />
          <ImageWithMultipleFallback
            srcList={[
              data?.pokemon[0].pokemonsprites[0].sprites.other?.['official-artwork'].front_default ?? 'null1',
              data?.pokemon[0].pokemonsprites[0].sprites.front_default ?? 'null2',
              '/assets/balls/poke-ball.svg',
            ]}
            alt={`${fixPokeApiName(data?.pokemon[0].name || '')}`}
            className={`pokemon-description-sprite-image ${isShiny ? 'hide' : ''}`}
          />
          <ImageWithMultipleFallback
            srcList={[
              data?.pokemon[0].pokemonsprites[0].sprites.other?.['official-artwork'].front_shiny ?? 'null1',
              data?.pokemon[0].pokemonsprites[0].sprites.front_shiny ?? 'null2',
              '/assets/balls/ultra-ball.svg',
            ]}
            alt={`${fixPokeApiName(data?.pokemon[0].name || '')} Shiny`}
            className={`pokemon-description-sprite-image ${isShiny ? '' : 'hide'}`}
          />
        </button>
      </div>
      <div className='pokemon-description-stats'>
        <PokemonStatsTable pokemonStats={pokemonStats} />
      </div>
      <div className='pokemon-description-abilities'>
        <div className='pokemon-description-abilities-title'>
          Abilities:
          <div
            className={`pokemon-description-abilities-title-bottom pokemon-description-abilities-title-bottom--${
              data?.pokemon[0].pokemontypes[0].type.name
            }-${data?.pokemon[0].pokemontypes[1]?.type.name ?? data?.pokemon[0].pokemontypes[0].type.name}`}
          />
        </div>
        <Table.Root>
          <Table.Body>
            {data?.pokemon[0].pokemonabilities.map((ability) => (
              <Table.Row key={ability.ability.name}>
                <Table.Cell>
                  {fixPokeApiName(ability.ability.name)}
                  {ability.is_hidden ? ' (hidden)' : ''}
                </Table.Cell>
                <Table.Cell>{ability.ability.abilityeffecttexts?.[0]?.short_effect}</Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </div>
    </div>
  );
};

export default PokemonDescription;

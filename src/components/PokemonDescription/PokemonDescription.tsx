import { useCurrentPokemonId, useLocalStoreActions, useShowShiny } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import TypeLabel from '../TypeLabel/TypeLabel';
import { useEffect, useState } from 'react';
import {
  getPokemonWithEvolutions,
  type PokemonWithEvolutions,
} from '@/common/graphql/PokemonQuery';
import { fixPokeApiName } from '@/common/textManipulation';
import { kgToLbs, metersToFeetInches } from '@/common/conversions';
import PokemonStatsTable from '../PokemonStatsTable/PokemonStatsTable';
import './PokemonDescription.scss';
import { CloseButton, Dialog, HStack, Skeleton, Spinner, Table, VStack } from '@chakra-ui/react';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { getPokemonStats, getSpriteUrls } from '@/common/pokemon';
import { useThemeStore } from '@/store/themeStore';
import MagnifyingGlass from '@/assets/icons/magnifying-glass.svg?react';
import PokemonSpriteEnlarger from '../PokemonSpriteEnlarger/PokemonSpriteEnlarger';
import PokemonGenderRatio from '../PokemonGenderRatio/PokemonGenderRatio';
import PokemonName from '../PokemonName/PokemonName';

type PokemonDescriptionSkeletonProps = {
  toggleSprite: () => void;
  isShiny: boolean;
  theme: string;
};

const PokemonDescriptionSkeleton = ({
  toggleSprite,
  isShiny,
  theme,
}: PokemonDescriptionSkeletonProps) => {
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
        <button
          className='pokemon-description-sprite-image-skeleton'
          onClick={() => toggleSprite()}
        >
          <img
            className='pokemon-description-sprite-shiny'
            src={isShiny ? '/assets/shiny.svg' : `/assets/shiny-off-${theme}.svg`}
            alt='shiny'
          />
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
  const showShiny = useShowShiny();
  const { setShowShiny } = useLocalStoreActions();
  const theme = useThemeStore((state) => state.theme);

  const [isEnlarged, setIsEnlarged] = useState(false);

  const { data, loading } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });

  const pokemon = data?.pokemon[0];
  const [pokemonStats, setPokemonStats] = useState({
    'hp': 0,
    'attack': 0,
    'defense': 0,
    'special-attack': 0,
    'special-defense': 0,
    'speed': 0,
    'total': 0,
  });

  useEffect(() => {
    if (data) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPokemonStats(getPokemonStats(data.pokemon[0].pokemonstats));
    }
  }, [data]);

  const toggleSprite = () => {
    setShowShiny(!showShiny);
  };

  if (loading) {
    return (
      <PokemonDescriptionSkeleton toggleSprite={toggleSprite} isShiny={showShiny} theme={theme} />
    );
  }

  if (!pokemon) return null;

  const shinyIcon = showShiny ? '/assets/shiny.svg' : `/assets/shiny-off-${theme}.svg`;
  const pokemonName = fixPokeApiName(pokemon.name ?? '');
  const isPokemonMega = pokemon.name?.includes('mega');
  const pokemonJapaneseName = pokemon.pokemonspecy?.pokemonspeciesnames?.[0]?.name;
  const pokemonRomajiName = pokemon.pokemonspecy?.pokemonspeciesnames?.[1]?.name;
  const heightM = (pokemon.height ?? 0) / 10;
  const weightKg = (pokemon.weight ?? 0) / 10;
  const primaryType = pokemon.pokemontypes[0].type.name;
  const secondaryType = pokemon.pokemontypes[1]?.type.name ?? primaryType;
  const { default: defaultUrls, shiny: shinyUrls } = getSpriteUrls(pokemon);
  const pokemonFlavorText =
    data?.pokemonspeciesflavortext?.[0]?.flavor_text ||
    pokemon.pokemonforms?.[0].pokemonformflavortexts?.[0]?.flavor_text ||
    '';

  return (
    <div className='pokemon-description-container'>
      <div className='pokemon-description-data'>
        <div className='pokemon-description-data-text'>
          <p className='pokemon-description-name'>
            <span className='pokemon-description-name-id'>
              {'#' + pokemon.pokemon_species_id.toString().padStart(4, '0')}
            </span>
            <PokemonName className='pokemon-description-name-text' name={pokemonName} />
          </p>
          {pokemonJapaneseName && (
            <p className='pokemon-description-name-japanese'>
              <span>{`${isPokemonMega ? 'メガ' : ''}${pokemonJapaneseName}`}</span>
              {pokemonRomajiName && (
                <span className='pokemon-description-name-japanese-romanji'>{`(${isPokemonMega ? 'Mega ' : ''}${pokemonRomajiName})`}</span>
              )}
            </p>
          )}
          <p className='pokemon-description-pokemon-category'>
            {pokemon.pokemonspecy?.pokemonspeciesnames?.[2]?.genus}
          </p>
          <p className='pokemon-description-flavor-text'>{pokemonFlavorText}</p>

          <div className='pokemon-description-types'>
            <TypeLabel text={primaryType} />
            {secondaryType !== primaryType && <TypeLabel text={secondaryType} />}
          </div>
          <PokemonGenderRatio genderRate={pokemon.pokemonspecy?.gender_rate ?? 0} />
          <p className='pokemon-description-height-weight'>
            Height: {heightM}m ({metersToFeetInches(heightM)})
          </p>
          <p className='pokemon-description-height-weight'>
            Weight: {weightKg}kg ({kgToLbs(weightKg)}lbs)
          </p>
        </div>

        <div className='pokemon-description-sprite'>
          <button className='pokemon-description-sprite-button' onClick={() => toggleSprite()}>
            <img className='pokemon-description-sprite-shiny' src={shinyIcon} alt='shiny' />
            <ImageWithMultipleFallback
              srcList={defaultUrls}
              alt={pokemonName}
              className={`pokemon-description-sprite-image ${showShiny ? 'hide' : ''}`}
            />
            <ImageWithMultipleFallback
              srcList={shinyUrls}
              alt={`${pokemonName} Shiny`}
              className={`pokemon-description-sprite-image ${showShiny ? '' : 'hide'}`}
            />
          </button>

          <Dialog.Root
            placement='center'
            lazyMount
            motionPreset='slide-in-bottom'
            size='xl'
            open={isEnlarged}
            onOpenChange={(e) => setIsEnlarged(e.open)}
          >
            <Dialog.Trigger asChild>
              <button className='pokemon-description-sprite-enlarge'>
                <MagnifyingGlass className='themed-colored-icon' />
              </button>
            </Dialog.Trigger>

            <Dialog.Backdrop />
            <Dialog.Content className='pokemon-description-sprite-dialog'>
              <Dialog.CloseTrigger asChild>
                <CloseButton size='md' style={{ zIndex: 1 }} />
              </Dialog.CloseTrigger>
              <Dialog.Body justifyContent='center' p={4}>
                <PokemonSpriteEnlarger />
              </Dialog.Body>
            </Dialog.Content>
          </Dialog.Root>
        </div>
      </div>

      <div className='pokemon-description-stats'>
        <PokemonStatsTable pokemonStats={pokemonStats} />
      </div>

      <div className='pokemon-description-abilities'>
        <div className='pokemon-description-abilities-title'>
          Abilities:
          <div
            className={`pokemon-description-abilities-title-bottom pokemon-description-abilities-title-bottom--${primaryType}-${secondaryType}`}
          />
        </div>
        <Table.Root>
          <Table.Body>
            {pokemon.pokemonabilities.map((ability) => (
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

import { useCurrentPokemonId, useLocalStoreActions } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import {
  getPokemonWithEvolutions,
  type PokemonWithEvolutions,
} from '@/common/graphql/PokemonQuery';
import { getSpriteUrls } from '@/common/pokemon';
import { fixPokeApiName } from '@/common/textManipulation';
import PokemonName from '../PokemonName/PokemonName';
import {
  Button,
  CloseButton,
  Dialog,
  Portal,
  Spinner,
  Tabs,
  useDisclosure,
  useTabs,
} from '@chakra-ui/react';
import './SelectedPokemon.scss';
import { useEffect } from 'react';
import type { PokemonType } from '@/types/types';
import PokemonDescription from '../PokemonDescription/PokemonDescription';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import PokemonEvolutionStatsDefinition from '../PokemonEvolutions/PokemonEvolutionStatsDefinition';
import PokemonEvolutions from '../PokemonEvolutions/PokemonEvolutions';
import { useRegisterChakraDialog } from '@/hooks/useRegisterChakraDialog';

function SelectedPokemon() {
  const currentPokemonId = useCurrentPokemonId();
  const { setPokemonType1, setPokemonType2, setShowShiny } = useLocalStoreActions();
  const tabs = useTabs({ defaultValue: 'description' });

  const { data, loading } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });

  const pokemon = data?.pokemon?.[0];
  const primaryType = pokemon?.pokemontypes[0];
  const secondaryType = pokemon?.pokemontypes[1] ?? primaryType;
  const buttonClass =
    primaryType?.type?.name && secondaryType?.type?.name
      ? `pokemon-button--${primaryType.type.name}-${secondaryType.type.name}`
      : '';

  useEffect(() => {
    if (!primaryType?.type_id || !secondaryType?.type_id) return;

    setPokemonType1(`${primaryType.type_id}` as PokemonType);
    setPokemonType2(`${secondaryType.type_id}` as PokemonType);
  }, [primaryType, secondaryType, setPokemonType1, setPokemonType2]);

  const { open, onOpen, onClose } = useDisclosure();
  useRegisterChakraDialog(open, onClose);

  const openDialog = () => {
    setShowShiny(false);
    onOpen();
  };

  if (!currentPokemonId) return null;
  if (!pokemon && !loading) return null;

  return (
    <Dialog.Root
      placement='center'
      motionPreset='slide-in-bottom'
      size='xl'
      open={open}
      onEscapeKeyDown={onClose}
      onInteractOutside={onClose}
    >
      <Dialog.Trigger asChild>
        <Button
          className={`pokemon-button ${buttonClass} ${loading ? 'pokemon-button--loading' : ''}`}
          disabled={loading}
          onClick={openDialog}
        >
          {loading || !pokemon ? (
            <Spinner />
          ) : (
            <>
              <ImageWithMultipleFallback
                className='pokemon-button-image'
                srcList={getSpriteUrls(pokemon).default}
                alt={`${fixPokeApiName(pokemon.name)}`}
              />
              <span className='pokemon-button-text'>
                <span className='pokemon-button-id'>
                  {'#' + pokemon.pokemon_species_id.toString().padStart(4, '0')}
                </span>
                <PokemonName className='pokemon-button-name' name={fixPokeApiName(pokemon.name)} />
              </span>
              <img
                className='pokemon-button-ellipsis'
                src='/assets/icons/ellipsis.svg'
                alt='ellipsis icon'
              />
            </>
          )}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content className='pokemon-button-dialog-container'>
            <Tabs.RootProvider value={tabs} fitted variant='outline'>
              <div className='pokemon-button-dialog-sticky'>
                <Dialog.Header className='pokemon-button-dialog-header'>
                  <Dialog.Title>
                    Pokédex <PokemonName name={fixPokeApiName(pokemon?.name || '')} />
                  </Dialog.Title>
                  <Dialog.CloseTrigger asChild>
                    <CloseButton size='md' onClick={onClose} />
                  </Dialog.CloseTrigger>
                </Dialog.Header>
                <Tabs.List>
                  <Tabs.Trigger value='description'>Description</Tabs.Trigger>
                  <Tabs.Trigger value='evolutions-forms'>Evolutions/Forms</Tabs.Trigger>
                </Tabs.List>
                {tabs.value === 'evolutions-forms' && <PokemonEvolutionStatsDefinition />}
              </div>
              <Tabs.Content value='description'>
                <PokemonDescription />
              </Tabs.Content>
              <Tabs.Content value='evolutions-forms'>
                <PokemonEvolutions tabs={tabs} />
              </Tabs.Content>
            </Tabs.RootProvider>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}

export default SelectedPokemon;

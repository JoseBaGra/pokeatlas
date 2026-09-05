import { useCurrentPokemonId, useLocalStoreActions } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import { getPokemonWithEvolutions, type PokemonWithEvolutions } from '@/common/graphql/PokemonQuery';
import { fixPokeApiName } from '@/common/textManipulation';
import { Button, CloseButton, Dialog, Portal, Spinner, Tabs, useDisclosure, useTabs } from '@chakra-ui/react';
import './SelectedPokemon.scss';
import { useEffect, useState } from 'react';
import type { PokemonType } from '@/types/types';
import PokemonDescription from '../PokemonDescription/PokemonDescription';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import PokemonEvolutions from '../PokemonEvolutions/PokemonEvolutions';
import { useRegisterChakraDialog } from '@/hooks/useRegisterChakraDialog';

function SelectedPokemon() {
  const [buttonClass, setButtonClass] = useState('');
  const currentPokemonId = useCurrentPokemonId();
  const { setPokemonType1, setPokemonType2, setShowShiny } = useLocalStoreActions();
  const tabs = useTabs({ defaultValue: 'description' });

  const { data, loading } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });

  useEffect(() => {
    if (data) {
      if (data.pokemon[0].pokemontypes.length < 2) {
        setPokemonType1(`${data.pokemon[0].pokemontypes[0].type_id}` as PokemonType);
        setPokemonType2(`${data.pokemon[0].pokemontypes[0].type_id}` as PokemonType);
        setButtonClass(`pokemon-button--${data.pokemon[0].pokemontypes[0].type.name}-${data.pokemon[0].pokemontypes[0].type.name}`);
      } else {
        setPokemonType1(`${data.pokemon[0].pokemontypes[0].type_id}` as PokemonType);
        setPokemonType2((`${data.pokemon[0].pokemontypes[1]?.type_id}` || `${data.pokemon[0].pokemontypes[0]?.type_id}`) as PokemonType);
        setButtonClass(`pokemon-button--${data.pokemon[0].pokemontypes[0].type.name}-${data.pokemon[0].pokemontypes[1].type.name}`);
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const { open, onOpen, onClose } = useDisclosure();
  useRegisterChakraDialog(open, onClose);

  const openDialog = () => {
    setShowShiny(false);
    onOpen();
  };

  if (!currentPokemonId) return null;
  return (
    <Dialog.Root placement='center' motionPreset='slide-in-bottom' size='xl' open={open} onEscapeKeyDown={onClose} onInteractOutside={onClose}>
      <Dialog.Trigger asChild>
        <Button className={`pokemon-button ${buttonClass} ${loading ? 'pokemon-button--loading' : ''}`} disabled={loading} onClick={openDialog}>
          {loading ? (
            <Spinner />
          ) : (
            <>
              <ImageWithMultipleFallback
                className='pokemon-button-image'
                srcList={[
                  data?.pokemon[0].pokemonsprites[0].sprites.other?.['official-artwork'].front_default ?? 'null1',
                  data?.pokemon[0].pokemonsprites[0].sprites.front_default ?? 'null2',
                  '/assets/balls/poke-ball.svg',
                ]}
                alt={`${fixPokeApiName(data?.pokemon[0].name || '')}`}
              />
              <span className='pokemon-button-text'>
                <span className='pokemon-button-id'>{'#' + data?.pokemon[0].pokemon_species_id.toString().padStart(4, '0')}</span>
                <span className='pokemon-button-name'>{fixPokeApiName(data?.pokemon[0].name || '')}</span>
              </span>
              <img className='pokemon-button-ellipsis' src='/assets/fa/ellipsis.svg' alt='ellipsis icon' />
            </>
          )}
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content className='pokemon-button-dialog-container'>
            <Dialog.Header className='pokemon-button-dialog-header'>
              <Dialog.Title>Pokedex {fixPokeApiName(data?.pokemon[0].name || '')}</Dialog.Title>
              <Dialog.CloseTrigger asChild>
                <CloseButton size='md' onClick={onClose} />
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Tabs.RootProvider value={tabs} fitted variant='outline'>
              <Tabs.List>
                <Tabs.Trigger value='description'>Description</Tabs.Trigger>
                <Tabs.Trigger value='evolutions-forms'>Evolutions/Forms</Tabs.Trigger>
              </Tabs.List>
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

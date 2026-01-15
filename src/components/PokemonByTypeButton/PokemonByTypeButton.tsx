import { Button, CloseButton, Dialog } from '@chakra-ui/react';
import './PokemonByTypeButton.scss';
import { capitalizeFirstLetter, fixPokeApiName } from '@/common/textManipulation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocalStoreActions, usePokemonType1, usePokemonType2 } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import { getPokemonByType, type PokemonByTypeData } from '@/common/graphql/PokemonByTypeQuery';
import { POKEMON_TYPES } from '@/types/types';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { useRegisterChakraDialog } from '@/hooks/useRegisterChakraDialog';

const PokemonByTypeButton = () => {
  const type1 = usePokemonType1();
  const type2 = usePokemonType2();
  const { setCurrentPokemonId } = useLocalStoreActions();
  const [open, setOpen] = useState(false);
  const [pokemonList, setPokemonList] = useState<PokemonByTypeData>();

  const openDialog = useCallback(() => {
    setOpen(true);
  }, []);

  const closeDialog = useCallback(() => {
    setOpen(false);
  }, []);

  const { data: pokemonByType } = useQuery<PokemonByTypeData>(getPokemonByType, {
    variables: { type1, type2 },
    nextFetchPolicy: 'cache-first',
  });

  const typesText = useMemo(() => {
    if (type1 === type2) {
      return capitalizeFirstLetter(POKEMON_TYPES[type1]);
    }
    return `${capitalizeFirstLetter(POKEMON_TYPES[type1])}/${capitalizeFirstLetter(POKEMON_TYPES[type2])}`;
  }, [type1, type2]);

  const handleClick = useCallback(
    (pokemonId: string) => {
      setCurrentPokemonId(pokemonId);
      closeDialog();
    },
    [setCurrentPokemonId, closeDialog]
  );

  useEffect(() => {
    if (pokemonByType) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPokemonList({ pokemon: pokemonByType.pokemon.toSorted((a, b) => Number(a.pokemon_species_id) - Number(b.pokemon_species_id)) });
    }
  }, [pokemonByType]);

  useRegisterChakraDialog(open, closeDialog);

  return (
    <Dialog.Root placement='center' motionPreset='slide-in-bottom' open={open} onEscapeKeyDown={closeDialog} onInteractOutside={closeDialog}>
      <Dialog.Trigger asChild>
        <Button className={`pokemon-count-button pokemon-count-button--${POKEMON_TYPES[type1]}-${POKEMON_TYPES[type2]} `} onClick={openDialog}>
          <span>{pokemonList?.pokemon.length}</span>
          <span>Pokémon</span>
        </Button>
      </Dialog.Trigger>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content className='dialog-main'>
          <Dialog.Header>
            <Dialog.Title>{typesText}</Dialog.Title>
            <Dialog.CloseTrigger asChild>
              <CloseButton size='md' onClick={closeDialog} />
            </Dialog.CloseTrigger>
          </Dialog.Header>
          <Dialog.Body>
            {pokemonList?.pokemon.map((pokemon) => (
              <Button
                key={pokemon.id}
                className={`pokemon-container pokemon-container--${pokemon.pokemontypes[0].type.name}-${
                  pokemon.pokemontypes[1]?.type.name ?? pokemon.pokemontypes[0].type.name
                }`}
                onClick={() => handleClick(pokemon.id)}
              >
                <ImageWithMultipleFallback
                  srcList={[
                    pokemon.pokemonsprites[0].sprites.other['official-artwork'].front_default ?? 'null1',
                    pokemon.pokemonsprites[0].sprites.front_default ?? 'null2',
                    '/assets/balls/poke-ball.svg',
                  ]}
                  alt={`${fixPokeApiName(pokemon.name)}`}
                  className='pokemon-image'
                />
                <span className='pokemon-name'>{fixPokeApiName(pokemon.name)}</span>
              </Button>
            ))}
          </Dialog.Body>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
};

export default PokemonByTypeButton;

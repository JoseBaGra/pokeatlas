import { Button, CloseButton, Dialog, useDisclosure } from '@chakra-ui/react';
import './PokemonByTypeButton.scss';
import { capitalizeFirstLetter, fixPokeApiName } from '@/common/textManipulation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocalStoreActions, usePokemonType1, usePokemonType2 } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import { getPokemonByType, type PokemonByTypeData } from '@/common/graphql/PokemonByTypeQuery';
import { getAllPokemon } from '@/common/graphql/AllPokemonQuery';
import { POKEMON_TYPES } from '@/types/types';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { useRegisterChakraDialog } from '@/hooks/useRegisterChakraDialog';
import { filterPokemonByType } from '@/common/filters';

const FALLBACK_POKEBALL = '/assets/balls/poke-ball.svg';
const ANY_TYPE_ID = '19';

const PokemonByTypeButton = () => {
  const type1 = usePokemonType1();
  const type2 = usePokemonType2();
  const { setCurrentPokemonId } = useLocalStoreActions();
  const [pokemonList, setPokemonList] = useState<PokemonByTypeData>();

  const isBothAny = type1 === ANY_TYPE_ID && type2 === ANY_TYPE_ID;
  const { data: pokemonByType } = useQuery<PokemonByTypeData>(isBothAny ? getAllPokemon : getPokemonByType, {
    variables: {
      // 19 = any
      type1: type1 === ANY_TYPE_ID ? type2 : type1,
      type2: type2 === ANY_TYPE_ID ? type1 : type2,
    },
    nextFetchPolicy: 'cache-first',
  });

  const typesText = useMemo(() => {
    if (type1 === type2) {
      return capitalizeFirstLetter(POKEMON_TYPES[type1]);
    }
    return `${capitalizeFirstLetter(POKEMON_TYPES[type1])}/${capitalizeFirstLetter(POKEMON_TYPES[type2])}`;
  }, [type1, type2]);

  const { open, onOpen, onClose } = useDisclosure();
  useRegisterChakraDialog(open, onClose);

  const handleClick = useCallback(
    (pokemonId: string) => {
      setCurrentPokemonId(pokemonId);
      onClose();
    },
    [onClose, setCurrentPokemonId],
  );

  useEffect(() => {
    if (!pokemonByType) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPokemonList({
      pokemon: filterPokemonByType(pokemonByType.pokemon, POKEMON_TYPES[type1], POKEMON_TYPES[type2]),
    });
  }, [pokemonByType, type1, type2]);

  return (
    <Dialog.Root placement='center' motionPreset='slide-in-bottom' open={open} onEscapeKeyDown={onClose} onInteractOutside={onClose}>
      <Dialog.Trigger asChild>
        <Button className={`pokemon-count-button pokemon-count-button--${POKEMON_TYPES[type1]}-${POKEMON_TYPES[type2]} `} onClick={onOpen}>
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
              <CloseButton size='md' onClick={onClose} />
            </Dialog.CloseTrigger>
          </Dialog.Header>
          <Dialog.Body>
            {pokemonList?.pokemon.length === 0 ? (
              <div className='pokemon-container pokemon-container--no-pokemon'>
                <span className='pokemon-name'>No Pokémon</span>
              </div>
            ) : (
              pokemonList?.pokemon.map((pokemon) => (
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
                      FALLBACK_POKEBALL,
                    ]}
                    alt={fixPokeApiName(pokemon.name)}
                    className='pokemon-image'
                  />
                  <span className='pokemon-name'>{fixPokeApiName(pokemon.name)}</span>
                </Button>
              ))
            )}
          </Dialog.Body>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
};

export default PokemonByTypeButton;

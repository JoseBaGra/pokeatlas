import { Button, CloseButton, Dialog, Spinner, useDisclosure } from '@chakra-ui/react';
import './PokemonByTypeButton.scss';
import { capitalizeFirstLetter, fixPokeApiName } from '@/common/textManipulation';
import PokemonName from '../PokemonName/PokemonName';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalStoreActions, usePokemonType1, usePokemonType2 } from '@/store/localStore';
import { useQuery } from '@apollo/client/react';
import { getPokemonByType, type PokemonByTypeData } from '@/common/graphql/PokemonByTypeQuery';
import { getAllPokemon } from '@/common/graphql/AllPokemonQuery';
import { POKEMON_TYPES } from '@/types/types';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import { useRegisterChakraDialog } from '@/hooks/useRegisterChakraDialog';
import { filterPokemonByType } from '@/common/filters';
import { getSpriteUrls } from '@/common/pokemon';
import { POKEMON_ANY_TYPE_ID, POKEMON_BY_TYPE_DEFAULT_PAGE_SIZE } from '@/config/pokemonList';
import PokeBall from '@/assets/balls/poke-ball.svg?react';

const LOAD_MORE_THRESHOLD_PX = 80;
const LOAD_MORE_DELAY_MS = 500;

/** Remembers how many Pokémon were loaded for each type combo within the session. */
const alreadyLoadedCache = new Map<string, number>();

interface PokemonByTypeButtonProps {
  pageSize?: number;
}

const PokemonByTypeButton = ({
  pageSize = POKEMON_BY_TYPE_DEFAULT_PAGE_SIZE,
}: PokemonByTypeButtonProps) => {
  const type1 = usePokemonType1();
  const type2 = usePokemonType2();
  const { setCurrentPokemonId } = useLocalStoreActions();
  const [pokemonList, setPokemonList] = useState<PokemonByTypeData>();

  const cacheKey = `${type1}-${type2}`;

  const [visibleCount, setVisibleCount] = useState(
    () => alreadyLoadedCache.get(cacheKey) ?? pageSize,
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const isLoadingMoreRef = useRef(false);
  const openingFrameRef = useRef<number | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const isBothAny = type1 === POKEMON_ANY_TYPE_ID && type2 === POKEMON_ANY_TYPE_ID;
  const { data: pokemonByType, loading } = useQuery<PokemonByTypeData>(
    isBothAny ? getAllPokemon : getPokemonByType,
    {
      variables: {
        type1: type1 === POKEMON_ANY_TYPE_ID ? type2 : type1,
        type2: type2 === POKEMON_ANY_TYPE_ID ? type1 : type2,
      },
      nextFetchPolicy: 'cache-first',
    },
  );
  const isLoadingPokemonList =
    loading || (pokemonByType !== undefined && pokemonList === undefined);

  const typesText = useMemo(() => {
    if (type1 === type2) {
      return capitalizeFirstLetter(POKEMON_TYPES[type1]);
    }
    return `${capitalizeFirstLetter(POKEMON_TYPES[type1])}/${capitalizeFirstLetter(POKEMON_TYPES[type2])}`;
  }, [type1, type2]);

  const { open, onOpen, onClose } = useDisclosure();
  useRegisterChakraDialog(open, onClose);

  const isLoadingButton = isLoadingPokemonList || (isOpening && !open);

  const handleOpen = useCallback(() => {
    if (isLoadingButton || openingFrameRef.current !== null) return;

    setIsOpening(true);
    openingFrameRef.current = requestAnimationFrame(() => {
      openingFrameRef.current = null;
      onOpen();
    });
  }, [isLoadingButton, onOpen]);

  const handleClose = useCallback(() => {
    if (openingFrameRef.current !== null) {
      cancelAnimationFrame(openingFrameRef.current);
      openingFrameRef.current = null;
    }
    setIsOpening(false);
    onClose();
  }, [onClose]);

  useEffect(
    () => () => {
      if (openingFrameRef.current !== null) {
        cancelAnimationFrame(openingFrameRef.current);
      }
    },
    [],
  );

  const handleClick = useCallback(
    (pokemonId: string) => {
      setCurrentPokemonId(pokemonId);
      handleClose();
    },
    [handleClose, setCurrentPokemonId],
  );

  useEffect(() => {
    if (!pokemonByType) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPokemonList({
      pokemon: filterPokemonByType(
        pokemonByType.pokemon,
        POKEMON_TYPES[type1],
        POKEMON_TYPES[type2],
      ),
    });
  }, [pokemonByType, type1, type2]);

  // When type changes, restore from cache or reset to pageSize
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisibleCount(alreadyLoadedCache.get(cacheKey) ?? pageSize);
  }, [cacheKey, pageSize]);

  const handleScroll = useCallback(() => {
    const el = bodyRef.current;
    if (!el || isLoadingMoreRef.current) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < LOAD_MORE_THRESHOLD_PX;
    if (nearBottom) {
      const total = pokemonList?.pokemon.length ?? 0;
      if (visibleCount >= total) return;
      isLoadingMoreRef.current = true;
      setIsLoadingMore(true);
      setTimeout(() => {
        setVisibleCount((prev) => {
          const next = Math.min(prev + pageSize, total);
          // If everything is now loaded, cache it so reopening the dialog restores it
          alreadyLoadedCache.set(cacheKey, next);
          return next;
        });
        setIsLoadingMore(false);
        isLoadingMoreRef.current = false;
        // After new items render, check if still near bottom and trigger again
        requestAnimationFrame(() => {
          const el = bodyRef.current;
          if (!el) return;
          const stillNearBottom =
            el.scrollHeight - el.scrollTop - el.clientHeight < LOAD_MORE_THRESHOLD_PX;
          if (stillNearBottom) el.dispatchEvent(new Event('scroll'));
        });
      }, LOAD_MORE_DELAY_MS);
    }
  }, [pokemonList, pageSize, visibleCount, cacheKey]);

  const visiblePokemon = useMemo(
    () => pokemonList?.pokemon.slice(0, visibleCount) ?? [],
    [pokemonList, visibleCount],
  );

  return (
    <Dialog.Root
      placement='center'
      motionPreset='slide-in-bottom'
      open={open}
      onEscapeKeyDown={handleClose}
      onInteractOutside={handleClose}
    >
      <Dialog.Trigger asChild>
        <Button
          className={`pokemon-count-button ${isLoadingButton ? 'pokemon-count-button--loading' : ''} pokemon-count-button--${POKEMON_TYPES[type1]}-${POKEMON_TYPES[type2]}`}
          onClick={handleOpen}
          disabled={isLoadingButton}
        >
          {isLoadingButton ? (
            <Spinner />
          ) : (
            <>
              <span>{pokemonList?.pokemon.length}</span>
              <span>Pokémon</span>
            </>
          )}
        </Button>
      </Dialog.Trigger>
      <Dialog.Backdrop />
      <Dialog.Positioner>
        <Dialog.Content className='dialog-main' ref={bodyRef} onScroll={handleScroll}>
          <Dialog.Header>
            <Dialog.Title>{typesText}</Dialog.Title>
            <Dialog.CloseTrigger asChild>
              <CloseButton size='md' onClick={handleClose} />
            </Dialog.CloseTrigger>
          </Dialog.Header>
          <Dialog.Body>
            {pokemonList?.pokemon.length === 0 ? (
              <div className='pokemon-container pokemon-container--no-pokemon'>
                <span className='pokemon-name'>No Pokémon</span>
              </div>
            ) : (
              <>
                {visiblePokemon.map((pokemon) => (
                  <Button
                    key={pokemon.id}
                    className={`pokemon-container pokemon-container--${pokemon.pokemontypes[0].type.name}-${
                      pokemon.pokemontypes[1]?.type.name ?? pokemon.pokemontypes[0].type.name
                    }`}
                    onClick={() => handleClick(pokemon.id)}
                  >
                    <ImageWithMultipleFallback
                      srcList={getSpriteUrls(pokemon).default}
                      alt={fixPokeApiName(pokemon.name)}
                      className='pokemon-image'
                    />
                    <PokemonName className='pokemon-name' name={fixPokeApiName(pokemon.name)} />
                  </Button>
                ))}

                {visibleCount < (pokemonList?.pokemon.length ?? 0) && (
                  <div className='lazy-load-spinner'>
                    <PokeBall
                      role='img'
                      aria-label='Loading…'
                      className={`lazy-load-spinner__ball ${isLoadingMore ? 'lazy-load-spinner__ball--spinning' : ''}`}
                    />
                  </div>
                )}
              </>
            )}
          </Dialog.Body>
        </Dialog.Content>
      </Dialog.Positioner>
    </Dialog.Root>
  );
};

export default PokemonByTypeButton;

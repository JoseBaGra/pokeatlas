import './PokemonSpriteEnlarger.scss';
import { Spinner } from '@chakra-ui/react';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';
import { useQuery } from '@apollo/client/react';
import { downloadFirstAvailableImage } from '@/common/imageCache';
import { getPokemonWithEvolutions, PokemonWithEvolutions } from '@/common/graphql/PokemonQuery';
import { getSpriteUrls } from '@/common/pokemon';
import { fixPokeApiName } from '@/common/textManipulation';
import { useCurrentPokemonId, useLocalStoreActions, useShowShiny } from '@/store/localStore';
import { useThemeStore } from '@/store/themeStore';
import ImageWithMultipleFallback from '../ImageWithMultipleFallback/ImageWithMultipleFallback';
import MagnifyingGlassPlus from '@/assets/icons/magnifying-glass-plus.svg?react';
import MagnifyingGlassMinus from '@/assets/icons/magnifying-glass-minus.svg?react';
import Reset from '@/assets/icons/reset.svg?react';
import Center from '@/assets/icons/center.svg?react';
import Download from '@/assets/icons/download.svg?react';

export default function PokemonSpriteEnlarger() {
  const currentPokemonId = useCurrentPokemonId();
  const showShiny = useShowShiny();
  const { setShowShiny } = useLocalStoreActions();
  const { data } = useQuery<PokemonWithEvolutions>(getPokemonWithEvolutions, {
    variables: {
      pokemonId: currentPokemonId,
    },
    skip: currentPokemonId === null,
  });
  const theme = useThemeStore((state) => state.theme);

  const pokemon = data?.pokemon[0];

  if (!pokemon) {
    return <Spinner />;
  }
  const pokemonName = fixPokeApiName(pokemon.name ?? '');
  const { default: defaultUrls, shiny: shinyUrls } = getSpriteUrls(pokemon);
  const activeUrls = showShiny ? shinyUrls : defaultUrls;
  const shinyIcon = showShiny ? '/assets/shiny.svg' : `/assets/shiny-off-${theme}.svg`;

  return (
    <TransformWrapper>
      {({ zoomIn, zoomOut, resetTransform, centerView }) => (
        <div className='sprite-enlarger-image-container sprite-enlarger-image'>
          <div className='sprite-enlarger-tools'>
            <button
              onClick={() => zoomIn()}
              className='sprite-enlarger-button sprite-enlarger-tool-icon'
            >
              <MagnifyingGlassPlus className='themed-colored-icon' />
            </button>
            <button
              onClick={() => zoomOut()}
              className='sprite-enlarger-button sprite-enlarger-tool-icon'
            >
              <MagnifyingGlassMinus className='themed-colored-icon' />
            </button>
            <button
              onClick={() => resetTransform()}
              className='sprite-enlarger-button sprite-enlarger-tool-icon'
            >
              <Reset className='themed-colored-icon' />
            </button>
            <button
              onClick={() => centerView()}
              className='sprite-enlarger-button sprite-enlarger-tool-icon'
            >
              <Center className='themed-colored-icon' />
            </button>
          </div>
          <TransformComponent
            wrapperClass='sprite-enlarger-image'
            contentClass='sprite-enlarger-image'
          >
            <ImageWithMultipleFallback
              srcList={activeUrls}
              alt={`${pokemonName}${showShiny ? ' Shiny' : ''}`}
              style={{ width: '100%', height: '100%', objectFit: 'contain' }}
            />
          </TransformComponent>
          <button
            className='sprite-enlarger-button sprite-enlarger-download-button'
            onClick={() =>
              downloadFirstAvailableImage(activeUrls, {
                filename: `pokemon-${pokemon.pokemon_species_id}-${pokemon.name}${showShiny ? '_shiny' : ''}`,
              })
            }
          >
            <Download className='themed-colored-icon' />
          </button>
          <button
            className='sprite-enlarger-button sprite-enlarger-sprite-shiny'
            onClick={() => setShowShiny(!showShiny)}
          >
            <img src={shinyIcon} alt='shiny' />
          </button>
        </div>
      )}
    </TransformWrapper>
  );
}

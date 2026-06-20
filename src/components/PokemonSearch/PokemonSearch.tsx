import { ReactSearchAutocomplete } from 'react-search-autocomplete';
import pokemonWithId, { type PokemonWithIdType } from '@/data/pokemonWithId';
import { useLocalStoreActions } from '@/store/localStore';
import './PokemonSearch.scss';

function PokemonSearch() {
  const { setCurrentPokemonId } = useLocalStoreActions();
  const items = pokemonWithId;

  const handleOnSelect = (item: PokemonWithIdType) => {
    setCurrentPokemonId(`${item.id}`);
  };

  const formatResult = (item: PokemonWithIdType) => {
    return <span style={{ display: 'block', textAlign: 'left' }}>{item.name}</span>;
  };

  return (
    <div style={{ width: '100%', zIndex: 1 }}>
      <ReactSearchAutocomplete
        items={items}
        fuseOptions={{
          threshold: 0.5,
          minMatchCharLength: 2,
          findAllMatches: false,
          ignoreLocation: true,
        }}
        maxResults={5}
        onSelect={handleOnSelect}
        autoFocus
        formatResult={formatResult}
        placeholder='Search Pokemon'
        className='pokemon-search-input'
      />
    </div>
  );
}

export default PokemonSearch;

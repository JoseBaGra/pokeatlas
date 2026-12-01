import { ReactSearchAutocomplete } from 'react-search-autocomplete';
import pokemonWithId, { type PokemonWithIdType } from '@/data/pokemonWithId';
import { useLocalStoreActions } from '@/store/localStore';
import PokemonName from '../PokemonName/PokemonName';
import { useRef, useState } from 'react';
import './PokemonSearch.scss';

type PokemonSearchItem = PokemonWithIdType & {
  inputName: string;
};

const items: PokemonSearchItem[] = pokemonWithId.map((pokemon) => ({
  ...pokemon,
  inputName: pokemon.name,
}));

function PokemonSearch() {
  const { setCurrentPokemonId } = useLocalStoreActions();
  const [selectedGenderName, setSelectedGenderName] = useState('');
  const selectedInputName = useRef('');
  const searchContainer = useRef<HTMLDivElement>(null);

  const handleOnSelect = (item: PokemonWithIdType) => {
    setCurrentPokemonId(`${item.id}`);
    const genderedName = item.name.endsWith('♀') || item.name.endsWith('♂') ? item.name : '';
    selectedInputName.current = genderedName;
    setSelectedGenderName(genderedName);

    if (genderedName) {
      requestAnimationFrame(() => {
        const input = searchContainer.current?.querySelector<HTMLInputElement>(
          'input[data-test="search-input"]',
        );
        const caretPosition = input?.value.length;
        input?.setSelectionRange(caretPosition ?? 0, caretPosition ?? 0);
      });
    }
  };

  const handleOnSearch = (keyword: string) => {
    if (keyword !== selectedInputName.current) {
      selectedInputName.current = '';
      setSelectedGenderName('');
    }
  };

  const handleOnClear = () => {
    selectedInputName.current = '';
    setSelectedGenderName('');
  };

  const formatResult = (item: PokemonSearchItem) => {
    return (
      <span style={{ display: 'block', textAlign: 'left' }}>
        <PokemonName name={item.name} />
      </span>
    );
  };

  return (
    <div
      ref={searchContainer}
      className={`pokemon-search-container ${selectedGenderName ? 'pokemon-search-container--gender-selected' : ''}`}
      style={{ width: '100%', zIndex: 1 }}
    >
      <ReactSearchAutocomplete
        items={items}
        resultStringKeyName='inputName'
        fuseOptions={{
          threshold: 0.5,
          minMatchCharLength: 2,
          findAllMatches: false,
          ignoreLocation: true,
        }}
        maxResults={5}
        onSelect={handleOnSelect}
        onSearch={handleOnSearch}
        onClear={handleOnClear}
        inputDebounce={0}
        autoFocus
        formatResult={formatResult}
        placeholder='Search Pokemon'
        className='pokemon-search-input'
      />
      {selectedGenderName && (
        <PokemonName className='pokemon-search-selected-name' name={selectedGenderName} />
      )}
    </div>
  );
}

export default PokemonSearch;

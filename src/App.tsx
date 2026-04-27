import './App.scss';
import PokemonByTypeButton from './components/PokemonByTypeButton/PokemonByTypeButton';
import { usePokemonType1, usePokemonType2, useLocalStoreActions } from './store/localStore';
import TypeButtonDialog from '@/components/TypeButtonDialog/TypeButtonDialog';
import TypeEffectiveness from '@/components/TypeEffectiveness/TypeEffectiveness';
import SelectedPokemon from '@/components/SelectedPokemon/SelectedPokemon';
import PokemonSearch from './components/PokemonSearch/PokemonSearch';
import { ThemeToggle } from './components/ThemeToggle/ThemeToggle';
import { useAndroidBackHandler } from './hooks/useAndroidBackHandler';
import { toast, ToastContainer } from 'react-toastify';

function App() {
  const type1 = usePokemonType1();
  const type2 = usePokemonType2();
  const { setPokemonType1, setPokemonType2 } = useLocalStoreActions();

  useAndroidBackHandler(2000, () =>
    toast(
      <div className='android-toast-content'>
        <img src='/favicon.svg' alt='app icon' className='c' />
        <span className='d'>Press back again to exit</span>
      </div>,
      { toastId: 'back-exit-toast' },
    ),
  );

  return (
    <>
      <nav>
        <div className='pokemon-search'>
          <PokemonSearch />
          <ThemeToggle />
        </div>
      </nav>

      <main className='pokemon-type'>
        <SelectedPokemon />

        <div className='pokemon-type-selection'>
          <TypeButtonDialog type={type1} changeCallback={setPokemonType1} />
          <TypeButtonDialog type={type2} changeCallback={setPokemonType2} />
          <PokemonByTypeButton />
        </div>

        <TypeEffectiveness />
      </main>
      <ToastContainer
        position='bottom-center'
        autoClose={1500}
        hideProgressBar
        closeButton={false}
        pauseOnHover={false}
        pauseOnFocusLoss={false}
        draggable={false}
        newestOnTop={false}
        toastClassName='android-toast-container'
      />
    </>
  );
}

export default App;

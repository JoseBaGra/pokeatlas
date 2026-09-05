import type { PokemonType } from '@/types/types';
import { create } from 'zustand';

interface LocalStore {
  pokemonType1: PokemonType;
  pokemonType2: PokemonType;
  currentPokemonId: string | null;
  showShiny: boolean;
  actions: {
    setPokemonType1: (pokemonType1: PokemonType) => void;
    setPokemonType2: (pokemonType2: PokemonType) => void;
    setCurrentPokemonId: (pokemonId: string) => void;
    setShowShiny: (shiny: boolean) => void;
  };
}

const useLocalStore = create<LocalStore>((set) => ({
  pokemonType1: `${Math.floor(Math.random() * 18) + 1}` as PokemonType,
  pokemonType2: `${Math.floor(Math.random() * 18) + 1}` as PokemonType,
  currentPokemonId: null,
  showShiny: false,
  actions: {
    setPokemonType1: (pokemonType1: PokemonType) => set({ pokemonType1 }),
    setPokemonType2: (pokemonType2: PokemonType) => set({ pokemonType2 }),
    setCurrentPokemonId: (pokemonId: string) => set({ currentPokemonId: pokemonId }),
    setShowShiny: (shiny: boolean) => set({ showShiny: shiny }),
  },
}));

export const usePokemonType1 = () => useLocalStore((state) => state.pokemonType1);
export const usePokemonType2 = () => useLocalStore((state) => state.pokemonType2);
export const useCurrentPokemonId = () => useLocalStore((state) => state.currentPokemonId);
export const useLocalStoreActions = () => useLocalStore((state) => state.actions);
export const useShowShiny = () => useLocalStore((state) => state.showShiny);

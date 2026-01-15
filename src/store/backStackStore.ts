import { create } from 'zustand';

type CloseFn = () => void;

interface BackStackState {
  modalStack: CloseFn[];
  pushModal: (close: CloseFn) => void;
  popModal: (close: CloseFn) => void;
  closeTopModal: () => boolean;
}

export const useBackStackStore = create<BackStackState>((set, get) => ({
  modalStack: [],

  pushModal: (close) =>
    set((state) => ({
      modalStack: [...state.modalStack, close],
    })),

  popModal: (close) =>
    set((state) => ({
      modalStack: state.modalStack.filter((fn) => fn !== close),
    })),

  closeTopModal: () => {
    const stack = get().modalStack;
    if (stack.length === 0) return false;

    const close = stack.at(-1);
    close?.();

    set({ modalStack: stack.slice(0, -1) });

    return true;
  },
}));

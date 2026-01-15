import { create } from 'zustand';

type CloseFn = () => void;

interface BackStackState {
  dialogStack: CloseFn[];
  pushDialog: (close: CloseFn) => void;
  popDialog: (close: CloseFn) => void;
  closeTopDialog: () => boolean;
}

export const useBackStackStore = create<BackStackState>((set, get) => ({
  dialogStack: [],

  pushDialog: (close) =>
    set((state) => ({
      dialogStack: [...state.dialogStack, close],
    })),

  popDialog: (close) =>
    set((state) => ({
      dialogStack: state.dialogStack.filter((fn) => fn !== close),
    })),

  closeTopDialog: () => {
    const stack = get().dialogStack;
    if (stack.length === 0) return false;

    const close = stack.at(-1);
    close?.();

    set({ dialogStack: stack.slice(0, -1) });

    return true;
  },
}));

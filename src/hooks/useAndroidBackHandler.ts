import { useEffect, useRef } from 'react';
import { app } from '@tauri-apps/api';
import { exit } from '@tauri-apps/plugin-process';
import { useBackStackStore } from '@/store/backStackStore';
import { isTauri } from '@/common/tauri';

export function useAndroidBackHandler(delayMs = 2000, onFirstExitPress?: () => void) {
  const closeTopDialog = useBackStackStore((state) => state.closeTopDialog);

  const isRegistered = useRef(false);
  const lastPress = useRef<number | null>(null);

  useEffect(() => {
    if (!isTauri) return;

    if (isRegistered.current) return;
    isRegistered.current = true;

    let unlisten: (() => void) | null = null;

    (async () => {
      const listener = await app.onBackButtonPress(() => {
        if (closeTopDialog()) return;

        const now = Date.now();

        if (lastPress.current && now - lastPress.current < delayMs) {
          void exit(0);
          return;
        }

        lastPress.current = now;
        onFirstExitPress?.();

        setTimeout(() => {
          lastPress.current = null;
        }, delayMs);
      });

      unlisten = () => {
        void listener.unregister();
      };
    })().catch((error) => {
      console.error('Error registering back button handler:', error);
    });

    return () => {
      unlisten?.();
      isRegistered.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

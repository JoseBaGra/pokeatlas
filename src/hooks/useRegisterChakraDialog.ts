import { useEffect } from 'react';
import { useBackStackStore } from '@/store/backStackStore';

export function useRegisterChakraDialog(isOpen: boolean, onClose: () => void) {
  const pushModal = useBackStackStore((s) => s.pushDialog);
  const popModal = useBackStackStore((s) => s.popDialog);

  useEffect(() => {
    if (!isOpen) return;

    pushModal(onClose);
    return () => popModal(onClose);
  }, [isOpen, onClose, pushModal, popModal]);
}

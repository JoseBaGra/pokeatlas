import { useEffect } from 'react';
import { useBackStackStore } from '@/store/backStackStore';

export function useRegisterChakraModal(isOpen: boolean, onClose: () => void) {
  const pushModal = useBackStackStore((s) => s.pushModal);
  const popModal = useBackStackStore((s) => s.popModal);

  useEffect(() => {
    if (!isOpen) return;

    pushModal(onClose);
    return () => popModal(onClose);
  }, [isOpen, onClose, pushModal, popModal]);
}

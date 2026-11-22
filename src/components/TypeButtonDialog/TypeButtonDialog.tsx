import { CloseButton, Dialog, Portal, useDisclosure } from '@chakra-ui/react';
import TypeButton from '../TypeButton/TypeButton';
import './TypeButtonDialog.scss';
import { POKEMON_TYPES, type PokemonType } from '@/types/types.tsx';
import { useRegisterChakraDialog } from '@/hooks/useRegisterChakraDialog';

type Props = {
  type: PokemonType;
  changeCallback: (prop: PokemonType) => void;
};

const TypeButtonDialog = ({ type, changeCallback }: Readonly<Props>) => {
  const { open, onOpen, onClose } = useDisclosure();
  useRegisterChakraDialog(open, onClose);

  return (
    <Dialog.Root
      placement='center'
      motionPreset='slide-in-bottom'
      open={open}
      onEscapeKeyDown={onClose}
      onInteractOutside={onClose}
    >
      <Dialog.Trigger asChild>
        <TypeButton text={POKEMON_TYPES[type]} onClick={onOpen} />
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>Change Type</Dialog.Title>
              <Dialog.CloseTrigger asChild onClick={onClose}>
                <CloseButton size='md' />
              </Dialog.CloseTrigger>
            </Dialog.Header>
            <Dialog.Body className='typeButtonDialog_grid'>
              {Object.keys(POKEMON_TYPES).map((typeId) => (
                <TypeButton
                  text={POKEMON_TYPES[typeId as PokemonType]}
                  key={typeId}
                  onClick={() => {
                    changeCallback(typeId as PokemonType);
                    onClose();
                  }}
                />
              ))}
            </Dialog.Body>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
};

export default TypeButtonDialog;

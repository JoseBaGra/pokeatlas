import React from 'react';
import { Button } from '@chakra-ui/react';
import './TypeButton.scss';
import { capitalizeFirstLetter } from '@/common/textManipulation';

type Props = {
  text: string;
} & React.ComponentPropsWithoutRef<typeof Button>;

const TypeButton = React.forwardRef<HTMLButtonElement, Props>(({ text, ...props }, ref) => {
  return (
    <Button
      {...props}
      ref={ref}
      className={`typeButton typeButton--${text}`}
      variant='outline'
      size='sm'
    >
      <img
        className='typeButton_icon'
        src={`/assets/types/${text === 'any' ? 'stellar' : text}.svg`}
        alt={`type icon`}
      />
      <span>{capitalizeFirstLetter(text)}</span>
    </Button>
  );
});

export default TypeButton;

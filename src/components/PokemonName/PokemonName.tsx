import GenderFemaleIcon from '@/assets/icons/gender-female.svg?react';
import GenderMaleIcon from '@/assets/icons/gender-male.svg?react';
import './PokemonName.scss';

type PokemonNameProps = {
  name: string;
  className?: string;
};

const PokemonName = ({ name, className }: PokemonNameProps) => {
  const isFemale = name.endsWith('♀');
  const isMale = name.endsWith('♂');
  const gender = isFemale ? 'female' : isMale ? 'male' : null;
  const nameWithoutSymbol = gender ? name.slice(0, -1) : name;
  const GenderIcon = isFemale ? GenderFemaleIcon : GenderMaleIcon;

  return (
    <span className={`pokemon-name-with-gender-icon ${className}`}>
      {nameWithoutSymbol}
      {gender && <GenderIcon className='pokemon-name-gender-icon' role='img' aria-label={gender} />}
    </span>
  );
};

export default PokemonName;

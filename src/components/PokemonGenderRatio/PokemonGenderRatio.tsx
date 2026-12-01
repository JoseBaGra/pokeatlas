import GenderFemaleIcon from '@/assets/icons/gender-female.svg?react';
import GenderMaleIcon from '@/assets/icons/gender-male.svg?react';
import './PokemonGenderRatio.scss';

type PokemonGenderRatioProps = {
  genderRate: number;
};

const PokemonGenderRatio = ({ genderRate }: PokemonGenderRatioProps) => {
  if (genderRate === -1) {
    return (
      <div className='pokemon-gender-ratio'>
        <span className='pokemon-gender-ratio-label'>Gender Ratio:</span>
        <span>Gender Unknown</span>
      </div>
    );
  }

  const femalePercentage = genderRate * 12.5;
  const malePercentage = 100 - femalePercentage;

  return (
    <div className='pokemon-gender-ratio'>
      <span className='pokemon-gender-ratio-label'>Gender Ratio:</span>
      <div
        className='pokemon-gender-ratio-bar'
        role='img'
        aria-label={`${femalePercentage}% female, ${malePercentage}% male`}
      >
        <span
          className='pokemon-gender-ratio-bar-female'
          style={{ width: `${femalePercentage}%` }}
        />
        <span className='pokemon-gender-ratio-bar-male' style={{ width: `${malePercentage}%` }} />
      </div>
      <div className='pokemon-gender-ratio-values'>
        <span className='pokemon-gender-ratio-female'>
          <GenderFemaleIcon aria-hidden='true' />
          {femalePercentage}% Female
        </span>
        <span className='pokemon-gender-ratio-male'>
          <GenderMaleIcon aria-hidden='true' />
          {malePercentage}% Male
        </span>
      </div>
    </div>
  );
};

export default PokemonGenderRatio;

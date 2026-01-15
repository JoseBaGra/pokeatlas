import { capitalizeFirstLetter } from '@/common/textManipulation';
import './TypeLabel.scss';

type Props = {
  text: string;
};

function TypeLabel({ text }: Readonly<Props>) {
  return (
    <div className={`type-label type-label--${text}`}>
      <img className='type-label_icon' src={`/assets/types/${text}.svg`} alt={`text icon`} />
      <span>{capitalizeFirstLetter(text)}</span>
    </div>
  );
}

export default TypeLabel;

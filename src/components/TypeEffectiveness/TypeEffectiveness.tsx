import { Heading, List } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import './TypeEffectiveness.scss';
import { useQuery } from '@apollo/client/react';
import { usePokemonType1, usePokemonType2 } from '@/store/localStore';
import {
  getTypeEffectiveness,
  type TypeEffectivenessData,
} from '@/common/graphql/TypeEffectivenessQuery';
import { capitalizeFirstLetter } from '@/common/textManipulation';

const FRACTIONS = {
  half: '½',
  quarter: '¼',
};

interface TypeEffectivenessState {
  superEffective: Record<string, number>;
  normalEffective: string[];
  resist: Record<string, string>;
  immune: string[];
}

const computeEffectiveness = (data: TypeEffectivenessData): TypeEffectivenessState => {
  const superEffective: Record<string, number> = {};
  const normalEffective: string[] = [];
  const resist: Record<string, string> = {};
  const immune: string[] = [];

  const typeEfficacies = data.type[0].TypeefficaciesByTargetTypeId;
  const isSingleType = data.type.length === 1;

  typeEfficacies.forEach((entry, i) => {
    const targetType = entry.type.name;
    const type1Factor = isSingleType
      ? 100
      : (data.type[1].TypeefficaciesByTargetTypeId[i]?.damage_factor ?? 100);
    const damageFactor = (entry.damage_factor * type1Factor) / 100;

    if (damageFactor === 0) {
      immune.push(targetType);
    } else if (damageFactor === 100) {
      normalEffective.push(targetType);
    } else if (damageFactor >= 200) {
      superEffective[targetType] = damageFactor / 100;
    } else {
      resist[targetType] = damageFactor === 25 ? FRACTIONS.quarter : FRACTIONS.half;
    }
  });

  return { superEffective, normalEffective, resist, immune };
};

const TypeEffectiveness = () => {
  const type1 = usePokemonType1();
  const type2 = usePokemonType2();

  const { data: typeEffectivenessData } = useQuery<TypeEffectivenessData>(getTypeEffectiveness, {
    variables: { type1, type2 },
    nextFetchPolicy: 'cache-first',
  });

  const [effectiveness, setEffectiveness] = useState<TypeEffectivenessState>({
    superEffective: {},
    normalEffective: [],
    resist: {},
    immune: [],
  });

  useEffect(() => {
    if (!typeEffectivenessData) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEffectiveness(computeEffectiveness(typeEffectivenessData));
  }, [typeEffectivenessData]);

  const { superEffective, normalEffective, resist, immune } = effectiveness;

  const renderList = (
    items: string[],
    getIndicator: (type: string) => string,
    getSuffix?: (type: string) => string,
  ) => (
    <List.Root variant='plain'>
      {items.length === 0 ? (
        <List.Item className='type-color type-color--none'>Nothing</List.Item>
      ) : (
        items.map((type) => (
          <List.Item key={type} className={`type-color type-color--${type}`}>
            <List.Indicator>{getIndicator(type)}</List.Indicator>
            <span>{capitalizeFirstLetter(type)}</span>
            {getSuffix?.(type)}
          </List.Item>
        ))
      )}
    </List.Root>
  );

  return (
    <div className='type-effectiveness-container'>
      <div>
        <Heading as='h2'>Super Effective</Heading>
        {renderList(
          Object.keys(superEffective),
          (type) => `${superEffective[type]}×`,
          (type) => (superEffective[type] === 4 ? ' **' : ''),
        )}

        <Heading as='h2'>Normal Effect</Heading>
        {renderList(normalEffective, () => '1×')}
      </div>
      <div>
        <Heading as='h2'>Resist</Heading>
        {renderList(
          Object.keys(resist),
          (type) => `${resist[type]}×`,
          (type) => (resist[type] === FRACTIONS.quarter ? ' **' : ''),
        )}

        <Heading as='h2'>No Effect</Heading>
        {renderList(immune, () => '0×')}
      </div>
    </div>
  );
};

export default TypeEffectiveness;

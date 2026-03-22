import { Heading, List } from '@chakra-ui/react';
import { useEffect, useState } from 'react';
import './TypeEffectiveness.scss';
import { useQuery } from '@apollo/client/react';
import { usePokemonType1, usePokemonType2 } from '@/store/localStore';
import { getTypeEffectiveness, type TypeEffectivenessData } from './TypeEffectivenessQuery';

const fractions = {
  half: '½',
  quarter: '¼',
};

const TypeEffectiveness = () => {
  const type1 = usePokemonType1();
  const type2 = usePokemonType2();
  const { data: typeEffectivenessData } = useQuery<TypeEffectivenessData>(getTypeEffectiveness, {
    variables: { type1, type2 },
    nextFetchPolicy: 'cache-first',
  });
  const [superEffective, setSuperEffective] = useState<Record<string, number>>({});
  const [normalEffective, setNormalEffective] = useState<string[]>([]);
  const [resist, setResist] = useState<Record<string, string>>({});
  const [immune, setImmune] = useState<string[]>([]);

  useEffect(() => {
    updateTypeEffectiveness();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeEffectivenessData]);

  const updateTypeEffectiveness = () => {
    if (!typeEffectivenessData) {
      return;
    }

    const updateTypeEffectivenessForOneType = () => {
      const superEffective: Record<string, number> = {},
        normalEffect: string[] = [],
        resist: Record<string, string> = {},
        noEffect: string[] = [];

      for (const type of typeEffectivenessData.type[0].TypeefficaciesByTargetTypeId) {
        if (type.damage_factor >= 200) {
          superEffective[type.type.name] = type.damage_factor / 100;
        } else if (type.damage_factor === 100) {
          normalEffect.push(type.type.name);
        } else if (type.damage_factor === 0) {
          noEffect.push(type.type.name);
        } else {
          resist[type.type.name] = fractions.half;
        }
      }
      setSuperEffective(superEffective);
      setNormalEffective(normalEffect);
      setResist(resist);
      setImmune(noEffect);
    };

    const updateTypeEffectivenessForTwoTypes = () => {
      const superEffective: Record<string, number> = {},
        normalEffect: string[] = [],
        resist: Record<string, string> = {},
        noEffect: string[] = [];

      for (let i = 0; i < typeEffectivenessData.type[0].TypeefficaciesByTargetTypeId.length; i++) {
        const damageFactor =
          (typeEffectivenessData.type[0].TypeefficaciesByTargetTypeId[i].damage_factor *
            (typeEffectivenessData.type[1].TypeefficaciesByTargetTypeId[i]?.damage_factor ?? 100)) /
          100;
        const targetType = typeEffectivenessData?.type[0].TypeefficaciesByTargetTypeId[i].type.name;
        if (damageFactor >= 200) {
          superEffective[targetType] = damageFactor / 100;
        } else if (damageFactor === 100) {
          normalEffect.push(targetType);
        } else if (damageFactor === 0) {
          noEffect.push(targetType);
        } else {
          if (damageFactor === 25) {
            resist[targetType] = fractions.quarter;
            continue;
          }

          resist[targetType] = fractions.half;
        }
        setSuperEffective(superEffective);
        setNormalEffective(normalEffect);
        setResist(resist);
        setImmune(noEffect);
      }
    };

    if (typeEffectivenessData?.type.length === 1) {
      updateTypeEffectivenessForOneType();
    } else {
      updateTypeEffectivenessForTwoTypes();
    }
  };

  return (
    <div className='type-effectiveness-container'>
      <div>
        <Heading as='h2'>Super Effective</Heading>
        <List.Root variant='plain'>
          {(Object.keys(superEffective).length === 0 && (
            <List.Item key='no-super-effective' className='type-color type-color--none'>
              Nothing
            </List.Item>
          )) ||
            Object.keys(superEffective).map((type) => (
              <List.Item key={type} className={`type-color type-color--${type}`}>
                <List.Indicator>{`${superEffective[type]}×`}</List.Indicator>
                {type.at(0)?.toUpperCase() + type.slice(1) + (superEffective[type] === 4 ? ' **' : '')}
              </List.Item>
            ))}
        </List.Root>

        <Heading as='h2'>Normal Effect</Heading>
        <List.Root variant='plain'>
          {(normalEffective.length === 0 && (
            <List.Item key='no-normal-effect' className='type-color type-color--none'>
              Nothing
            </List.Item>
          )) ||
            normalEffective.map((type) => (
              <List.Item key={type} className={`type-color type-color--${type}`}>
                <List.Indicator>{`1×`}</List.Indicator>
                {type.at(0)?.toUpperCase() + type.slice(1)}
              </List.Item>
            ))}
        </List.Root>
      </div>
      <div>
        <Heading as='h2'>Resist</Heading>
        <List.Root variant='plain'>
          {(Object.keys(resist).length === 0 && (
            <List.Item key='no-resist' className='type-color type-color--none'>
              Nothing
            </List.Item>
          )) ||
            Object.keys(resist).map((type) => (
              <List.Item key={type} className={`type-color type-color--${type}`}>
                <List.Indicator>{`${resist[type]}×`}</List.Indicator>
                {type.at(0)?.toUpperCase() + type.slice(1) + (resist[type] === fractions.quarter ? ' **' : '')}
              </List.Item>
            ))}
        </List.Root>

        <Heading as='h2'>No Effect</Heading>
        <List.Root variant='plain'>
          {(immune.length === 0 && (
            <List.Item key='no-immunity' className='type-color type-color--none'>
              Nothing
            </List.Item>
          )) ||
            immune.map((type) => (
              <List.Item key={type} className={`type-color type-color--${type}`}>
                <List.Indicator>{`0×`}</List.Indicator>
                {type.at(0)?.toUpperCase() + type.slice(1)}
              </List.Item>
            ))}
        </List.Root>
      </div>
    </div>
  );
};

export default TypeEffectiveness;

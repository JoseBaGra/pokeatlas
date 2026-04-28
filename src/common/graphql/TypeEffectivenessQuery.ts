import { gql } from '@apollo/client';

export interface TypeEffectivenessData {
  type: {
    id: string;
    name: string;
    TypeefficaciesByTargetTypeId: {
      damage_factor: number;
      damage_type_id: string;
      id: string;
      target_type_id: string;
      type: {
        name: string;
      };
    }[];
  }[];
}

export const getTypeEffectiveness = gql`
  query getTypeEffectiveness($type1: Int!, $type2: Int!) {
    type(where: { id: { _in: [$type1, $type2] } }) {
      id
      name
      TypeefficaciesByTargetTypeId {
        damage_factor
        damage_type_id
        id
        target_type_id
        type {
          name
        }
      }
    }
  }
`;

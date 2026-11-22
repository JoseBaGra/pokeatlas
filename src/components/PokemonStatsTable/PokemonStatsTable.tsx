import { Table } from '@chakra-ui/react';
import './PokemonStatsTable.scss';

export type pokemonStats = {
  'hp': number;
  'attack': number;
  'defense': number;
  'special-attack': number;
  'special-defense': number;
  'speed': number;
  'total': number;
};
type Props = {
  pokemonStats: pokemonStats;
};

function PokemonStatsTable({ pokemonStats }: Readonly<Props>) {
  return (
    <Table.Root size='sm' variant={'outline'} showColumnBorder className={'stats-table'}>
      <>
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeader
              className='stats-table-header stats-table-header--hp'
              textAlign='middle'
            >
              HP
            </Table.ColumnHeader>
            <Table.ColumnHeader className='stats-table-header stats-table-header--attack'>
              ATK
            </Table.ColumnHeader>
            <Table.ColumnHeader className='stats-table-header stats-table-header--special-attack'>
              S.ATK
            </Table.ColumnHeader>
            <Table.ColumnHeader className='stats-table-header stats-table-header--defense'>
              DEF
            </Table.ColumnHeader>
            <Table.ColumnHeader className='stats-table-header stats-table-header--special-defense'>
              S.DEF
            </Table.ColumnHeader>
            <Table.ColumnHeader className='stats-table-header stats-table-header--speed'>
              Speed
            </Table.ColumnHeader>
            <Table.ColumnHeader className='stats-table-header stats-table-header--total'>
              Total
            </Table.ColumnHeader>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          <Table.Row>
            <Table.Cell className='stats-table-cell'>{pokemonStats.hp}</Table.Cell>
            <Table.Cell className='stats-table-cell'>{pokemonStats.attack}</Table.Cell>
            <Table.Cell className='stats-table-cell'>{pokemonStats['special-attack']}</Table.Cell>
            <Table.Cell className='stats-table-cell'>{pokemonStats.defense}</Table.Cell>
            <Table.Cell className='stats-table-cell'>{pokemonStats['special-defense']}</Table.Cell>
            <Table.Cell className='stats-table-cell'>{pokemonStats.speed}</Table.Cell>
            <Table.Cell className='stats-table-cell'>{pokemonStats.total}</Table.Cell>
          </Table.Row>
        </Table.Body>
      </>
    </Table.Root>
  );
}

export default PokemonStatsTable;

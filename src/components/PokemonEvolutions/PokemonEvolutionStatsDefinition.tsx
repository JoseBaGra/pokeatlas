import './PokemonEvolutions.scss';

export const EVOLUTION_STAT_DEFINITIONS = [
  { key: 'hp', label: 'HP' },
  { key: 'attack', label: 'ATK' },
  { key: 'special-attack', label: 'S.ATK' },
  { key: 'defense', label: 'DEF' },
  { key: 'special-defense', label: 'S.DEF' },
  { key: 'speed', label: 'Speed' },
  { key: 'total', label: 'TOTAL' },
] as const;

const PokemonEvolutionStatsDefinition = () => (
  <div className='pokemon-evolution-stats-definition-container'>
    <div className='pokemon-evolution-stats-definition-labels'>
      {EVOLUTION_STAT_DEFINITIONS.map(({ key, label }) => (
        <p
          key={key}
          className={`pokemon-evolution-stat-definition pokemon-evolution-stat-definition--${key}`}
        >
          {label}
        </p>
      ))}
    </div>
  </div>
);

export default PokemonEvolutionStatsDefinition;

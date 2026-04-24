export const metersToFeetInches = (meters: number): string => {
  const totalInches = Math.round(meters * 39.3701);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;

  return `${feet}' ${inches}"`;
};
export const kgToLbs = (kilograms: number): string => {
  return (kilograms * 2.20462).toFixed(2);
};

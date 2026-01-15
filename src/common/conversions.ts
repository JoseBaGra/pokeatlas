export const metersToFeetInches = (meters: number): string => {
  const totalFeet = meters * 3.28084;
  let feet = Math.floor(totalFeet);
  const remainingFeet = totalFeet - feet;
  let inches = Math.round(remainingFeet * 12);

  if (inches === 12) {
    feet += 1;
    inches = 0;
  }

  return `${feet}' ${inches}"`;
};
export const kgToLbs = (kilograms: number): string => {
  const pounds = kilograms * 2.20462;
  return pounds.toFixed(2);
};

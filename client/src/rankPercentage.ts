// Use the same precision on the board, the play and the device history.
export function rankPercentage(value: number) {
  if (value > 0 && value < .0005) return '<0.1%';
  if (value < 1 && value >= .9995) return '>99.9%';
  return Number((value * 100).toFixed(1)) + '%';
}

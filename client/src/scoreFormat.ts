export function pct(value: number) {
  return value > 0 && value < 0.0005 ? '<0.1%' : (100 * value).toFixed(1) + '%';
}

export function changeInPoints(after: number, before: number) {
  const points = 100 * (after - before);
  if (Math.abs(points) < 0.05) return 'No change';
  return (points > 0 ? '+' : '') + points.toFixed(1) + ' pp';
}

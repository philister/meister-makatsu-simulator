export function buildSeatStrategies(counts) {
  const seatStrategyIds = [];
  for (const { id, count } of counts) {
    if (!Number.isInteger(count) || count < 0 || count > 6) {
      throw new Error(`Die Spieleranzahl für ${id} muss eine ganze Zahl zwischen 0 und 6 sein.`);
    }
    for (let index = 0; index < count; index += 1) {
      seatStrategyIds.push(id);
    }
  }
  if (seatStrategyIds.length < 2 || seatStrategyIds.length > 6) {
    throw new Error('Insgesamt müssen zwischen 2 und 6 Spielern teilnehmen.');
  }
  return seatStrategyIds;
}

export function rotateSeatStrategies(seatStrategyIds, iteration) {
  const playerCount = seatStrategyIds.length;
  const rotation = iteration % playerCount;
  return seatStrategyIds.map((_, seat) => seatStrategyIds[(seat + rotation) % playerCount]);
}

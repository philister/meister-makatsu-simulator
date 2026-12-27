import { MAX_PENALTY_SCORE } from './engine.js';

export function createSimulationStats(strategyIds) {
  if (new Set(strategyIds).size !== strategyIds.length) {
    throw new Error('Strategie-IDs müssen eindeutig sein.');
  }
  const data = {};
  for (const id of strategyIds) {
    data[id] = {
      games: 0,
      wins: 0,
      scoreSum: 0,
      phaseScoreSums: [0, 0, 0],
      scoreCounts: Array(MAX_PENALTY_SCORE + 1).fill(0),
    };
  }
  return { strategyIds: [...strategyIds], data };
}

export function recordGame(stats, seatStrategyIds, result) {
  if (seatStrategyIds.length !== result.scores.length || seatStrategyIds.length !== result.phaseScores.length) {
    throw new Error('Sitzplätze und Spielergebnis passen nicht zusammen.');
  }
  seatStrategyIds.forEach((id, seat) => {
    const data = stats.data[id];
    if (!data) {
      throw new Error(`Unbekannte Strategie: ${id}`);
    }
    const score = result.scores[seat];
    if (!Number.isInteger(score) || score < 0 || score > MAX_PENALTY_SCORE) {
      throw new Error(`Ungültiger Punktestand: ${score}`);
    }
    data.games += 1;
    data.wins += result.winner === seat ? 1 : 0;
    data.scoreSum += score;
    data.scoreCounts[score] += 1;
    for (let phase = 0; phase < 3; phase += 1) {
      data.phaseScoreSums[phase] += result.phaseScores[seat][phase];
    }
  });
}

function valueAt(counts, index) {
  let cumulative = 0;
  for (let value = 0; value < counts.length; value += 1) {
    cumulative += counts[value];
    if (cumulative > index) {
      return value;
    }
  }
  throw new Error('Median kann nicht bestimmt werden.');
}

function medianFromCounts(counts, games) {
  if (games === 0) {
    return 0;
  }
  if (games % 2 === 1) {
    return valueAt(counts, Math.floor(games / 2));
  }
  const lower = valueAt(counts, games / 2 - 1);
  const upper = valueAt(counts, games / 2);
  return (lower + upper) / 2;
}

export function wilsonInterval(wins, games, z = 1.96) {
  if (games === 0) {
    return [0, 0];
  }
  const proportion = wins / games;
  const denominator = 1 + (z * z) / games;
  const center = (proportion + (z * z) / (2 * games)) / denominator;
  const margin = (z * Math.sqrt((proportion * (1 - proportion)) / games + (z * z) / (4 * games * games))) / denominator;
  return [Math.max(0, center - margin), Math.min(1, center + margin)];
}

export function finalizeSimulationStats(stats) {
  return stats.strategyIds
    .map((id) => {
      const data = stats.data[id];
      const averageScore = data.games === 0 ? 0 : data.scoreSum / data.games;
      const winRate = data.games === 0 ? 0 : data.wins / data.games;
      return {
        id,
        games: data.games,
        wins: data.wins,
        winRate,
        winRateInterval: wilsonInterval(data.wins, data.games),
        averageScore,
        medianScore: medianFromCounts(data.scoreCounts, data.games),
        averagePhaseScores: data.phaseScoreSums.map((sum) => (data.games === 0 ? 0 : sum / data.games)),
      };
    })
    .sort((left, right) => right.winRate - left.winRate || left.averageScore - right.averageScore);
}

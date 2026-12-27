import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulationStats, finalizeSimulationStats, recordGame, wilsonInterval } from '../src/stats.js';

test('Statistik zählt Siege, Punkte und Mediane je Strategie', () => {
  const stats = createSimulationStats(['a', 'b']);
  recordGame(stats, ['a', 'b'], {
    scores: [5, 3],
    phaseScores: [[1, 2, 2], [2, 1, 0]],
    winner: 0,
  });
  recordGame(stats, ['b', 'a'], {
    scores: [4, 6],
    phaseScores: [[2, 1, 1], [1, 2, 3]],
    winner: 0,
  });
  const rows = finalizeSimulationStats(stats);
  assert.equal(rows.length, 2);
  const a = rows.find((row) => row.id === 'a');
  const b = rows.find((row) => row.id === 'b');
  assert.equal(a.games, 2);
  assert.equal(a.wins, 1);
  assert.equal(a.averageScore, 5.5);
  assert.equal(a.medianScore, 5.5);
  assert.equal(b.wins, 1);
  assert.equal(b.averageScore, 3.5);
  assert.equal(rows[0].id, 'b');
});

test('Das Wilson-Intervall enthält die beobachtete Siegquote', () => {
  const [lower, upper] = wilsonInterval(5, 10);
  assert.ok(lower < 0.5);
  assert.ok(upper > 0.5);
  assert.deepEqual(wilsonInterval(0, 0), [0, 0]);
});

test('Mehrere Spieler mit derselben Strategie werden separat gezählt', () => {
  const stats = createSimulationStats(['a']);
  recordGame(stats, ['a', 'a'], {
    scores: [4, 6],
    phaseScores: [[1, 1, 2], [2, 1, 3]],
    winner: 1,
  });
  const [row] = finalizeSimulationStats(stats);
  assert.equal(row.games, 2);
  assert.equal(row.wins, 1);
  assert.equal(row.winRate, 0.5);
  assert.equal(row.averageScore, 5);
  assert.equal(row.medianScore, 5);
});

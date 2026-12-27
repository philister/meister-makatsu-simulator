import { playGame } from './engine.js';
import { buildSeatStrategies, rotateSeatStrategies } from './lineup.js';
import { STRATEGIES } from './strategies.js';
import { createSimulationStats, finalizeSimulationStats, recordGame } from './stats.js';

const options = document.querySelector('#strategy-options');
const gamesInput = document.querySelector('#games');
const seedInput = document.querySelector('#seed');
const runButton = document.querySelector('#run');
const formError = document.querySelector('#form-error');
const playerTotal = document.querySelector('#player-total');
const progressWrap = document.querySelector('#progress-wrap');
const progress = document.querySelector('#progress');
const progressText = document.querySelector('#progress-text');
const results = document.querySelector('#results');
const summary = document.querySelector('#summary');
const resultRows = document.querySelector('#result-rows');
const defaultCounts = { random: 1, low: 1, high: 1, adaptive: 1 };
const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat('de-DE', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

for (const [id, strategy] of Object.entries(STRATEGIES)) {
  const label = document.createElement('label');
  label.className = 'strategy-option';
  const content = document.createElement('span');
  const name = document.createElement('strong');
  name.textContent = strategy.name;
  const description = document.createElement('small');
  description.textContent = strategy.description;
  content.append(name, description);
  const countLabel = document.createElement('span');
  countLabel.className = 'player-count';
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '0';
  input.max = '6';
  input.step = '1';
  input.value = String(defaultCounts[id] ?? 0);
  input.dataset.strategy = id;
  input.setAttribute('aria-label', `${strategy.name}: Anzahl Spieler`);
  countLabel.append(input, document.createTextNode('Spieler'));
  label.append(content, countLabel);
  options.append(label);
}

function strategyCounts() {
  return [...options.querySelectorAll('input[data-strategy]')].map((input) => ({
    id: input.dataset.strategy,
    count: Number(input.value),
  }));
}

function updatePlayerTotal() {
  const total = strategyCounts().reduce((sum, { count }) => sum + (Number.isFinite(count) ? count : 0), 0);
  playerTotal.textContent = `Spieler insgesamt: ${total} / 6 (mindestens 2)`;
  playerTotal.classList.toggle('error', !Number.isInteger(total) || total < 2 || total > 6);
}

options.addEventListener('input', updatePlayerTotal);
updatePlayerTotal();

function renderResults(rows, total, seed, totalPlayers, seatStrategyIds) {
  const best = rows[0];
  summary.textContent = `${numberFormat.format(total)} Partien mit ${totalPlayers} Spielern und Seed „${seed}“. Statistisch bester Kandidat: ${STRATEGIES[best.id].name} mit ${percentFormat.format(best.winRate)} Siegen und ${numberFormat.format(best.averageScore)} Minuspunkten im Schnitt.`;
  resultRows.replaceChildren();
  rows.forEach((row, index) => {
    const tableRow = document.createElement('tr');
    const players = seatStrategyIds.filter((id) => id === row.id).length;
    const values = [
      index + 1,
      STRATEGIES[row.id].name,
      players,
      numberFormat.format(row.wins),
      percentFormat.format(row.winRate),
      `${percentFormat.format(row.winRateInterval[0])}–${percentFormat.format(row.winRateInterval[1])}`,
      numberFormat.format(row.averageScore),
      numberFormat.format(row.medianScore),
    ];
    values.forEach((value, cellIndex) => {
      const cell = document.createElement('td');
      if (cellIndex === 4) {
        const rate = document.createElement('div');
        rate.className = 'rate';
        const bar = document.createElement('span');
        bar.style.width = `${row.winRate * 100}%`;
        const text = document.createElement('span');
        text.textContent = value;
        rate.append(bar, text);
        cell.append(rate);
      } else {
        cell.textContent = value;
      }
      tableRow.append(cell);
    });
    resultRows.append(tableRow);
  });
  results.hidden = false;
}

runButton.addEventListener('click', async () => {
  const total = Number(gamesInput.value);
  const seed = seedInput.value.trim() || 'makatsu';
  formError.textContent = '';
  let seatStrategyIds;
  try {
    seatStrategyIds = buildSeatStrategies(strategyCounts());
  } catch (error) {
    formError.textContent = error.message;
    return;
  }
  const totalPlayers = seatStrategyIds.length;
  if (!Number.isInteger(total) || total < 100 || total > 1000000) {
    formError.textContent = 'Die Anzahl Spiele muss zwischen 100 und 1.000.000 liegen.';
    return;
  }

  runButton.disabled = true;
  results.hidden = true;
  progressWrap.hidden = false;
  progress.value = 0;
  progressText.textContent = `0 von ${numberFormat.format(total)} Spielen`;
  const stats = createSimulationStats([...new Set(seatStrategyIds)]);
  let completed = 0;

  try {
    while (completed < total) {
      const batchSize = total > 100000 ? 1000 : 250;
      const batch = Math.min(batchSize, total - completed);
      for (let offset = 0; offset < batch; offset += 1) {
        const index = completed + offset;
        const rotated = rotateSeatStrategies(seatStrategyIds, index);
        const result = playGame({
          seed: `${seed}:${index}`,
          strategies: rotated.map((id) => STRATEGIES[id].choose),
        });
        recordGame(stats, rotated, result);
      }
      completed += batch;
      progress.value = (completed / total) * 100;
      progressText.textContent = `${numberFormat.format(completed)} von ${numberFormat.format(total)} Spielen`;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    renderResults(finalizeSimulationStats(stats), total, seed, totalPlayers, seatStrategyIds);
  } catch (error) {
    formError.textContent = error.message;
  } finally {
    runButton.disabled = false;
    progressWrap.hidden = true;
  }
});

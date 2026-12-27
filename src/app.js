import { playGame } from './engine.js';
import { STRATEGIES } from './strategies.js';
import { createSimulationStats, finalizeSimulationStats, recordGame } from './stats.js';

const options = document.querySelector('#strategy-options');
const gamesInput = document.querySelector('#games');
const seedInput = document.querySelector('#seed');
const runButton = document.querySelector('#run');
const formError = document.querySelector('#form-error');
const progressWrap = document.querySelector('#progress-wrap');
const progress = document.querySelector('#progress');
const progressText = document.querySelector('#progress-text');
const results = document.querySelector('#results');
const summary = document.querySelector('#summary');
const resultRows = document.querySelector('#result-rows');
const defaultSelected = new Set(['random', 'low', 'high', 'adaptive']);
const numberFormat = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 2 });
const percentFormat = new Intl.NumberFormat('de-DE', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

for (const [id, strategy] of Object.entries(STRATEGIES)) {
  const label = document.createElement('label');
  label.className = 'strategy-option';
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = id;
  input.checked = defaultSelected.has(id);
  const content = document.createElement('span');
  const name = document.createElement('strong');
  name.textContent = strategy.name;
  const description = document.createElement('small');
  description.textContent = strategy.description;
  content.append(name, description);
  label.append(input, content);
  options.append(label);
}

function selectedStrategies() {
  return [...options.querySelectorAll('input:checked')].map((input) => input.value);
}

function renderResults(rows, total, seed) {
  const best = rows[0];
  summary.textContent = `${numberFormat.format(total)} Partien mit Seed „${seed}“. Statistisch bester Kandidat: ${STRATEGIES[best.id].name} mit ${percentFormat.format(best.winRate)} Siegen und ${numberFormat.format(best.averageScore)} Minuspunkten im Schnitt.`;
  resultRows.replaceChildren();
  rows.forEach((row, index) => {
    const tableRow = document.createElement('tr');
    const values = [
      index + 1,
      STRATEGIES[row.id].name,
      numberFormat.format(row.wins),
      percentFormat.format(row.winRate),
      `${percentFormat.format(row.winRateInterval[0])}–${percentFormat.format(row.winRateInterval[1])}`,
      numberFormat.format(row.averageScore),
      numberFormat.format(row.medianScore),
    ];
    values.forEach((value, cellIndex) => {
      const cell = document.createElement('td');
      if (cellIndex === 3) {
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
  const selected = selectedStrategies();
  const total = Number(gamesInput.value);
  const seed = seedInput.value.trim() || 'makatsu';
  formError.textContent = '';
  if (selected.length < 2) {
    formError.textContent = 'Bitte wähle mindestens zwei Strategien aus.';
    return;
  }
  if (!Number.isInteger(total) || total < 100 || total > 1000000) {
    formError.textContent = 'Die Anzahl Spiele muss zwischen 100 und 1.000.000 liegen.';
    return;
  }

  runButton.disabled = true;
  results.hidden = true;
  progressWrap.hidden = false;
  progress.value = 0;
  progressText.textContent = `0 von ${numberFormat.format(total)} Spielen`;
  const stats = createSimulationStats(selected);
  let completed = 0;

  try {
    while (completed < total) {
      const batchSize = total > 100000 ? 1000 : 250;
      const batch = Math.min(batchSize, total - completed);
      for (let offset = 0; offset < batch; offset += 1) {
        const index = completed + offset;
        const rotation = index % selected.length;
        const seatStrategyIds = selected.map((_, seat) => selected[(seat + rotation) % selected.length]);
        const result = playGame({
          seed: `${seed}:${index}`,
          strategies: seatStrategyIds.map((id) => STRATEGIES[id].choose),
        });
        recordGame(stats, seatStrategyIds, result);
      }
      completed += batch;
      progress.value = (completed / total) * 100;
      progressText.textContent = `${numberFormat.format(completed)} von ${numberFormat.format(total)} Spielen`;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    renderResults(finalizeSimulationStats(stats), total, seed);
  } catch (error) {
    formError.textContent = error.message;
  } finally {
    runButton.disabled = false;
    progressWrap.hidden = true;
  }
});

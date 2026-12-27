export const COLORS = Object.freeze(['blue', 'yellow', 'purple']);
export const PHASE_ROUNDS = Object.freeze({ 1: 6, 2: 3, 3: 2 });
export const PHASE_MULTIPLIER = Object.freeze({ 1: 1, 2: 2, 3: 3 });
export const MAX_PENALTY_SCORE = 72;

export function hashSeed(value) {
  const text = String(value);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function createRng(seed) {
  let state = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDeck() {
  const deck = [];
  for (const color of COLORS) {
    for (let value = 1; value <= 8; value += 1) {
      deck.push({ id: `${color}-${value}`, color, value });
    }
  }
  return deck;
}

function shuffle(cards, rng) {
  const shuffled = [...cards];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const target = Math.floor(rng() * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }
  return shuffled;
}

export function evaluateRound(plays, phase) {
  const multiplier = PHASE_MULTIPLIER[phase];
  if (!multiplier) {
    throw new Error(`Unbekannte Phase: ${phase}`);
  }
  const awards = [];
  let purpleWinner = null;
  for (const color of COLORS) {
    const colorPlays = plays.filter((play) => play.card.color === color);
    if (colorPlays.length === 0) {
      continue;
    }
    const highestValue = Math.max(...colorPlays.map((play) => play.card.value));
    const tied = colorPlays.filter((play) => play.card.value === highestValue);
    const winningPlay = tied.reduce((latest, play) => (play.sequence > latest.sequence ? play : latest));
    const points = (color === 'yellow' ? 2 : 1) * multiplier;
    awards.push({ playerId: winningPlay.playerId, color, points, card: winningPlay.card });
    if (color === 'purple') {
      purpleWinner = winningPlay.playerId;
    }
  }
  return { awards, purpleWinner };
}

export function determineWinner(scores, master) {
  const minimum = Math.min(...scores);
  const tied = scores
    .map((score, playerId) => ({ score, playerId }))
    .filter((entry) => entry.score === minimum);
  return tied.length === 1 ? tied[0].playerId : master;
}

export function playGame({ seed = 1, strategies, includeLog = false } = {}) {
  if (!Array.isArray(strategies) || strategies.length < 2 || strategies.length > 6) {
    throw new Error('Es werden 2 bis 6 Strategien benötigt.');
  }
  if (strategies.some((strategy) => typeof strategy !== 'function')) {
    throw new Error('Jede Strategie muss eine Funktion sein.');
  }
  const rng = createRng(seed);
  const players = strategies.map((strategy, id) => ({
    id,
    strategy,
    deck: shuffle(createDeck(), rng),
    hand: [],
    reserve: [],
    score: 0,
    phaseScores: [0, 0, 0],
  }));
  const playerCount = players.length;
  let master = Math.floor(rng() * playerCount);
  let phase = 1;
  let roundInPhase = 1;
  let sequence = 0;
  const log = [];

  const draw = (player, count) => {
    if (player.deck.length < count) {
      throw new Error(`Spieler ${player.id} kann ${count} Karten nicht ziehen.`);
    }
    for (let index = 0; index < count; index += 1) {
      player.hand.push(player.deck.pop());
    }
  };

  const beginPhase = () => {
    if (phase > 1) {
      for (const player of players) {
        player.deck = shuffle(player.reserve, rng);
        player.reserve = [];
      }
    }
    for (const player of players) {
      draw(player, 4);
    }
  };

  const finishRound = () => {
    if (phase < 3) {
      for (const player of players) {
        player.reserve.push(...player.hand);
        player.hand = [];
      }
      if (roundInPhase < PHASE_ROUNDS[phase]) {
        for (const player of players) {
          draw(player, 4);
        }
        roundInPhase += 1;
      } else {
        phase += 1;
        roundInPhase = 1;
        beginPhase();
      }
      return false;
    }
    if (roundInPhase === 1) {
      for (const player of players) {
        draw(player, 2);
      }
      roundInPhase = 2;
      return false;
    }
    for (const player of players) {
      player.reserve.push(...player.hand);
      player.hand = [];
    }
    return true;
  };

  beginPhase();

  while (true) {
    const order = players
      .map((player) => player.id)
      .sort((left, right) => {
        const leftDistance = (left - master + playerCount) % playerCount;
        const rightDistance = (right - master + playerCount) % playerCount;
        return leftDistance - rightDistance;
      });
    const currentPlays = [];

    for (let cardNumber = 0; cardNumber < 2; cardNumber += 1) {
      for (const playerId of order) {
        const player = players[playerId];
        const context = {
          playerId,
          playerCount,
          hand: player.hand,
          phase,
          roundInPhase,
          roundsInPhase: PHASE_ROUNDS[phase],
          cardNumber,
          master,
          currentPlays,
          rng,
        };
        const chosen = player.strategy(context);
        const cardId = typeof chosen === 'string' ? chosen : chosen?.id;
        const handIndex = player.hand.findIndex((card) => card.id === cardId);
        if (handIndex === -1) {
          throw new Error(`Strategie ${playerId} wählt die ungültige Karte ${String(cardId)}.`);
        }
        const [card] = player.hand.splice(handIndex, 1);
        currentPlays.push({ playerId, card, sequence: ++sequence, cardNumber });
      }
    }

    const { awards, purpleWinner } = evaluateRound(currentPlays, phase);
    for (const award of awards) {
      const player = players[award.playerId];
      player.score += award.points;
      player.phaseScores[phase - 1] += award.points;
    }
    if (purpleWinner !== null) {
      master = purpleWinner;
    }

    if (includeLog) {
      log.push({
        phase,
        roundInPhase,
        plays: currentPlays.map((play) => ({
          playerId: play.playerId,
          card: { ...play.card },
          sequence: play.sequence,
          cardNumber: play.cardNumber,
        })),
        awards: awards.map((award) => ({ ...award, card: { ...award.card } })),
        master,
        scores: players.map((player) => player.score),
      });
    }

    const done = finishRound();
    if (done) {
      break;
    }
  }

  const scores = players.map((player) => player.score);
  const winner = determineWinner(scores, master);
  return {
    scores,
    phaseScores: players.map((player) => [...player.phaseScores]),
    winner,
    master,
    log,
  };
}

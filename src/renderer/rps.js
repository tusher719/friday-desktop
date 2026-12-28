// Rock, paper, scissors: first to three.
const HANDS = ['rock', 'paper', 'scissors'];
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const WINS = 3;

function createRps(random = Math.random) {
  let you = 0;
  let her = 0;
  return {
    // Returns her hand, the round's result for you, the score, and the winner once there is one.
    play(yours) {
      if (you >= WINS || her >= WINS) { you = 0; her = 0; }
      const hers = HANDS[Math.floor(random() * 3)];
      const result = hers === yours ? 'draw' : BEATS[yours] === hers ? 'win' : 'lose';
      if (result === 'win') you += 1;
      if (result === 'lose') her += 1;
      return { hers, result, you, her, winner: you >= WINS ? 'you' : her >= WINS ? 'her' : null };
    },
  };
}
if (typeof module !== 'undefined') module.exports = { createRps };

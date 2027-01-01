// Being lifted, being cross and what she does by herself: her words and her choices.
// Plain rules without the page, so they can be tested; renderer.js carries them out.

// Hands out lines so that none comes back before all the others were used.
function createBag(random = Math.random) {
  const left = new Map(), last = new Map();
  return (list) => {
    let rest = left.get(list);
    if (!rest?.length) {
      rest = [...list];
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
      if (rest.length > 1 && rest.at(-1) === last.get(list)) rest.unshift(rest.pop());
      left.set(list, rest);
    }
    const line = rest.pop();
    last.set(list, line);
    return line;
  };
}

// How scared she is of the height, 0 to 3. `high`: 0 on the floor, 1 at the top of the screen.
const FEAR_AT = [0.2, 0.42, 0.64];
function fearOf(high, before = 0) {
  const up = FEAR_AT.filter((h) => high > h).length;
  return up < before && high > FEAR_AT[before - 1] - 0.04 ? before : up; // no flicker at the line
}

// Picked up: the 1st time, the 2nd and 3rd, the 4th to 6th, and after that.
const LIFTED = [
  ['Hey! Where are you taking me?', 'Whoa, I am flying!', 'What is this?! My feet are off the ground!', 'Hihi, are you carrying me?'],
  ['Again?!', 'Up again? Then I want a ticket!', 'Okay, where to this time?', 'Am I an elevator?', 'Careful, you will wrinkle my dress!', 'You will never let me go, will you?'],
  ['How many times is that now?', 'I have things to do too, you know!', 'Let me walk, please...', 'I am not a doll!', 'Phew, that wind again!', 'My legs are not getting much exercise', 'Mochi is watching, how embarrassing!'],
  ['I am counting! That is a lot of times', 'I am basically a bird now', 'I should get a pilot licence', 'Does your arm not hurt?', 'Fine, lift me, what can I do...', 'I hardly ever see the ground!', 'Just buy me a swing instead!', 'Am I your gym workout?'],
];
const liftedLines = (n) => LIFTED[n <= 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3];
// While she is held up, by how scared she is.
const HEIGHT = [
  ['The view is nice from here', 'Swing, swing...', 'Will you put me down now?'],
  ['Is this not a bit high?', 'This high and no higher, okay?', 'I will not look down, I will not...', 'Hold me tight, okay?', 'My legs are shaking a little...'],
  ['So high! Please put me down!', 'Do not let go!', 'My heart is racing!', 'Oh my, everything looks tiny!', 'I am afraid of heights!', 'Slowly, put me down... please!'],
  ['AAAAA! Help!!', 'I will fall! I will fall!!', 'I am not opening my eyes! Down!!', 'Oh no! How high is this?!', 'Mochi! Save me!!', 'I cannot take it... PUT ME DOWN!', 'Did I just touch a cloud?!', 'I will be good, just put me down!'],
];
const FALLING = ['AAAAAA!!', 'Falliiing!', 'Noooo!!', 'Catch me!!'];
const HARD = ['Ouch! My poor back...', 'My head is spinning... I see stars!', 'Thud! That really hurt', 'Who drops someone from that high?!', 'Am I still in one piece?', 'Ground, I missed you...'];
const RELIEF = ['Phew... solid ground! Safe', 'Please, never that high again', 'My heart is still racing', 'Ground, I love you!', 'Thank you... for putting me down gently'];
const CROSS_LIFT = ['Let me go! I am angry!', 'Lifting me will not help! Say sorry!', 'Put me down! I am not talking to you', 'Sorry first, then lifting!'];

const MAD = ['That is it! I am angry! I do nothing until you say sorry', 'Enough! I am not doing anything. Say sorry!', 'Why do you keep throwing me?! Go away! Say sorry first'];
const SAY_SORRY = ['Say sorry first', 'I am still angry...', 'Is one little "sorry" too much?', 'No walking, no games, no dancing. Say sorry!', 'Click me and type "sorry"', 'I am waiting...', 'Whose fault was it? Yours!', 'A sorry might change my mind...'];
const COOLED = ['Okay... I am a bit less angry. No more throwing', 'Hmm, I forgive you. Just this once!', 'Okay, forgotten. But if you do it again...!'];
const NOT_ENOUGH = ['Petting will not do, say sorry', 'Hmm... that feels nice, but I still want a sorry', 'Hands off! ...okay, stay. But say sorry'];

const OWN_WORDS = {
  ponder: ['Hmm... what should I do today?', 'Are clouds soft?', 'What does Mochi think about all day?', 'Am I getting taller?', 'Which came first, the chicken or the egg...', 'What is behind the screen?', 'What did I forget yesterday...', 'Where does the mouse go when I close my eyes?'],
  idea: ['Idea!', 'I get it!', 'Never mind, later', 'Aha! Now I remember!'],
  hum: ['La la la~', 'Walking and singing~', 'I feel good today!', 'One step, two steps...'],
  cross: ['Hmph! Nobody plays with me!', 'Who made all this dust?!', 'Mochi never listens to me!', 'I am hungry, that is why I am grumpy!', 'The icons are in my way!'],
  calm: ['...okay, I am not angry any more', 'Hihi, just kidding!', 'Fine, no more grumpiness'],
  run: ['I will go for a run!', 'Want to race?', 'Catch me if you can!'],
  climb: ['Let me see from up there!', 'That window is mine!'],
  ball: ['Mochi, want to play ball?', 'Play time!'],
  dance: ['Time for a little dance!', 'My song is stuck in my head!', 'Look, a new step!'],
  listen: ['Listening to music...', 'I love this song', 'Shhh, the good part is coming'],
  read: ['Reading a story', 'Just one more page...'],
  game: ['A little game', 'I will beat this level!'],
  social: ['Just watching some videos', 'Only 5 minutes...'],
  design: ['I am drawing you, hold still!', 'A little sketching'],
  fun: ['Why do cats sit on keyboards? To guard the mouse!', 'Why was the computer cold? It left its Windows open!', 'Boo! Scared you?', 'Hihi, nothing!', 'Will you smile for me?', 'Looking around~'],
  sit: ['I will sit for a bit', 'My feet hurt, time to rest'],
  nap: ['Yawn... a little nap', 'Five minutes of sleep...'],
};

// What she may do by herself. moves: she changes place. floor: only on the floor.
// loud: not while the user works, plays or watches. seconds: how long it lasts.
const THINGS = {
  ponder: { weight: 16, moves: true, seconds: [9, 13] },
  hum: { weight: 10, moves: true, loud: true, seconds: [8, 12] },
  cross: { weight: 6, moves: true, loud: true, seconds: [9, 12] },
  walk: { weight: 10, moves: true, seconds: [8, 12] },
  run: { weight: 5, moves: true, floor: true, loud: true, seconds: [6, 9] },
  climb: { weight: 6, moves: true, floor: true, loud: true, seconds: [15, 40] },
  down: { weight: 8, moves: true, edge: true, seconds: [4, 8] },
  ball: { weight: 9, moves: true, floor: true, loud: true, seconds: [8, 14] },
  dance: { weight: 11, loud: true, busy: true, seconds: [18, 32] },
  listen: { weight: 11, busy: true, seconds: [25, 45] },
  read: { weight: 6, busy: true, seconds: [25, 45] },
  game: { weight: 5, busy: true, seconds: [22, 38] },
  social: { weight: 4, busy: true, seconds: [18, 30] },
  design: { weight: 4, busy: true, seconds: [22, 35] },
  fun: { weight: 9, loud: true, seconds: [6, 9] },
  sit: { weight: 6, seconds: [18, 35] },
  nap: { weight: 3, nap: true, seconds: [180, 320] },
};
function createDay(random = Math.random) {
  let recent = [];
  return {
    // Returns { what, ms }. None of the last four things comes again.
    next({ floor = true, still = false, quiet = false, sleepy = false, night = false } = {}) {
      const open = Object.entries(THINGS).filter(([name, t]) => !recent.includes(name) && !(still && t.moves) && !(quiet && t.loud)
        && !(floor ? t.edge : t.floor) && !(t.nap && !sleepy));
      const weigh = ([, t]) => t.weight * (t.nap && night ? 5 : 1);
      let roll = random() * open.reduce((sum, o) => sum + weigh(o), 0);
      const [what, t] = open.find((o) => (roll -= weigh(o)) < 0) || open.at(-1);
      recent = [...recent, what].slice(-4);
      return { what, ms: (t.seconds[0] + random() * (t.seconds[1] - t.seconds[0])) * 1000 };
    },
  };
}

if (typeof module !== 'undefined') module.exports = { createBag, fearOf, liftedLines, createDay, THINGS, OWN_WORDS, LIFTED, HEIGHT };

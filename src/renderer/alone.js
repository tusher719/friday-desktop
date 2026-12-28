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
  ['Are! Kothay niye jaccho?', 'Oi oi, ami urchi!', 'Eta ki holo?! Pa matite nai!', 'Hihi, kole nile naki?'],
  ['Abar?!', 'Abar uthale? Ekta ticket dao tahole!', 'Accha, ebar kothay jacchi?', 'Ami ki lift naki?', 'Aste dhoro, jama kuchke jabe!', 'Tumi amake chharbe na, na?'],
  ['Ei niye koybar holo bolo to?', 'Amar o to kaj ache!', 'Hatte dao na amake...', 'Ami putul na kintu!', 'Uff, abar shei hawa!', 'Pa duita to beshi kaj korte parche na', 'Mochi dekhche, lojja lage!'],
  ['Gune rakhchi kintu! Onek bar holo', 'Ami ekhon pakhi hoye gechi', 'Pilot er license niye nei tahole', 'Haat betha kore na tomar?', 'Accha tolo, ar ki korbo...', 'Matir shathe amar dekha-i hoy na!', 'Er cheye ekta jhulna kine dao!', 'Tumi ki gym korcho amake diye?'],
];
const liftedLines = (n) => LIFTED[n <= 1 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3];
// While she is held up, by how scared she is.
const HEIGHT = [
  ['Ekhan theke bhaloi lage', 'Dol dol duluni...', 'Ekhon namabe?'],
  ['Ektu beshi upor hoye gelo na?', 'Ei porjonto-i thak, thik ache?', 'Niche takabo na, takabo na...', 'Shokto kore dhoro kintu!', 'Pa kapche ektu...'],
  ['Onek upor! Namao na please!', 'Haat chhere dio na!', 'Amar buk dhukdhuk korche!', 'Oma, niche shob choto dekhay!', 'Ami uchu jayga bhoy pai!', 'Aste aste namao... please!'],
  ['AAAAA! Bachao!!', 'Pore jabo! Pore jabo!!', 'Chokh khulbo na! Namao!!', 'Ma go! Eto upor?!', 'Mochi! Amake bachao!!', 'Ar parchi na... NAMAO!', 'Megh chhuye fellam naki?!', 'Ami bhalo meye hoye thakbo, namao!'],
];
const FALLING = ['AAAAAA!!', 'Porchiiii!', 'Naaaa!!', 'Dhoro amake!!'];
const HARD = ['Uff! Komor ta gelo...', 'Matha ghurche... shob tara dekhchi!', 'Dhopash! Lagse khub', 'Eto upor theke keu fele?!', 'Ami bhangi nai to?', 'Mati, tomake miss korechi...'];
const RELIEF = ['Uff... matite pa! Bachlam', 'Ar oto upore nio na kintu', 'Buk ta ekhono dhukdhuk korche', 'Mati, ami tomake bhalobashi!', 'Thank you... aste namanor jonno'];
const CROSS_LIFT = ['Chharo amake! Raag kore achi!', 'Tulle ki raag kombe? Sorry bolo!', 'Namao! Kotha nai tomar shathe', 'Age sorry, tarpor kole!'];

const MAD = ['Bas! Ami raag korechi! Sorry na bola porjonto kichu korbo na', 'Onek hoyeche! Ami ar kichu korbo na. Sorry bolo!', 'Barbar chhuro keno?! Jao, kotha nai! Age sorry'];
const SAY_SORRY = ['Sorry bolo age', 'Ami ekhono raag kore achi...', 'Ekta choto "sorry" o bola jay na?', 'Hatbo na, khelbo na, nachbo na. Sorry bolo!', 'Amake click kore "sorry" likho', 'Ami opekkha korchi...', 'Bhul ta ke korlo? Tumi!', 'Sorry shunle hoyto maaf korbo...'];
const COOLED = ['Accha... raag ektu komeche. Ar chhuro na kintu', 'Hmm, nije nijei maaf kore dilam. Ebar er moto!', 'Thik ache, bhule gelam. Kintu abar korle...!'];
const NOT_ENOUGH = ['Ador diye hobe na, sorry bolo', 'Hmm... bhalo lagche, tobu sorry chai', 'Haat shorao! ...accha thak. Kintu sorry bolo'];

const OWN_WORDS = {
  ponder: ['Hmm... aj ki korbo?', 'Megh gulo ki norom hoy?', 'Mochi ki bhabe shara din?', 'Ami ki dekhte lomba hocchi?', 'Dim age na murgi age...', 'Screen er oi pashe ki ache?', 'Kal ki jeno bhulechilam...', 'Chokh bondho korle mouse kothay jay?'],
  idea: ['Idea!', 'Bujhechi!', 'Thak, pore bhabbo', 'Aha! Mone porche!'],
  hum: ['La la la~', 'Hatte hatte gaan gai~', 'Aj mon ta bhalo!', 'Ek pa, dui pa...'],
  cross: ['Hmph! Keu amar shathe khele na!', 'Eto dhulo ke korlo?!', 'Mochi amar kotha shone na!', 'Khide peyeche, tai raag lagche!', 'Icon gulo amar rasta atkay!'],
  calm: ['...accha, raag shesh', 'Hihi, moja korlam!', 'Thak, ar raag nai'],
  run: ['Doure ashi!', 'Race lagabe?', 'Dhoro to dekhi!'],
  climb: ['Upore uthe dekhi!', 'Oi window ta amar!'],
  ball: ['Mochi, ball khelbi?', 'Khelar shomoy!'],
  dance: ['Ektu nachi!', 'Amar gaan bajche mathay!', 'Dekho notun step!'],
  listen: ['Gaan shuni...', 'Ei gaan ta amar priyo', 'Shhh, bhalo part ta ashche'],
  read: ['Golper boi pori', 'Ar ek pata...'],
  game: ['Ektu game kheli', 'Level ta par korbo-i!'],
  social: ['Reel dekhi ektu', 'Shudhu 5 minute...'],
  design: ['Tomar chobi akchi, norona!', 'Ektu aka-aki kori'],
  fun: ['Biral keyboard e boshe keno? Mouse pahara dey!', 'Computer er thanda lage keno? Windows khola!', 'Boo! Bhoy pele?', 'Hihi, kichu na!', 'Tumi ki ektu hashbe?', 'Ghure ghure dekhi~'],
  sit: ['Ektu boshi', 'Pa betha, ektu aram kori'],
  nap: ['Haaai... ektu ghumai', 'Paanch minute er ghum...'],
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

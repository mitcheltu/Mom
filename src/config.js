// ============================================================
//  EVERYTHING PERSONAL + EVERY TUNABLE LIVES HERE.
//  Lines marked TODO are placeholders for Mitchel to fill in.
// ============================================================

export const config = {
  // What the site calls her
  momName: 'Mom',
  doctorTitle: 'Dr. Mom', // TODO: e.g. "Dr. <last name>" or keep "Dr. Mom"

  sons: {
    mitchel: {
      name: 'Mitchel',
      favoriteFoods: [
        { emoji: '🧀', label: 'Mac n’ Cheese' },
        { emoji: '🍛', label: 'Curry' },
        { emoji: '🍣', label: 'Sushi' },
      ],
      hair: '#2b1a12',
      shirt: '#5b8def',
    },
    carter: {
      name: 'Carter',
      favoriteFoods: [
        { emoji: '💩', label: 'Poop' },
        { emoji: '🗑️', label: 'Garbage' },
        { emoji: '💩', label: 'More Poop' },
      ],
      hair: '#3a2416',
      shirt: '#f08a5d',
    },
  },

  candles: 5,

  // TODO: write the real letter
  letter: {
    greeting: 'Hey Mom',
    paragraphs: [
      'Happy 59th birthday! Thanks for being the best mom I ever had. One foot in the grave! Have fun in Hawaii!',
    ],
    signoff: 'Love,',
    names: 'Mitchel',
  },

  // Photos live in /public/photos. Add a caption to any of them if you like.
  photos: Array.from({ length: 16 }, (_, i) => ({
    src: `photos/${String(i + 1).padStart(2, '0')}.jpg`,
    caption: '',
  })),

  // ---------------- tuning ----------------
  tuning: {
    hintDelay: 1.2, // seconds idle before the ghost hand shows what to do

    clinic: {
      wrongDxBeforeGlow: 2, // wrong diagnoses before the right card glows
    },

    // Cake-making length knobs. Bigger = more annoying.
    kitchen: {
      dialTaps: 3,
      creamTurns: 2,
      yolkTurns: 2,
      whipTurns: 8, // the really annoying one
      foldTurns: 1.5,
      bakeSeconds: 9,
      sliceSwipes: 3,
      frostTurns: 2,
      pipeStrands: 45,
    },
  },
};

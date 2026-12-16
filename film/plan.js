// The script of the film. 120 beats a minute: a beat is 0.5 s, a bar is 2 s. The film is 58.5 s long: the last note is at 56 s, then the poster rings out.
export const DUR = 58.5, FPS = 60, W = 1080, H = 1350
// words on enamel plates: [from, to, lines]
export const PLATES = [
  [8.35, 10.95, ['An interactive 3D chess lesson']],
  [13.1, 15.75, ['Your c5 pawn attacks d4']],
  [16.3, 18.95, ['Swap your c-pawn', 'for White’s d-pawn']],
  [20.1, 22.9, ['Later, your bishop and knight', 'step out and a rook steps in']],
  [23.5, 26.85, ['White is faster.', 'Hit e4 with your knight']],
  [28.3, 30.35, ['Push a6, then b5']],
  [30.9, 32.6, ['Aim your bishop at the center']],
]
// parts of the film where the lesson's real screen is shown
export const TAKES = { home: [8, 12.2], use: [33, 43.1], quiz: [43, 49.2] }
export const CUTS = [11.9, 23]

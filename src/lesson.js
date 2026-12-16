import { Chess } from 'chess.js'

export const duration = 56
export const chapters = [
  { start: 0, label: 'First Move', title: 'Sicilian<br>Defense',
    text: 'White plays <b>e4</b>. Want to counterattack? Move your pawn from <strong>c7</strong> to <strong>c5</strong>.' },
  { start: 8, label: 'Center', title: 'Fight for<br>the Center',
    text: 'Your <strong>c5</strong> pawn attacks <strong>d4</strong> diagonally. If White pushes a pawn there, you can take it.' },
  { start: 16, label: 'Trade', title: 'Open<br>Sicilian',
    text: 'White plays <b>d4</b>. Take with your <strong>c5</strong> pawn. White’s knight takes back.',
    after: 'Your c-pawn is gone. Later, your bishop and knight move out. Then a rook goes to <strong>c8</strong> and attacks <b>c2</b>.' },
  { start: 27, label: 'Risk', title: 'Don’t Lose<br>Time',
    text: 'White has a head start and can attack quickly. Bring your knight to <strong>f6</strong> to attack <b>e4</b>.' },
  { start: 35, label: 'Variations', title: 'Two Plans' },
  { start: 49, label: 'Quiz', title: 'Your Move',
    text: 'White plays <b>e4</b>. Which reply starts the Sicilian? Pick a move or tap a square.' }
]
export const plans = [
  '<strong>Najdorf.</strong> Play <strong>a6</strong> to control b5 and prepare to push your b-pawn to b5.',
  '<strong>Dragon.</strong> Play <strong>g6</strong> to make room for your bishop on g7. From there it aims at the center.'
]
export const answers = {
  e5: 'That mirrors White’s move. Which pawn can attack d4 from the side?',
  c6: 'That’s the Caro-Kann Defense. Try moving the same pawn two squares instead.',
  c5: 'Your pawn on c5 controls d4. That’s the key idea of the Sicilian Defense.'
}
// What Black can do later with the c-file. White passes ('--').
const later = ['Be6', '--', 'Nd7', '--', 'Rc8']
const line = ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3']
const chess = new Chess()
export const setup = chess.board().flat().filter(Boolean)
function position(moves) {
  chess.reset()
  const squares = setup.map(piece => piece.square)
  for (const san of moves) {
    const { from, to } = chess.move(san)
    if (san === '--') continue
    const victim = squares.indexOf(to)
    if (victim !== -1) squares[victim] = null
    squares[squares.indexOf(from)] = to
  }
  return squares
}
export const positions = line.map((move, index) => position(line.slice(0, index)))
positions.push(position(line), position([...line, 'a6']), position([...line, 'g6']))
for (const count of [1, 3, 5]) positions.push(position([...line.slice(0, 7), ...later.slice(0, count)]))

export function frame(time, plan, answer) {
  if (time === 0) return [2, 'opening']
  if (time < 0.7) return [0, '']
  if (time < 3.4) return [1, 'e4']
  if (time < 8) return [2, 'opening']
  if (time < 16) return [2, 'center']
  if (time < 17.2) return [3, 'f3']
  if (time < 18.4) return [4, 'd6']
  if (time < 20) return [5, 'capture']
  if (time < 21.4) return [6, 'd4']
  if (time < 22.6) return [7, 'd4']
  if (time < 23.5) return [12, 'e6']
  if (time < 24.4) return [13, 'd7']
  if (time < 27) return [14, 'file']
  if (time < 29.8) return [7, 'd4']
  if (time < 35) return [8, 'attack']
  if (time < 49) {
    if (plan !== null) return plan === 0 ? [10, 'najdorf'] : [11, 'dragon']
    if (time < 36 || (time >= 42 && time < 42.7)) return [9, 'c3']
    return time < 42 ? [10, 'najdorf'] : [11, 'dragon']
  }
  return time >= 54 || answer === 'c5' ? [2, 'opening'] : [1, 'quiz']
}

export const names = { p: 'Pawn', n: 'Knight', r: 'Rook', b: 'Bishop', k: 'King', q: 'Queen' }
const tips = {
  p: 'Moves forward and captures diagonally. On its first move, it can advance two squares.',
  r: 'Moves along rows and columns. After the trade on d4, Black can use the c-file for a rook.',
  n: 'Moves in an L shape: two squares in one direction, then one to the side. It can jump over pieces.',
  b: 'Moves diagonally. In the Dragon, Black develops a bishop to g7.',
  k: 'Moves one square in any direction. Castling can help keep the king safe.',
  q: 'Moves along rows, columns, and diagonals. Early on, bring out knights and bishops first.'
}
export function info(square, index) {
  const piece = setup[positions[index].indexOf(square)]
  if (!piece) return [square, ['d4','d5','e4','e5'].includes(square) ? 'One of the four central squares.' : 'Empty square. Select a piece to see how it moves.']
  const key = piece.square + square
  const special = {
    c7c5: 'Controls b4 and d4. If White plays d4, this pawn can capture there.',
    e2e4: 'Takes space in the center and opens paths for White’s bishop and queen.',
    g8f6: 'Attacks e4. White can defend the pawn by moving the b1 knight to c3.',
    g1d4: 'Recaptured on d4 and now occupies the center.',
    a8c8: 'The c-file has no black pawn, so this rook attacks c2.',
    g7g6: plans[1], a7a6: plans[0]
  }
  return [names[piece.type] + ' ' + square, special[key] || tips[piece.type]]
}

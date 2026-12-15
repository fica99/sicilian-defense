import { Chess } from 'chess.js'

export const duration = 56
export const chapters = [
  { start: 0, label: 'Первый ход', title: 'Сицилианская<br>защита',
    text: 'Белые играют <b>e4</b>. Хотите контратаковать? Двиньте пешку с <strong>c7</strong> на <strong>c5</strong>.' },
  { start: 8, label: 'Идея', title: 'Борьба<br>за центр',
    text: 'Пешка <strong>c5</strong> бьёт по диагонали на <strong>d4</strong>. Если белые займут это поле пешкой, вы сможете её взять.' },
  { start: 16, label: 'Размен', title: 'Открытая<br>сицилианка',
    text: 'После хода белой пешки на <b>d4</b> возьмите её пешкой с <strong>c5</strong>. Белый конь берёт в ответ.',
    after: 'Плюс размена: на линии <strong>c</strong> нет вашей пешки. Сюда можно поставить ладью и атаковать <b>c2</b>.' },
  { start: 27, label: 'Риск', title: 'Не теряйте<br>время',
    text: 'Белые опережают вас в развитии и могут быстро атаковать. Выведите коня на <strong>f6</strong> и нападите на <b>e4</b>.' },
  { start: 35, label: 'Варианты', title: 'Два плана' },
  { start: 49, label: 'Проверка', title: 'Ваш ход',
    text: 'Белые начали с <b>e4</b>. Какой ответ ведёт к сицилианской защите? Выберите ход или поле на доске.' }
]
export const plans = [
  '<strong>Найдорф.</strong> Пешка идёт на <strong>a6</strong>, берёт под контроль b5 и готовит ход b7–b5.',
  '<strong>Дракон.</strong> Ход <strong>g6</strong> освобождает поле g7. Оттуда слон будет давить на центр по длинной диагонали.'
]
export const answers = {
  e5: 'Ход e5 повторяет ход белых. Поищите пешку, которая атакует d4 сбоку.',
  c6: 'Это защита Каро-Канн. Продвиньте ту же пешку на два поля.',
  c5: 'Верно! Пешка c5 борется за d4. Это и есть сицилианская защита.'
}
const line = ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3']
const chess = new Chess()
export const setup = chess.board().flat().filter(Boolean)
function position(moves) {
  chess.reset()
  const squares = setup.map(piece => piece.square)
  for (const san of moves) {
    const { from, to } = chess.move(san)
    const victim = squares.indexOf(to)
    if (victim !== -1) squares[victim] = null
    squares[squares.indexOf(from)] = to
  }
  return squares
}
export const positions = line.map((move, index) => position(line.slice(0, index)))
positions.push(position(line), position([...line, 'a6']), position([...line, 'g6']))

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
  if (time < 27) return [7, 'file']
  if (time < 29.8) return [7, 'd4']
  if (time < 35) return [8, 'attack']
  if (time < 49) {
    if (plan !== null) return plan === 0 ? [10, 'najdorf'] : [11, 'dragon']
    if (time < 36 || (time >= 42 && time < 42.7)) return [9, 'c3']
    return time < 42 ? [10, 'najdorf'] : [11, 'dragon']
  }
  return time >= 54 || answer === 'c5' ? [2, 'opening'] : [1, 'quiz']
}

export const names = { p: 'Пешка', n: 'Конь', r: 'Ладья', b: 'Слон', k: 'Король', q: 'Ферзь' }
const tips = {
  p: 'Ходит вперёд, берёт по диагонали. С первого хода может пройти два поля.',
  r: 'Ходит по прямой. После размена на d4 чёрной ладье пригодится линия c.',
  n: 'Ходит буквой «Г» и прыгает через фигуры.',
  b: 'Ходит по диагонали. В «Драконе» чёрный слон выходит на g7.',
  k: 'Ходит на одно поле. Чтобы спрятать короля, подготовьте рокировку.',
  q: 'Ходит по прямой и по диагонали. В начале партии лучше вывести коней и слонов.'
}
export function info(square, index) {
  const piece = setup[positions[index].indexOf(square)]
  if (!piece) return [square, ['d4','d5','e4','e5'].includes(square) ? 'Одно из четырёх центральных полей.' : 'Свободное поле. Выберите фигуру, чтобы узнать, как она ходит.']
  const key = piece.square + square
  const special = {
    c7c5: 'Контролирует b4 и d4. Может разменяться на белую пешку, если та пойдёт на d4.',
    e2e4: 'Занимает центр и открывает дорогу белому слону и ферзю.',
    g8f6: 'Нападает на e4. Белые могут защитить пешку конём с b1.',
    g1d4: 'Вернул пешку после размена и занял центр.',
    g7g6: plans[1], a7a6: plans[0]
  }
  return [names[piece.type] + ' ' + square, special[key] || tips[piece.type]]
}

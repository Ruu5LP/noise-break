import { types } from '../cards/catalog'
import { zones } from '../enemies/zones'

export type Phase = 'battle' | 'reward' | 'route' | 'forge' | 'end'
export interface Run {
  phase: Phase
  deck: number[]
  choices: number[]
  hand: number[]
  draw: number[]
  discard: number[]
  hard: boolean
  elite: boolean
  drain: boolean
  hp: number
  level: number
  foe: number
  foeMax: number
  turn: number
  shield: number
  energy: number
  attack: number
  charge: number
  boost: number
  amp: number
  used: number
  armor: number
  rounds: number
  wonElite: number
  played: number
}
function shuffle(a: number[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function begin(hard = false): Run {
  const r: Run = {
    phase: 'battle',
    hard,
    deck: [0, 0, 0, 1, 1, 1, 2, 2, 3, 4],
    hp: 48,
    level: 0,
    charge: 0,
    boost: 0,
    wonElite: 0,
    rounds: 0,
    played: 0,
    choices: [],
    elite: false,
    drain: false,
    hand: [],
    draw: [],
    discard: [],
    foe: 0,
    foeMax: 0,
    turn: 0,
    shield: 0,
    energy: 0,
    attack: 0,
    amp: 0,
    used: 0,
    armor: 0,
  }
  start(r)
  return r
}
function start(r: Run) {
  r.phase = 'battle'
  r.foe = r.foeMax =
    zones[r.level][2] + (r.elite ? 14 : 0) + (r.hard ? r.level * 9 + 10 : 0)
  r.turn = r.amp = 0
  r.draw = shuffle([...r.deck])
  r.discard = []
  next(r)
}
function pull(r: Run) {
  if (!r.draw.length) {
    r.draw = shuffle(r.discard)
    r.discard = []
  }
  const id = r.draw.pop()
  if (id !== undefined) r.hand.push(id)
}
function next(r: Run) {
  r.turn++
  r.rounds++
  r.energy = 3
  r.shield = r.used = 0
  const pattern = zones[r.level][3]
  r.attack =
    pattern[(r.turn - 1) % pattern.length] +
    (r.elite ? 2 : 0) +
    (r.hard ? 4 : 0)
  if (r.level === 1) r.attack += r.turn - 1
  if (r.level === 4 && r.foe * 2 <= r.foeMax) r.attack += 4
  r.drain = r.level === 2 && r.turn % 3 === 2
  r.armor = r.level === 3 ? 5 : 0
  r.hand = []
  for (let i = 0; i < 5; i++) pull(r)
}
export function stats(r: Run, id: number, preview = false) {
  const n = id % 100
  let [name, icon, c, a, d, extra = ''] = types[n]
  if (id >= 100) {
    name += '+'
    if (a) a += d ? 3 : 5
    if (d) d += types[n][3] ? 3 : 5
  }
  if (a) a += r.boost + (preview ? 0 : r.amp)
  if (!preview) {
    if (n === 9) a += r.shield
    if (n === 11) a += r.used * 4
    if (n === 14) a += r.charge * 2
  }
  return { n, name, icon, c, a, d, extra }
}
function checkVictory(r: Run) {
  if (r.foe) return
  if (r.level === 4) {
    r.phase = 'end'
    return
  }
  if (r.elite) {
    r.boost += 2
    r.wonElite++
  }
  r.choices = shuffle(
    Array.from({ length: types.length - 4 }, (_, i) => i + 4),
  ).slice(0, 3)
  r.amp = 0
  r.phase = 'reward'
}
export function play(r: Run, i: number) {
  if (r.phase !== 'battle' || r.hand[i] === undefined) return
  const id = r.hand[i],
    card = stats(r, id),
    { n, c, a, d } = card
  if (c > r.energy) return
  r.used++
  r.played++
  r.charge = Math.min(5, r.charge + (n === 10 ? 3 : 1))
  r.energy -= c
  r.shield += d
  const dealt = Math.max(0, a - r.armor)
  r.armor = Math.max(0, r.armor - a)
  r.foe = Math.max(0, r.foe - dealt)
  r.hand.splice(i, 1)
  if (n === 8 || n === 13) pull(r)
  if (n === 12) r.hp = Math.min(48, r.hp + 4)
  else if (n === 15) r.amp += 3
  else r.discard.push(id)
  checkVictory(r)
  return { ...card, dealt }
}
export function special(r: Run) {
  if (r.phase !== 'battle' || r.charge < 5) return false
  r.charge = 0
  r.foe = Math.max(0, r.foe - 24)
  checkVictory(r)
  return true
}
export function endTurn(r: Run) {
  if (r.phase !== 'battle') return
  const damage = Math.max(0, r.attack - r.shield)
  if (r.drain) r.charge = Math.max(0, r.charge - 2)
  r.hp = Math.max(0, r.hp - damage)
  if (!r.hp) r.phase = 'end'
  else {
    r.discard.push(...r.hand)
    next(r)
  }
  return damage
}
export function reward(r: Run, id: number) {
  if (r.phase !== 'reward') return
  if (r.choices.includes(id)) r.deck.push(id)
  else if (id === -1) r.hp = Math.min(48, r.hp + 4)
  else return
  r.phase = 'route'
}
export function advance(r: Run, path: number, i: number) {
  if (path === 2) {
    if (r.phase !== 'forge' || r.deck[i] === undefined || r.deck[i] >= 100)
      return
    r.deck[i] += 100
  } else {
    if (
      r.phase !== 'route' ||
      (path !== 0 && path !== 1) ||
      (path === 1 && r.level >= 3)
    )
      return
    if (path === 0) r.hp = Math.min(48, r.hp + 16)
  }
  r.elite = path === 1
  r.level++
  start(r)
}

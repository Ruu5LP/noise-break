import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  begin,
  advance,
  endTurn,
  play,
  reward,
  special,
  stats,
  type Run,
} from '../src/systems/run'
import { types } from '../src/cards/catalog'

test('初期デッキと攻撃予告、ガード、ターン更新', () => {
  const r = begin()
  assert.equal(r.deck.length, 10)
  assert.equal(r.attack, 6)
  r.hand = [1, 3]
  play(r, 0)
  play(r, 0)
  assert.equal(r.foe, 31)
  assert.equal(r.energy, 0)
  assert.equal(endTurn(r), 0)
  assert.deepEqual([r.turn, r.attack, r.shield, r.hand.length], [2, 9, 0, 5])
})
test('全カードの強化・消費コストと消耗', () => {
  types.forEach(([, , cost], id) => {
    const r = begin()
    r.hand = [id + 100]
    const card = play(r, 0)!
    assert.equal(r.energy, 3 - cost)
    assert.ok(card.name.endsWith('+'))
    assert.equal(r.discard.length, [12, 15].includes(id) ? 0 : 1)
  })
})
test('連鎖と逆流は使用順に依存する', () => {
  const r = begin()
  r.hand = [4, 8, 11, 5, 9]
  play(r, 0)
  play(r, 0)
  assert.equal(stats(r, 11).a, 13)
  play(r, 0)
  play(r, 0)
  assert.equal(stats(r, 9).a, 21)
})
test('必殺は装甲を無視して一度だけ発動', () => {
  const r = begin()
  r.charge = 5
  r.armor = 5
  assert.equal(special(r), true)
  assert.equal(special(r), false)
  assert.deepEqual([r.foe, r.armor, r.energy], [24, 5, 3])
})
test('敗北後の操作とコスト不足を拒否', () => {
  const r = begin(true)
  r.hp = 1
  r.energy = 1
  r.hand = [3]
  assert.equal(play(r, 0), undefined)
  assert.equal(endTurn(r), 10)
  assert.equal(r.phase, 'end')
  assert.equal(endTurn(r), undefined)
})
test('報酬とルートを復元し、全5戦を経て勝利', () => {
  let r: Run = begin()
  for (let i = 0; i < 5; i++) {
    assert.equal(r.level, i)
    if (i === 2) {
      r.charge = 5
      endTurn(r)
      assert.equal(r.drain, true)
      endTurn(r)
      assert.equal(r.charge, 3)
    }
    if (i === 3) assert.equal(r.armor, 5)
    r.foe = 1
    r.charge = 5
    special(r)
    if (i === 4) break
    assert.equal(r.phase, 'reward')
    r = JSON.parse(JSON.stringify(r))
    reward(r, r.choices[0])
    assert.equal(r.phase, 'route')
    if (i === 1) {
      assert.equal(r.boost, 2)
      r.phase = 'forge'
    }
    advance(r, i === 0 ? 1 : i === 1 ? 2 : 0, 0)
    if (i === 1) assert.equal(r.deck[0], 100)
  }
  assert.equal(r.phase, 'end')
  assert.ok(r.hp > 0)
})

test('カード操作だけで初戦からボス撃破まで進行できる', (t) => {
  let seed = 42
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  })
  const r = begin()
  for (let step = 0; step < 300 && r.phase !== 'end'; step++) {
    if (r.phase === 'reward') {
      reward(r, r.choices[0])
      continue
    }
    if (r.phase === 'route') {
      advance(r, 0, 0)
      continue
    }
    if (special(r)) continue
    const options = r.hand
      .map((id, i) => {
        const { c, a, d } = stats(r, id)
        const defense = Math.min(d, Math.max(0, r.attack - r.shield))
        return { i, score: c > r.energy ? -1 : (a + defense * 2) / (c || 0.1) }
      })
      .sort((a, b) => b.score - a.score)
    if (!options.length || options[0].score < 0) endTurn(r)
    else play(r, options[0].i)
  }
  assert.equal(r.phase, 'end')
  assert.equal(r.level, 4)
  assert.ok(r.hp > 0)
  assert.equal(r.foe, 0)
})

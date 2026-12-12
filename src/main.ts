import { launch } from './scenes/Battle'
import { enabled, toggleSound, tone, setTrack } from './audio/music'
import { types } from './cards/catalog'
import { zones } from './enemies/zones'
import { available, data, persist } from './systems/save'
import * as rules from './systems/run'
const $ = (id: string) => document.getElementById(id)!
const modal = $('modal') as HTMLDialogElement,
  main = document.querySelector('main')!
let r: rules.Run
let locked = false
const stage = launch()
function save() {
  persist(r)
  $('log').textContent = available
    ? '自動保存済み'
    : '保存不可・この画面でのみ継続'
}
function soundButton() {
  toggleSound()
  $('sound').textContent = enabled() ? '音 ON' : '音 OFF'
}
function popup(html: string) {
  modal.innerHTML = html
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function home() {
  if (locked) return
  if (enabled()) soundButton()
  modal.close()
  main.hidden = true
  $('title').hidden = false
  $('actions').innerHTML =
    (data.run
      ? '<button class="go" data-action="resume">続きから　▶　区間 ' +
        (data.run.level + 1) +
        ' / 5</button>'
      : '') +
    '<button class="' +
    (data.run ? '' : 'go') +
    '" data-action="newRun" data-value="0">ゲーム開始　▶</button><button data-action="guide">遊び方</button>' +
    (data.wins
      ? '<button data-action="newRun" data-value="1">高難度</button>'
      : '')
  $('hint').textContent =
    (available
      ? '全5戦　／　このブラウザに自動保存'
      : 'この環境では保存できません') +
    (data.wins ? '　／　クリア ' + data.wins + ' 回' : '')
}
function guide() {
  if (locked) return
  popup(
    '<h2>放送を取り戻せ</h2><ol class="rules"><li>全5戦。敵のHPを0にすると勝利。ミオのHPと必殺ゲージは次の戦闘に引き継ぐ。</li><li>毎ターンのエナジーは3。カード左上が消費量。右上の攻撃予告を見て防御しよう。ターン終了で防御と手札がリセットされる。敵の装甲は攻撃ダメージを吸収する。</li><li>カードを5枚使うと必殺技が点灯。エナジーを使わず24ダメージ。装甲を無視する。</li><li>使ったカードは捨札になり、山札が尽きると再利用。消耗カードはその戦闘で1回だけ。「使用済」は今ターンに使ったカードの枚数。手札の攻撃値には条件による加算分も含む。</li><li>戦闘後はカードとルートを選ぶ。強敵を倒すと以後の攻撃カードが強くなる。最後の敵はHP半分以下で次のターンから攻撃が増す。</li></ol><button data-action="modal.close">戻る</button>',
  )
}
function inspectDeck() {
  if (locked) return
  const { deck, draw, discard, amp, boost } = r
  const group = (title: string, list: number[]) =>
    '<h3>' +
    title +
    '　' +
    list.length +
    '枚</h3><div class="list">' +
    list.map((id) => '<div>' + face(id, true) + '</div>').join('') +
    '</div>'
  popup(
    '<h2>デッキ</h2><p>攻撃補正 +' +
      boost +
      '　／　戦闘中のみ +' +
      amp +
      '</p>' +
      group('全カード', deck) +
      group(
        '山札・順不同',
        [...draw].sort((a, b) => a - b),
      ) +
      group('捨札', discard) +
      '<button data-action="modal.close">閉じる</button>',
  )
}
function track() {
  const { level } = r
  return (
    '<div class="track">' +
    zones
      .map(
        ([name], i) =>
          '<span class="' +
          (i <= level ? 'done' : i === level + 1 ? 'now' : '') +
          '">' +
          (i <= level ? '✓ ' : i + 1 + ' ') +
          name +
          '</span>',
      )
      .join('') +
    '</div>'
  )
}

function result() {
  const { hp, hard, level, wonElite, rounds, played } = r
  const win = hp > 0
  ;(win ? [440, 554, 660, 880] : [330, 247, 165]).forEach((n, i) =>
    tone(n, 0.45, i * 0.16),
  )
  popup(
    '<span class="tag">' +
      (hard ? 'HARD' : 'NORMAL') +
      '　//　' +
      (level + 1) +
      ' OF 5</span><h1 style="margin:26px 0">' +
      (win ? 'ON AIR!' : 'SIGNAL LOST') +
      '</h1><h2>' +
      (win ? '東京に音が戻った。' : zones[level][0] + 'に敗れた') +
      '</h2><p>' +
      (win
        ? '「聴こえる？ こちらミオ。次は、君のリクエストを。」<br>' +
          (hard ? '高難度クリア！' : '高難度モードで再挑戦できます。')
        : '次は敵の予告に合わせて防御を残そう。') +
      '</p><p>撃破 ' +
      (level + Number(win)) +
      '体　／　強敵 ' +
      wonElite +
      '体<br>' +
      rounds +
      'ターン　／　使用カード ' +
      played +
      '枚</p><button class="go" data-action="retry">もう一度</button><button data-action="home">タイトルへ</button>',
  )
}
function rewardScreen() {
  const { level, elite, choices } = r
  popup(
    '<h1>TRACK CLEAR</h1><h2>' +
      zones[level][0] +
      ' 撃破</h2><p>' +
      (elite ? '強敵ボーナス！ 以降の攻撃 +2<br>' : '') +
      'デッキに加えるカードを1枚選択</p>' +
      choices
        .map(
          (id) =>
            '<button data-action="reward" data-value="' +
            id +
            '">' +
            face(id, true) +
            '</button>',
        )
        .join('') +
      '<p><button data-action="reward" data-value="-1">追加せず HP +4</button></p>',
  )
}
function route() {
  const { level, hp, charge, boost } = r
  const z = zones[level + 1]
  popup(
    '<h2>次の区間　' +
      z[1] +
      '</h2>' +
      track() +
      '<p>ミオ　HP ' +
      hp +
      ' / 48　　必殺 ' +
      charge +
      '/5　　攻撃 +' +
      boost +
      '</p><button class="option" data-action="advance" data-value="0">✚　休息<small>HPを16回復</small></button><button class="option" data-action="forge">▲　調律<small>好きなカードを1枚強化する</small></button>' +
      (level < 3
        ? '<button class="option" data-action="advance" data-value="1">★　強敵に挑む<small>次の敵のHP +14、攻撃 +2。勝てば以降の攻撃 +2</small></button>'
        : '') +
      '<p>次の敵　' +
      z[0] +
      '　／　' +
      z[4] +
      '</p>',
  )
}
function forge() {
  const { deck } = r
  r.phase = 'forge'
  save()
  popup(
    '<h2>強化するカードを選択</h2><p>強化後の値を表示。1枚につき1回まで。</p><div class="list">' +
      deck
        .map((id, i) =>
          id < 100
            ? '<button data-action="advance" data-value="2,' +
              i +
              '">' +
              face(id + 100, true) +
              '</button>'
            : '',
        )
        .join('') +
      '</div><button data-action="back">戻る</button>',
  )
}
function bar(h: number, m: number) {
  return (
    h +
    ' / ' +
    m +
    '<label><i style="width:' +
    (100 * h) / m +
    '%"></i></label>'
  )
}
function face(id: number, preview = false) {
  const { name, icon, c, a, d, extra } = rules.stats(r, id, preview)
  return (
    '<b>⚡ ' +
    c +
    '</b><strong style="--ink:' +
    (a ? (d ? '#ffcf47' : '#ff3558') : '#69e9ff') +
    '">' +
    icon +
    '</strong>' +
    name +
    '<small>' +
    (a ? '攻撃' + a : '') +
    ' ' +
    (d ? '防御' + d : '') +
    '</small><small>' +
    extra +
    '</small>'
  )
}
function render(msg: string) {
  const {
    charge,
    hard,
    level,
    turn,
    attack,
    drain,
    armor,
    shield,
    hp,
    elite,
    foe,
    foeMax,
    energy,
    draw,
    discard,
    used,
    amp,
    boost,
    hand,
  } = r
  ;($('burst') as HTMLButtonElement).disabled = charge < 5
  $('burst').textContent =
    charge === 5 ? '必殺技 ✦ 24' : '必殺技 ' + charge + '/5'
  $('stage').textContent = (hard ? '★ ' : '') + (level + 1) + '/5　T' + turn
  $('intent').textContent =
    '攻撃 ' +
    attack +
    (drain ? ' ＋ 必殺 −2' : '') +
    (armor ? '　装甲 ' + armor : '')
  $('player').innerHTML = 'ミオ　防御 ' + shield + '　' + bar(hp, 48)
  $('enemy').innerHTML =
    (elite ? '★ ' : '') + zones[level][0] + '　' + bar(foe, foeMax)
  $('energy').textContent = '⚡ ' + energy + '/3'
  $('pile').textContent = '山札 ' + draw.length + ' / 捨札 ' + discard.length
  $('line').textContent = msg
  $('status').textContent =
    '被ダメージ予測 ' +
    Math.max(0, attack - shield) +
    '　｜　使用済 ' +
    used +
    '枚　｜　攻撃 +' +
    (amp + boost)
  $('cards').innerHTML = hand
    .map(
      (id, i) =>
        '<button data-action="play" data-value="' +
        i +
        '" ' +
        (types[id % 100][2] > energy ? 'disabled' : '') +
        '>' +
        face(id) +
        '</button>',
    )
    .join('')
  if (!hand.some((id) => types[id % 100][2] <= energy) && foe && hp)
    $('line').textContent +=
      charge === 5 ? '　必殺技が使える！' : '　ターン終了へ'
}
function present() {
  modal.close()
  main.hidden = false
  $('title').hidden = true
  setTrack(r.level)
  stage.show(r.level, r.elite)
  render(r.turn === 1 ? zones[r.level][4] : '通信を再開した')
  if (r.phase === 'reward') rewardScreen()
  if (r.phase === 'route') route()
  if (r.phase === 'forge') forge()
}
function newRun(hard: boolean) {
  if (data.run && !confirm('保存中の冒険を終了し、新しいゲームを始めますか？'))
    return
  r = rules.begin(hard)
  save()
  present()
}
async function battleAction(name: string, i: number) {
  if (!r || r.phase !== 'battle') return
  locked = true
  main.setAttribute('aria-busy', 'true')
  try {
    if (name === 'play') {
      const card = rules.play(r, i)
      if (!card) return
      const { name: title, dealt, d, a } = card
      await stage.attack(dealt, d, a > 0)
      render(
        title +
          '！ ' +
          (a ? dealt + 'ダメージ ' : '') +
          (d ? '防御 +' + d : ''),
      )
    } else if (name === 'special') {
      if (!rules.special(r)) return
      $('cut').className = 'show'
      ;[220, 330, 440, 660, 880].forEach((f, i) => tone(f, 0.35, i * 0.14))
      await new Promise((done) => setTimeout(done, 1240))
      $('cut').className = ''
      await stage.attack(24, 0, true, true)
      render('オーバードライブ！ 24ダメージ')
    } else {
      const shield = r.shield
      const damage = rules.endTurn(r)!
      $('line').textContent = '敵の攻撃！'
      await stage.receive(damage, shield)
      $('line').textContent = damage
        ? 'ミオに ' + damage + ' ダメージ'
        : '完全防御！'
      await new Promise((done) => setTimeout(done, damage ? 790 : 510))
      render('敵の攻撃までに防御を整えよう')
    }
    save()
    showOutcome(r.phase)
  } finally {
    locked = false
    main.removeAttribute('aria-busy')
  }
}
function showOutcome(phase: rules.Phase) {
  if (phase === 'end') result()
  if (phase === 'reward') rewardScreen()
}
const actions: Record<string, (a: number, b: number) => void> = {
  retry: () => newRun(r.hard),
  newRun: (hard) => newRun(Boolean(hard)),
  resume: () => {
    if (data.run) {
      r = structuredClone(data.run)
      present()
    }
  },
  guide,
  home,
  inspectDeck,
  toggleSound: soundButton,
  forge,
  play: (i) => battleAction('play', i),
  special: () => battleAction('special', 0),
  endTurn: () => battleAction('endTurn', 0),
  reward: (id) => {
    rules.reward(r, id)
    save()
    route()
  },
  advance: (path, i) => {
    rules.advance(r, path, i)
    save()
    present()
  },
  back: () => {
    r.phase = 'route'
    save()
    route()
  },
  'modal.close': () => modal.close(),
}
document.addEventListener('click', (event) => {
  if (locked || !(event.target instanceof Element)) return
  const button = event.target.closest('button')
  const action = button?.dataset.action
  if (!action) return
  const [a, b] = (button?.dataset.value ?? '').split(',').map(Number)
  actions[action]?.(a, b)
})
modal.oncancel = (e) => {
  if (!main.hidden && r.phase !== 'battle') e.preventDefault()
}
home()

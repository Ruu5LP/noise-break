import Phaser from 'phaser'
import { makeRig, type Pose } from '../characters/mio'
import { damageNumber, sparks } from '../effects/hits'
import { tone } from '../audio/music'
import city from '../../city.png'
import core from '../../core.png'
import enemies from '../../enemies.png'
import rig from '../../rig.png'
import poses from '../../poses.png'

const frames = [
  [0, 65, 626, 485],
  [629, 0, 625, 563],
  [0, 567, 587, 651],
  [590, 562, 664, 680],
]
export class Battle extends Phaser.Scene {
  private puppet!: ReturnType<typeof makeRig>
  private enemy!: Phaser.GameObjects.Image
  private hero!: Phaser.GameObjects.Image
  private bg!: Phaser.GameObjects.Image
  private sky!: Phaser.GameObjects.Rectangle
  private ready = false
  private level = 0
  private elite = false
  private width = 1200
  private view = document.getElementById('arena')!
  private get left() {
    return this.width * 0.22
  }
  private get right() {
    return this.width * 0.75
  }
  preload() {
    for (const [name, url] of Object.entries({
      city,
      core,
      enemies,
      rig,
      poses,
    }))
      this.load.image(name, url)
  }
  create() {
    frames.forEach(([x, y, w, h], i) =>
      this.textures.get('enemies').add(i + 1, 0, x, y, w, h),
    )
    this.bg = this.add.image(0, 0, 'city').setOrigin(0)
    this.sky = this.add.rectangle(0, 0, 1200, 550, 0, 0).setOrigin(0)
    this.enemy = this.add.image(0, 250, 'core')
    const tex = this.textures.createCanvas('mio', 1024, 1024)!
    const source = (name: string) =>
      this.textures.get(name).getSourceImage() as HTMLImageElement
    this.puppet = makeRig(tex.context, source('rig'), source('poses'))
    this.hero = this.add
      .image(0, 39, 'mio')
      .setOrigin(0.355, 0)
      .setDisplaySize(490, 490)
    this.ready = true
    this.layout()
    new ResizeObserver(() => this.layout()).observe(this.view)
  }
  private layout() {
    if (!this.ready || !this.view.clientHeight) return
    this.width = Math.round(
      (550 * this.view.clientWidth) / this.view.clientHeight,
    )
    this.scale.resize(this.width, 550)
    this.bg.setDisplaySize(this.width, 550)
    this.sky
      .setDisplaySize(this.width, 550)
      .setFillStyle(
        [0, 0xff7028, 0x3410c7, 0x7b0338, 0x950011][this.level],
        this.level ? 0.26 : 0,
      )
    this.hero.x = this.left
    if (this.level === 4) this.enemy.setTexture('core')
    else this.enemy.setTexture('enemies', this.level + 1)
    this.enemy
      .setX(this.right)
      .setScale(
        (Math.min(this.width * 0.37, 360) *
          [0.8, 0.92, 0.91, 1, 1.08][this.level]) /
          this.enemy.width,
      )
    this.enemy.setAlpha(1)
  }
  show(level: number, elite: boolean) {
    this.level = level
    this.elite = elite
    this.layout()
  }
  update(time: number) {
    if (
      !this.ready ||
      !this.view.clientHeight ||
      document.querySelector('dialog[open]')
    )
      return
    this.puppet.frame(time)
    this.enemy.y = 246 + Math.sin(time / 430) * 13
    this.enemy.angle = Math.sin(time / 590) * 3
    if (this.elite) this.enemy.angle += Math.sin(time / 58) * 1.6
  }
  private act(kind: Pose) {
    this.puppet.motion.kind = kind
    this.puppet.motion.at = this.game.loop.time
  }
  private delay(ms: number) {
    return new Promise<void>((done) => this.time.delayedCall(ms, () => done()))
  }
  private wave(reverse: boolean) {
    const palm = this.puppet.motion.hand
    const fromX =
      palm && !reverse
        ? this.left + (palm.x / 1024 - 0.355) * 490
        : this.left + 45
    const fromY = palm && !reverse ? 39 + (palm.y / 1024) * 490 : 222
    const beam = this.add.container(
      reverse ? this.right : fromX,
      reverse ? 234 : fromY,
    )
    const sign = reverse ? -1 : 1
    for (const [w, h, col] of [
      [155, 46, 0xff281a],
      [139, 29, 0xffcf38],
      [121, 15, 0xffffff],
    ]) {
      beam.add(this.add.ellipse(0, 0, w, h, col, h === 15 ? 1 : 0.62))
    }
    beam.add(
      this.add.ellipse(56 * sign, 0, 42, 128).setStrokeStyle(6, 0xffffff),
    )
    this.tweens.add({
      targets: beam,
      x: reverse ? fromX : this.right,
      y: reverse ? fromY : 234,
      duration: 210,
      onComplete: () => beam.destroy(),
    })
  }
  private barrier() {
    const ring = this.add
      .ellipse(this.left + 105, 270, 212, 375, 0x33eaff, 0.32)
      .setStrokeStyle(7, 0xafffff)
      .setScale(0.65)
    this.tweens.add({
      targets: ring,
      scale: 1.12,
      alpha: 0,
      duration: 490,
      onComplete: () => ring.destroy(),
    })
    tone(880)
  }
  async attack(amount: number, block: number, attack: boolean, burst = false) {
    if (!this.ready) return
    if (block) this.barrier()
    if (!attack) {
      this.act('guard')
      await this.delay(450)
      return
    }
    this.act('cast')
    await this.delay(125)
    tone(450)
    await this.delay(105)
    this.wave(false)
    await this.delay(210)
    sparks(this, this.right, 235, burst)
    damageNumber(this, this.right, '−' + amount)
    this.tweens.add({
      targets: this.enemy,
      x: this.right + 38,
      alpha: 0.45,
      duration: 90,
      yoyo: true,
    })
    tone(burst ? 90 : 180, burst ? 0.7 : 0.2)
    await this.delay(190)
  }
  async receive(damage: number, shield: number) {
    if (!this.ready) return
    this.tweens.add({
      targets: this.enemy,
      x: this.right - 120,
      duration: 325,
      yoyo: true,
      ease: 'Quad.in',
    })
    tone(240, 0.24)
    await this.delay(235)
    this.wave(true)
    await this.delay(205)
    if (shield) this.barrier()
    this.act(damage ? 'hurt' : 'guard')
    if (damage) {
      sparks(this, this.left, 216, damage >= 9)
      tone(145, 0.15)
      tone(74, 0.4, 0.055)
      this.tweens.add({
        targets: this.hero,
        x: this.left - 16,
        duration: 80,
        yoyo: true,
      })
    }
    damageNumber(this, this.left + 106, damage ? '−' + damage : 'BLOCK')
  }
}
export function launch() {
  const scene = new Battle()
  new Phaser.Game({
    type: Phaser.CANVAS,
    parent: 'arena',
    width: 1200,
    height: 550,
    scene,
    banner: false,
    audio: { noAudio: true },
    scale: { mode: Phaser.Scale.NONE },
    render: { antialias: true },
  })
  return scene
}

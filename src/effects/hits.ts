import type Phaser from 'phaser'
export function sparks(
  scene: Phaser.Scene,
  x: number,
  y: number,
  heavy: boolean,
) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) return
  scene.cameras.main.shake(heavy ? 220 : 135, heavy ? 0.012 : 0.006)
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      d = (heavy ? 170 : 105) * (1 + (i % 4) * 0.18)
    const ray = scene.add
      .triangle(x, y, 0, 3, 55, 0, 42, 7, i % 2 ? 0xffcf35 : 0xffffff)
      .setRotation(a)
    scene.tweens.add({
      targets: ray,
      x: x + d * Math.cos(a),
      y: y + d * Math.sin(a),
      scale: 0,
      alpha: 0,
      duration: 275 + (i % 4) * 50,
      ease: 'Quad.out',
      onComplete: () => ray.destroy(),
    })
  }
}
export function damageNumber(scene: Phaser.Scene, x: number, value: string) {
  const label = scene.add
    .text(x, 195, value, {
      fontFamily: 'Arial',
      fontSize: '76px',
      fontStyle: 'bold italic',
      color: '#ffdb44',
      stroke: '#110e17',
      strokeThickness: 10,
    })
    .setOrigin(0.5)
  scene.tweens.add({
    targets: label,
    y: 108,
    scale: 1.2,
    duration: 450,
    ease: 'Quad.out',
  })
  scene.tweens.add({
    targets: label,
    alpha: 0,
    delay: 410,
    duration: 220,
    onComplete: () => label.destroy(),
  })
}

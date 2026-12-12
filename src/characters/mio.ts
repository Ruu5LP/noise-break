type Point = { x: number; y: number }
export type Pose = 'idle' | 'cast' | 'hurt' | 'guard'
export function makeRig(
  c: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  impactArt: HTMLImageElement,
) {
  const motion: { kind: Pose; at: number; hand?: Point } = {
    kind: 'idle',
    at: -10000,
  }
  const { sin, cos, atan2, hypot, acos } = Math
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  // Texture rectangles, including the overlap hidden beneath each joint.
  const atlas = {
    head: [49, 24, 343, 308],
    hair: [420, 37, 405, 327],
    body: [900, 15, 310, 378],
    upper: [108, 424, 208, 369],
    lower: [537, 433, 168, 355],
    hand: [962, 458, 168, 330],
    shorts: [31, 889, 380, 356],
    thigh: [526, 840, 193, 399],
    shin: [943, 824, 130, 270],
    boot: [927, 1050, 226, 197],
  }
  function part(
    name: keyof typeof atlas,
    x: number,
    y: number,
    ox: number,
    oy: number,
    s: number,
    r = 0,
  ) {
    const [u, v, w, h] = atlas[name]
    c.save()
    c.translate(x, y)
    c.rotate(r)
    c.scale(s, s)
    c.drawImage(sheet, u, v, w, h, u - ox, v - oy, w, h)
    c.restore()
  }
  function link(
    name: keyof typeof atlas,
    a: Point,
    b: Point,
    u: Point,
    v: Point,
  ) {
    const theta = atan2(b.y - a.y, b.x - a.x) - atan2(v.y - u.y, v.x - u.x)
    part(
      name,
      a.x,
      a.y,
      u.x,
      u.y,
      hypot(b.x - a.x, b.y - a.y) / hypot(v.x - u.x, v.y - u.y),
      theta,
    )
  }
  const point = (x: number, y: number) => ({ x, y })
  const bone = (p: Point, len: number, r: number) =>
    point(p.x - len * sin(r), p.y + len * cos(r))
  function leg(hip: Point, foot: Point) {
    // Two-link inverse kinematics, with the boot anchored to the ground.
    const dx = foot.x - hip.x,
      dy = foot.y - hip.y,
      L = hypot(dx, dy)
    const angle =
      atan2(dy, dx) -
      acos(Math.min(1, (L * L + 183 ** 2 - 211 ** 2) / (366 * L)))
    const knee = point(hip.x + 183 * cos(angle), hip.y + 183 * sin(angle))
    link('shin', knee, foot, point(1016, 854), point(1005, 1090))
    link('thigh', hip, knee, point(621, 925), point(648, 1203))
    part('boot', foot.x, foot.y, 1005, 1090, 0.615)
  }
  function arm(shoulder: Point, a: number, b: number, hand: number) {
    const elbow = bone(shoulder, 135, a),
      wrist = bone(elbow, 128, b)
    const palm = bone(wrist, 50, hand)
    motion.hand = c.getTransform().transformPoint(palm)
    part('hand', wrist.x, wrist.y, 1030, 492, 0.36, hand)
    link('lower', elbow, wrist, point(624, 482), point(637, 754))
    link('upper', shoulder, elbow, point(237, 501), point(198, 741))
  }
  function smooth(x: number) {
    x = Math.max(0, Math.min(1, x))
    return x * x * (3 - 2 * x)
  }
  let blink = 2.7,
    last = -100
  function frame(ms: number) {
    const age = ms - motion.at,
      active = age < 810
    if (ms - last < (active ? 12 : 30)) return
    if (
      reduce.matches &&
      !active &&
      last > motion.at + 680 &&
      last > 0 &&
      ms - last < 500
    )
      return
    last = ms
    const t = ms / 1000,
      k = motion.kind
    const pulse = (a: number, b: number, d: number, e: number) =>
      smooth((age - a) / (b - a)) * (1 - smooth((age - d) / (e - d)))
    const wind = k === 'cast' ? pulse(0, 105, 105, 220) : 0
    const strike = k === 'cast' ? pulse(95, 230, 330, 600) : 0
    const hit = k === 'hurt' ? pulse(0, 65, 315, 570) : 0
    const brace = k === 'hurt' ? pulse(305, 480, 530, 780) : 0
    const kick = k === 'hurt' ? pulse(0, 92, 170, 485) : 0
    const block = k === 'guard' ? pulse(0, 115, 210, 450) : 0
    const relax = reduce.matches
      ? 0
      : 1 - Math.max(strike, wind, hit, brace, block)
    const breath = sin(2 * t + 0.13 * sin(t)) * relax,
      shift = sin(t * 1.35) * relax
    const x =
      364 +
      7 * shift +
      33 * strike -
      19 * wind -
      47 * hit -
      12 * brace -
      7 * block
    const y =
      518 +
      3 * sin(t * 2.7) * relax +
      16 * strike +
      14 * wind +
      30 * hit +
      58 * brace +
      11 * block
    const lean =
      0.014 * shift +
      0.25 * strike -
      0.12 * wind -
      0.32 * hit +
      0.21 * brace +
      0.07 * block
    c.clearRect(0, 0, 1024, 1024)
    // Hold the illustrated pain expression on contact, then settle onto bent knees.
    const key =
      k === 'hurt' && !reduce.matches && impactArt.naturalWidth
        ? pulse(22, 57, 304, 352)
        : 0
    if (key) {
      c.save()
      c.translate(358 - 51 * kick, 993)
      c.rotate(-0.105 * kick)
      c.translate(-1320, -993)
      c.clip(new Path2D('M1092 0H1536V1024H1110L1103 265L1105 149Z'))
      c.globalAlpha = key
      c.drawImage(impactArt, 0, 0)
      c.restore()
      if (key === 1) return
    }
    c.globalAlpha = 1 - key
    leg(point(x + 39, y), point(476, 897))
    leg(point(x - 43, y), point(217, 897))
    part('shorts', x, y - 85, 225, 927, 0.59, 0.025 * shift)
    c.save()
    c.translate(x, y - 85)
    c.rotate(lean)
    c.translate(0, -4 * breath)
    const nod =
      0.026 * sin(t * 1.9 - 0.6) * relax -
      0.12 * strike +
      0.19 * wind -
      0.12 * hit +
      0.18 * brace +
      0.12 * block
    const wave = 0.105 * sin(2 * t - 0.9) * relax + 0.042 * sin(3.8 * t) * relax
    const lag = k === 'cast' ? pulse(140, 290, 350, 660) : 0
    arm(
      point(26, -165),
      -0.48 - 0.18 * breath + 0.72 * strike + 0.6 * hit + 0.2 * block,
      -2.25 + 0.9 * strike + 0.33 * hit - 0.41 * block,
      -2.7 + 1.2 * strike,
    )
    c.save()
    c.translate(-27, -222)
    c.rotate(nod)
    part(
      'hair',
      -58,
      -68,
      791,
      151,
      0.54,
      wave + 0.33 * lag - 0.38 * hit + 0.32 * brace,
    )
    c.restore()
    part('body', 0, 0, 1091, 360, 0.705)
    c.save()
    c.translate(-27, -222)
    c.rotate(nod)
    part('head', 0, 0, 245, 293, 0.62)
    if (t > blink + 0.15) blink = t + 2.2 + Math.random() * 3
    if (
      brace > 0.65 ||
      hit > 0.35 ||
      block > 0.85 ||
      (!reduce.matches && t >= blink)
    ) {
      c.translate(-245 * 0.62, -293 * 0.62)
      c.scale(0.62, 0.62)
      c.fillStyle = '#ffcfad'
      c.fill(new Path2D('M293 191Q321 188 336 212L325 224Q301 220 293 191'))
      c.fillStyle = '#270e13'
      c.fill(new Path2D('M295 202Q308 215 332 216Q306 223 295 202'))
    }
    c.restore()
    arm(
      point(-69, -166),
      0.24 +
        0.06 * shift +
        0.6 * wind -
        2.0 * strike -
        0.85 * hit -
        0.56 * brace -
        0.74 * block,
      -0.35 +
        0.065 * sin(t * 1.35 - 0.55) * relax -
        1.51 * strike -
        1.05 * wind -
        1.98 * hit -
        1.72 * brace -
        2.09 * block,
      -0.16 - 2.03 * strike - 1.4 * wind - 2.45 * hit - 2.54 * block,
    )
    c.restore()
    c.globalAlpha = 1
  }

  return { motion, frame }
}

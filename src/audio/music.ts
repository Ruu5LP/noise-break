let sound = false,
  audio: AudioContext
export const enabled = () => sound
let level = 0
export function setTrack(index: number) {
  level = index
}
export function toggleSound() {
  sound = !sound
  if (sound) audio ??= new AudioContext()

  tone(650)
  if (sound) {
    audio.resume()
    beat = 0
    beatTime = audio.currentTime
    musicTimer = window.setInterval(music, 50)
  } else clearInterval(musicTimer)
}
let musicTimer: number,
  beat = 0,
  beatTime = 0
function music() {
  if (!sound || document.hidden || !!document.querySelector('dialog[open]'))
    return
  const now = audio.currentTime
  if (beatTime < now) beatTime = now
  while (beatTime < now + 0.12) {
    const root = [55, 65.406, 49, 41.203][Math.floor(beat / 16) % 4]
    const synth = (
      f: number,
      type: OscillatorType,
      vol: number,
      dur: number,
      end = f,
    ) => {
      const osc = audio.createOscillator(),
        g = audio.createGain()
      osc.type = type
      osc.frequency.setValueAtTime(f, beatTime)
      osc.frequency.exponentialRampToValueAtTime(end, beatTime + dur)
      g.gain.setValueAtTime(0.0001, beatTime)
      g.gain.exponentialRampToValueAtTime(vol, beatTime + 0.007)
      g.gain.exponentialRampToValueAtTime(0.0001, beatTime + dur)
      osc.connect(g).connect(audio.destination)
      osc.start(beatTime)
      osc.stop(beatTime + dur)
    }
    if (beat % 4 === 0) synth(130, 'sine', 0.095, 0.19, 36)
    if ([0, 3, 6, 8, 11, 14].includes(beat % 16))
      synth(root * (beat % 8 === 6 ? 2 : 1), 'triangle', 0.085, 0.31)
    if (beat % 4 === 2) synth(6400, 'square', 0.004, 0.045, 3100)
    if (beat % 2 === 1)
      synth(
        root * [4, 6, 8, 12, 8, 6, 9, 6][Math.floor((beat % 16) / 2)],
        'sine',
        0.019,
        0.3,
      )
    beat++
    beatTime += level === 4 ? 0.114 : 0.132
  }
}
export function tone(f: number, t = 0.12, delay = 0) {
  if (!sound) return
  let o = audio.createOscillator(),
    g = audio.createGain(),
    now = audio.currentTime + delay
  o.type = 'triangle'
  o.frequency.value = f
  o.frequency.exponentialRampToValueAtTime(f / 2, now + t)
  g.gain.setValueAtTime(0.17, now)
  g.gain.exponentialRampToValueAtTime(0.001, now + t)
  o.connect(g).connect(audio.destination)
  o.start(now)
  o.stop(now + t)
}

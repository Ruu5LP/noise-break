import type { Run } from './run'
const key = 'noise-break/v2'
interface Data {
  run: Run | null
  wins: number
  hard: number
}
export let data: Data = { run: null, wins: 0, hard: 0 }
export let available = true
try {
  const stored = localStorage.getItem(key)
  if (stored) data = JSON.parse(stored)
} catch {
  available = false
}
export function persist(run: Run) {
  if (run.phase === 'end' && run.hp) {
    data.wins++
    if (run.hard) data.hard++
  }
  data.run = run.phase === 'end' ? null : structuredClone(run)
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    available = false
  }
}

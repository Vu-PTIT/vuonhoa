let ctx: AudioContext | undefined
export function chime(kind: string, enabled: boolean) {
  if (!enabled || !window.AudioContext) return
  const c = (ctx ??= new AudioContext())
  if (c.state === 'suspended') void c.resume()
  const water = kind === 'water' || kind === 'well',
    cut = kind === 'cut'
  const notes = water
    ? [504, 691, 362, 742, 594]
    : cut
      ? [3700, 2400]
      : kind === 'garden'
        ? [1120, 1422, 1283]
        : kind === 'earn'
          ? [523, 659, 784, 1046]
          : [659, 988]
  notes.forEach((n, i) => {
    const t = c.currentTime + i * (cut ? 0.023 : water ? 0.046 : 0.092),
      o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(n, t)
    o.frequency.exponentialRampToValueAtTime(
      water ? n * 1.74 : cut ? n * 0.31 : kind === 'garden' ? n * 1.18 : n,
      t + 0.092,
    )
    o.type = cut ? 'triangle' : 'sine'
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(cut ? 0.018 : 0.049, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + (cut ? 0.069 : water ? 0.138 : 0.58))
    o.connect(g).connect(c.destination)
    o.start(t)
    o.stop(t + 0.64)
  })
}

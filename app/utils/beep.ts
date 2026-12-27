const FREQUENCY = 800
const DURATION = 0.12
const VOLUME = 0.1
/** Several terminals can show the same program, and programs can ring without a pause. */
const MIN_INTERVAL = 200
const MAX_DELAY = 500

let context: AudioContext | undefined
let last = -Infinity

/** Plays the sound of a terminal bell. */
export async function beep (): Promise<void> {
  const now = performance.now()
  if (now - last < MIN_INTERVAL) {return}
  last = now
  try {
    context ??= new AudioContext()
    // Browsers allow no sound before the page was used. This waits until then, which is too late for this one.
    if (context.state !== 'running') {await context.resume()}
    if (performance.now() - now > MAX_DELAY) {return}

    const oscillator = context.createOscillator()
    const gain = context.createGain()
    const end = context.currentTime + DURATION
    oscillator.frequency.value = FREQUENCY
    gain.gain.setValueAtTime(VOLUME, context.currentTime)
    // Stopping at full volume would click.
    gain.gain.linearRampToValueAtTime(0, end)
    oscillator.connect(gain).connect(context.destination)
    oscillator.start()
    oscillator.stop(end)
  } catch {
    // There is no audio device.
  }
}

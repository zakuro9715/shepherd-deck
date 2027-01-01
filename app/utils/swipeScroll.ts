import type { Terminal } from '@xterm/xterm'

/** Distance in pixels from which a touch is a swipe instead of a tap */
const THRESHOLD = 8
/** Programs scroll several lines for each step of the wheel. */
const LINES_PER_WHEEL_STEP = 3
/** Share of the speed that is left after a millisecond */
const FRICTION = 0.997
/** Speed in pixels per millisecond below which the movement ends */
const MIN_SPEED = 0.05
/** A finger that rested for this many milliseconds before it was lifted does not throw the content. */
const MAX_REST = 60

/**
 * Lets vertical swipes scroll a terminal, as xterm only supports the wheel. `scroller` is an element around it that
 * moves first. Returns a function that ends this.
 */
export function addSwipeScroll (container: HTMLElement, terminal: Terminal, scroller?: HTMLElement): () => void {
  let swipe: { id: number, x: number, y: number, lastY: number, time: number, speed: number, moved: boolean } | undefined
  let frame = 0
  /** Distance that was too short for a line so far */
  let rest = 0

  function scrollTerminal (distance: number, x: number, y: number) {
    const screen = terminal.element?.querySelector<HTMLElement>('.xterm-screen')
    if (!screen?.clientHeight) {return}
    const takesMouse = !['none', 'x10'].includes(terminal.modes.mouseTrackingMode)
    const step = screen.clientHeight / terminal.rows * (takesMouse ? LINES_PER_WHEEL_STEP : 1)
    rest += distance
    const steps = Math.trunc(rest / step)
    rest -= steps * step
    if (!takesMouse && terminal.buffer.active.type === 'normal') {
      terminal.scrollLines(steps)
      return
    }
    // The program scrolls by itself. xterm turns the wheel into what it expects, one step for each event.
    for (let i = 0; i < Math.abs(steps); i++) {
      screen.dispatchEvent(new WheelEvent('wheel', {
        bubbles: true, cancelable: true, clientX: x, clientY: y, deltaMode: WheelEvent.DOM_DELTA_LINE, deltaY: Math.sign(steps),
      }))
    }
  }

  function scroll (distance: number, x: number, y: number) {
    if (scroller) {
      const end = scroller.scrollHeight - scroller.clientHeight
      if (distance < 0 ? scroller.scrollTop > 0 : scroller.scrollTop < end - 1) {
        scroller.scrollTop += distance
        return
      }
    }
    scrollTerminal(distance, x, y)
  }

  function start (event: PointerEvent) {
    cancelAnimationFrame(frame)
    // A second finger zooms.
    swipe = event.pointerType === 'touch' && event.isPrimary
      ? { id: event.pointerId, x: event.clientX, y: event.clientY, lastY: event.clientY, time: event.timeStamp, speed: 0, moved: false }
      : undefined
    rest = 0
  }

  function move (event: PointerEvent) {
    if (!swipe || event.pointerId !== swipe.id) {return}
    if (!swipe.moved) {
      if (Math.abs(event.clientY - swipe.y) < THRESHOLD) {return}
      swipe.moved = true
      // Not earlier, as xterm would miss taps.
      container.setPointerCapture(event.pointerId)
    }
    const distance = swipe.lastY - event.clientY
    const elapsed = Math.max(event.timeStamp - swipe.time, 1)
    swipe.speed = swipe.speed * 0.3 + distance / elapsed * 0.7
    swipe.lastY = event.clientY
    swipe.time = event.timeStamp
    // Where it started, so that the same part of the screen scrolls all the time.
    scroll(distance, swipe.x, swipe.y)
  }

  function end (event: PointerEvent) {
    if (!swipe || event.pointerId !== swipe.id) {return}
    const { x, y, moved, time } = swipe
    let { speed } = swipe
    swipe = undefined
    if (!moved || event.timeStamp - time > MAX_REST) {return}
    let last = performance.now()
    function glide (now: number) {
      const elapsed = Math.max(now - last, 0)
      last = now
      scroll(speed * elapsed, x, y)
      speed *= FRICTION ** elapsed
      if (Math.abs(speed) > MIN_SPEED) {frame = requestAnimationFrame(glide)}
    }
    frame = requestAnimationFrame(glide)
  }

  function cancel () {
    swipe = undefined
  }

  // The browser keeps the other gestures, and cancels the pointer when it starts one.
  container.style.touchAction = 'pan-x pinch-zoom'
  const controller = new AbortController()
  const { signal } = controller
  container.addEventListener('pointerdown', start, { signal })
  container.addEventListener('pointermove', move, { signal })
  container.addEventListener('pointerup', end, { signal })
  container.addEventListener('pointercancel', cancel, { signal })

  return () => {
    controller.abort()
    cancelAnimationFrame(frame)
  }
}

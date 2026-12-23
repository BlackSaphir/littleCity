/** Longest time between two pictures, so nothing jumps after a pause. */
const MAX_STEP = 0.1

export interface Animated {
  advance(seconds: number): void
  /** `still` asks for a calm picture without motion. */
  draw(still: boolean): void
}

/** One loop for everything that moves. It runs only if the page can be seen and motion is welcome. */
export function animate(parts: readonly Animated[]) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let request = 0
  let last = 0

  function draw(): void {
    for (const part of parts) part.draw(reducedMotion.matches)
  }

  function tick(time: number): void {
    const seconds = Math.min(MAX_STEP, Math.max(0, (time - last) / 1000))
    last = time
    for (const part of parts) part.advance(seconds)
    draw()
    request = requestAnimationFrame(tick)
  }

  function restart(): void {
    cancelAnimationFrame(request)
    if (reducedMotion.matches) draw()
    else if (document.visibilityState === 'visible') {
      last = performance.now()
      request = requestAnimationFrame(tick)
    }
  }

  document.addEventListener('visibilitychange', restart)
  reducedMotion.addEventListener('change', restart)
  restart()

  return {
    /** Shows a change at once, even while nothing moves. */
    refresh: draw,
  }
}

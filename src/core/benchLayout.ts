// Browser zoom can shrink a laptop viewport below the phone breakpoint.
// Only collapse the two side panels on touch screens or very narrow windows.
export const narrowBench = matchMedia(
  '(max-width: 519px), (pointer: coarse) and (max-width: 720px), (pointer: coarse) and (max-height: 500px)',
)

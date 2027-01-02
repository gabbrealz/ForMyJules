import { useEffect, useRef } from "react"
import { cn } from "cn"

import { COUNTDOWN_SHADOW_CLASS } from "../components/countdown-style"
import { useBoothSessionContext } from "../session/booth-session-context"

/** Same as BOOTH_START_LEAD_MS on the server. */
const LEAD_MS = 3_000

/** Shown over the camera between everyone pressing Ready and the first countdown. */
export function GetReady({ startAt }: { startAt: number }) {
  const { serverNow } = useBoothSessionContext()
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const bar = barRef.current
    if (!bar) return
    const left = Math.min(LEAD_MS, Math.max(0, startAt - serverNow()))
    const animation = bar.animate(
      [{ transform: `scaleX(${left / LEAD_MS})` }, { transform: "scaleX(0)" }],
      { duration: left, easing: "linear", fill: "forwards" },
    )
    return () => animation.cancel()
  }, [startAt, serverNow])

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 animate-in fade-in zoom-in-50 duration-300"
    >
      <span className={cn("font-heading text-5xl font-bold text-cream", COUNTDOWN_SHADOW_CLASS)}>
        Get ready
      </span>
      <div className="h-2 w-1/2 overflow-hidden rounded-full bg-black/50 shadow-lg">
        <div ref={barRef} className="size-full origin-left bg-cream" />
      </div>
    </div>
  )
}

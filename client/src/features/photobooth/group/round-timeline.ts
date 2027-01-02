import type { BoothRound } from "../session/types"

/**
 * The shared timeline, in SERVER time (see BoothRound). Shot i is captured at
 *   captureAt(i) = startAt + (i + 1) * intervalMs
 * and its countdown runs from captureAt(i) - intervalMs to captureAt(i).
 * Everything here is pure: the caller says what time it is.
 */
export function captureAt(
  round: Pick<BoothRound, "startAt" | "intervalMs">,
  shot: number,
): number {
  return round.startAt + (shot + 1) * round.intervalMs
}

/** Length of the "get ready" countdown before startAt (BOOTH_START_LEAD_MS on the server). */
const LEAD_SECONDS = 3

export type RoundProgress =
  /** Before startAt: the "get ready" countdown. */
  | { kind: "lead-in"; shot: number; secondsLeft: number }
  /** Counting down to `shot`. */
  | { kind: "counting"; shot: number; secondsLeft: number }
  /** Every shot's time has passed. */
  | { kind: "finished" }

/** Where a running round is at `now`. */
export function getRoundProgress(
  round: Pick<BoothRound, "startAt" | "intervalMs" | "shots">,
  now: number,
): RoundProgress {
  const { startAt, intervalMs, shots } = round

  if (now < startAt) {
    return {
      kind: "lead-in",
      shot: 0,
      // The estimate of the server's clock can be a little behind: never show a 4.
      secondsLeft: Math.min(LEAD_SECONDS, Math.ceil((startAt - now) / 1000)),
    }
  }

  const shot = Math.floor((now - startAt) / intervalMs)
  if (shot >= shots) return { kind: "finished" }

  const left = captureAt(round, shot) - now
  return {
    kind: "counting",
    shot,
    secondsLeft: Math.max(1, Math.ceil(left / 1000)),
  }
}

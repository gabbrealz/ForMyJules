import { useEffect, useRef } from "react"

import { Button } from "#components/ui/button"

import { useBoothSessionContext } from "../session/booth-session-context"
import type { BoothVote } from "../session/types"

/** Same as BOOTH_VOTE_MS on the server. */
const VOTE_MS = 10_000
const STEP_NAMES = { 1: "Layout", 2: "Experience", 3: "Photos" }
const ANSWER_BUTTON_CLASS = "w-14"

function question(vote: BoothVote): string {
  if (vote.reason === "retake") return "Retake all photos?"
  if (vote.reason === "new-round") return "Take more photos?"
  return `Go back to ${STEP_NAMES[vote.step]}?`
}

/** The timed pop-up at the top of the screen while someone proposes going back. */
export function VoteBanner() {
  const { state, me, self, serverNow, actions } = useBoothSessionContext()
  const vote = state?.vote ?? null
  const barRef = useRef<HTMLDivElement>(null)

  // One animation for the whole countdown, run by the browser, so the bar moves every frame.
  const voteId = vote?.id
  const expiresAt = vote?.expiresAt
  useEffect(() => {
    const bar = barRef.current
    if (!bar || expiresAt === undefined) return
    const left = Math.min(VOTE_MS, Math.max(0, expiresAt - serverNow()))
    const animation = bar.animate(
      [{ transform: `scaleX(${left / VOTE_MS})` }, { transform: "scaleX(0)" }],
      { duration: left, easing: "linear", fill: "forwards" },
    )
    return () => animation.cancel()
  }, [voteId, expiresAt, serverNow])

  if (!state || !vote || me === null) return null

  const active = state.members.filter((member) => member.status === "active")
  const needed = active.length >= 4 ? active.length - 1 : active.length
  const answered = vote.yes.includes(me) || vote.no.includes(me)
  const discardsPhotos =
    state.round !== null &&
    (vote.reason === "retake" || (vote.reason === "back" && vote.step < 3))

  return (
    <div
      role="alertdialog"
      aria-label={question(vote)}
      className="fixed inset-x-3 top-16 z-50 mx-auto max-w-md overflow-hidden rounded-xl border bg-card text-card-foreground shadow-lg animate-in fade-in slide-in-from-top-4"
    >
      <div className="flex items-center gap-3 p-3">
        <div className="min-w-0 flex-1">
          <p className="font-heading font-bold">
            {question(vote)}
            <span className="ml-2 text-sm font-normal whitespace-nowrap tabular-nums text-muted-foreground">
              {/* A fixed width, so the "/n" after it never moves. */}
              <span className="inline-block w-[1ch] text-right">{vote.yes.length}</span>/{needed}
            </span>
          </p>
          {discardsPhotos && (
            <p className="text-sm text-destructive">The photos will be discarded.</p>
          )}
        </div>
        {self?.status === "active" && !answered && (
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              className={ANSWER_BUTTON_CLASS}
              onClick={() => actions.vote(vote.id, false)}
            >
              No
            </Button>
            <Button
              type="button"
              size="sm"
              className={ANSWER_BUTTON_CLASS}
              onClick={() => actions.vote(vote.id, true)}
            >
              Yes
            </Button>
          </div>
        )}
      </div>
      <div ref={barRef} aria-hidden className="h-1 origin-left bg-primary" />
    </div>
  )
}

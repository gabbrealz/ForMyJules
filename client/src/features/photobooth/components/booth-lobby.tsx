import { cn } from "cn"
import { ArrowLeftIcon, CheckIcon, UsersIcon } from "lucide-react"

import { Badge } from "#components/ui/badge"
import { Button } from "#components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#components/ui/card"
import { Spinner } from "#components/ui/spinner"

import { useReadyToggle } from "../group/use-ready-toggle"
import { useBoothSessionContext } from "../session/booth-session-context"
import { BOOTH_MAX_MEMBERS, BOOTH_MIN_MEMBERS } from "../session/constants"
import { STEP_BUTTON_CLASS, StepActions } from "./step-actions"

type BoothLobbyProps = {
  /** Back to the mode choice. Leaves the session. */
  onExit: () => void
}

/**
 * The waiting room, shown after choosing "With others" and before the steps. Everyone sees who is
 * here; the steps begin when there are enough people and all have pressed Ready.
 */
export function BoothLobby({ onExit }: BoothLobbyProps) {
  const { joinStatus, refusal, connection, state, me } = useBoothSessionContext()
  const next = useReadyToggle()

  if (joinStatus === "refused") {
    return (
      <LobbyNotice
        title={refusal === "full" ? "The photobooth is full" : "Already here"}
        description={
          refusal === "full"
            ? `Up to ${BOOTH_MAX_MEMBERS} people can take photos together. Try again when someone leaves.`
            : "You're already in the photobooth on another tab or device. Close that one first, or use it."
        }
        onExit={onExit}
      />
    )
  }

  if (joinStatus !== "joined" || !state) {
    return (
      <LobbyNotice
        title="Joining the photobooth"
        description={
          connection === "reconnecting"
            ? "The connection dropped. Reconnecting…"
            : "Connecting…"
        }
        busy
        onExit={onExit}
      />
    )
  }

  const { members } = state
  const canBegin = members.length >= BOOTH_MIN_MEMBERS

  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading">Waiting room</CardTitle>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <UsersIcon className="size-4" />
          {members.length} of {BOOTH_MAX_MEMBERS} people here
        </p>

        <ol className={cn("grid gap-2", members.length <= 1 ? "place-content-center" : "sm:grid-cols-2")}>
          {members.map((member, index) => (
            <li
              key={member.id}
              className={cn(
                "flex items-center gap-3 rounded-lg border bg-background px-4 py-3",
                members.length <= 1 && "sm:min-w-100"
              )}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-medium">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-medium">
                {member.name}
              </span>
              {member.id === me && <Badge variant="outline">You</Badge>}
              {member.ready && (
                <CheckIcon className="size-4 text-primary" aria-label="Ready" />
              )}
            </li>
          ))}
        </ol>

        {!canBegin && (
          <p className="text-sm text-center text-muted-foreground">
            Waiting for someone else to join…
          </p>
        )}
      </CardContent>

      <CardFooter>
        <StepActions
          onBack={onExit}
          onNext={next.toggle}
          nextLabel="Ready"
          nextCount={next.count}
          nextPressed={next.ready}
          nextDisabled={!canBegin}
        />
      </CardFooter>
    </Card>
  )
}

type LobbyNoticeProps = {
  title: string
  description: string
  busy?: boolean
  onExit: () => void
}

/** A card for the cases where there is no lobby to show yet: connecting, or turned away. */
function LobbyNotice({ title, description, busy, onExit }: LobbyNoticeProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="font-heading">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      {busy && (
        <CardContent className="w-full flex-row justify-center">
          <Spinner className="size-10" />
        </CardContent>
      )}
      <CardFooter>
        <Button
          type="button"
          variant="outline"
          className={STEP_BUTTON_CLASS}
          onClick={onExit}
        >
          <ArrowLeftIcon /> Back
        </Button>
      </CardFooter>
    </Card>
  )
}

import { type RefObject } from "react"
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react"

import { Button } from "#components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#components/ui/card"
import { Field, FieldGroup, FieldLabel } from "#components/ui/field"

import { useColorInput } from "#hooks/use-color-input"
import { StepActions } from "../components/step-actions"
import { FILTERS, INTERVALS, BACKGROUND_OPTIONS } from "../constants"
import type { CameraState } from "../hooks/use-camera"
import type { PackSource } from "../rtc/alpha-pack"
import type { RemotePreview } from "../rtc/use-peer-mesh"
import { useBoothSessionContext } from "../session/booth-session-context"
import type { BoothScene } from "../session/types"
import { describeDenied } from "./denied-message"
import { GroupRoster } from "./group-roster"
import { GroupStage } from "./group-stage"
import { layerRoster } from "./layer-roster"
import { WaitingForLeader } from "./waiting-for-leader"

const SCENES: { id: BoothScene; name: string; hint: string }[] = [
  {
    id: "one-scene",
    name: "Together",
    hint: "Everyone is cut out and placed in one shared picture.",
  },
  {
    id: "separate-cells",
    name: "Separate",
    hint: "Each person gets their own photo cell.",
  },
]

/**
 * Step 2 of the group flow. Each person checks their own camera; the leader's choices are shown to
 * everyone as they are made, so what you see is what the group will get.
 */
export function GroupExperienceStep({
  camera,
  previews,
  localSourceRef,
}: {
  camera: CameraState
  previews: ReadonlyMap<number, RemotePreview>
  /** This person's own camera (or its cutout), owned by the flow. */
  localSourceRef: RefObject<PackSource | null>
}) {
  const { state, me, isLeader, denied, actions } = useBoothSessionContext()
  // A hook, so it stays above the early return.
  const { color, setColor } = useColorInput()
  if (!state) return null

  const { config } = state
  const together = config.scene === "one-scene"
  const error = describeDenied(denied, ["go", "config"])

  // The people in the round, in the leader's order (join order until the leader changes it): back
  // to front in a shared scene, left to right in separate cells.
  const active = state.members.filter((member) => member.status === "active")
  const ordered = layerRoster(
    active.map((member) => member.id),
    config.layerOrder,
  ).flatMap((id) => active.find((member) => member.id === id) ?? [])

  const positionLabel = (index: number) => {
    const last = ordered.length - 1
    if (together) return index === 0 ? "Back" : index === last ? "Front" : "Middle"
    return index === 0 ? "Left" : index === last ? "Right" : "Middle"
  }

  // Sends the whole new order, so the server never has to guess where somebody belongs.
  const moveMember = (index: number, by: -1 | 1) => {
    const target = index + by
    if (target < 0 || target >= ordered.length) return
    const ids = ordered.map((member) => member.id)
    const [moved] = ids.splice(index, 1)
    ids.splice(target, 0, moved)
    actions.setConfig({ layerOrder: ids })
  }

  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className="font-heading">Configure the experience</CardTitle>
        <CardDescription>
          {isLeader
            ? "Pick a scene, a filter and how long to wait between photos."
            : "The leader is setting up the photos. Check that your camera looks right."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-6">
        <GroupRoster />

        <div className="grid gap-6 @lg:grid-cols-2">
          {/* Everyone's cameras in one picture, laid out like the frame. */}
          <div className="flex flex-col gap-3">
            <GroupStage
              localSourceRef={localSourceRef}
              previews={previews}
              cameraReady={!!camera.stream}
            />
            {camera.error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 p-3 text-sm text-destructive"
              >
                <p>{camera.error}</p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={camera.retry}
                >
                  Try again
                </Button>
              </div>
            )}
          </div>
          
          <div className="@lg:relative @lg:self-stretch">
            <FieldGroup className="@lg:absolute @lg:inset-0 @lg:overflow-y-auto @lg:pr-1">
              <Field>
                <FieldLabel>Scene</FieldLabel>
                <div className="grid grid-cols-2 gap-2">
                  {SCENES.map((scene) => {
                    const selected = scene.id === config.scene
                    return (
                      <Button
                        key={scene.id}
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        hasRipple={true}
                        aria-pressed={selected}
                        disabled={!isLeader}
                        onClick={() => actions.setConfig({ scene: scene.id })}
                        className="text-xs disabled:opacity-100 sm:text-sm"
                      >
                        {scene.name}
                      </Button>
                    )
                  })}
                </div>
                <p className="text-xs text-muted-foreground">
                  {SCENES.find((scene) => scene.id === config.scene)?.hint}
                </p>
              </Field>

              {ordered.length > 1 && (
                <Field>
                  <FieldLabel>{together ? "Layers" : "Order"}</FieldLabel>
                  <ol className="flex flex-col gap-1.5">
                    {ordered.map((member, index) => (
                      <li
                        key={member.id}
                        className="flex items-center gap-2 rounded-md border pl-3 pr-1 py-1 text-sm bg-background"
                      >
                        <span className="w-14 shrink-0 text-sm text-muted-foreground">
                          {positionLabel(index)}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">
                          {member.name}
                          {member.id === me && " (you)"}
                        </span>
                        {isLeader && (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className="size-8 px-0 has-[>svg]:px-0"
                              aria-label={`Move ${member.name} ${together ? "towards the back" : "left"}`}
                              disabled={index === 0}
                              onClick={() => moveMember(index, -1)}
                            >
                              <ArrowUpIcon />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className="size-8 px-0 has-[>svg]:px-0"
                              aria-label={`Move ${member.name} ${together ? "towards the front" : "right"}`}
                              disabled={index === ordered.length - 1}
                              onClick={() => moveMember(index, 1)}
                            >
                              <ArrowDownIcon />
                            </Button>
                          </>
                        )}
                      </li>
                    ))}
                  </ol>
                </Field>
              )}

              <Field>
                <FieldLabel>Filter</FieldLabel>
                <div className="grid grid-cols-3 gap-2">
                  {FILTERS.map((filter) => {
                    const selected = filter.id === config.filterId
                    return (
                      <Button
                        key={filter.id}
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        hasRipple={true}
                        aria-pressed={selected}
                        disabled={!isLeader}
                        onClick={() => actions.setConfig({ filterId: filter.id })}
                        className="text-xs disabled:opacity-100 sm:text-sm"
                      >
                        {filter.name}
                      </Button>
                    )
                  })}
                </div>
              </Field>

              <Field>
                <FieldLabel>Time between photos</FieldLabel>
                <div className="flex flex-wrap gap-2">
                  {INTERVALS.map((interval) => {
                    const selected = interval.id === config.intervalId
                    return (
                      <Button
                        key={interval.id}
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        hasRipple={true}
                        aria-pressed={selected}
                        disabled={!isLeader}
                        onClick={() =>
                          actions.setConfig({ intervalId: interval.id })
                        }
                        className="flex-1 text-xs disabled:opacity-100 sm:text-sm"
                      >
                        {interval.seconds}s
                      </Button>
                    )
                  })}
                </div>
              </Field>

              <Field>
                <div className="flex flex-col gap-4">
                  <FieldLabel htmlFor="choose-background">
                    Choose a Background
                  </FieldLabel>
                  <div className="flex flex-wrap justify-around gap-2">
                    {BACKGROUND_OPTIONS.map(option => {
                      const selected = option.id === config.backgroundMode.id
                      // Together needs the people cut out, so there is no "no background" there.
                      const unavailable = together && option.mode === "origin"
                      return (
                        <Button
                          className="w-fit h-auto p-1.25 text-xs sm:text-sm flex flex-col justify-center gap-1"
                          key={option.id}
                          type="button"
                          variant={selected ? "default" : "outline"}
                          hasRipple={true}
                          aria-pressed={selected}
                          disabled={!isLeader || unavailable}
                          onClick={() =>
                            option.mode !== "color"
                              ? actions.setConfig({ backgroundMode: option })
                              : actions.setConfig({ backgroundMode: { ...option, color } })
                          }
                        >
                          { option.mode === "origin" ?
                            <div className="w-28 aspect-4/3 bg-slate-200 rounded-sm" />
                            :
                            option.mode === "color" ?
                            <input
                              type="color"
                              aria-label="Pick a background color"
                              className="z-1 w-28 h-21"
                              // Everyone sees the leader's colour once it is the one chosen.
                              value={selected ? (config.backgroundMode.color ?? color) : color}
                              disabled={!isLeader}
                              onChange={(e) => {
                                setColor(e.target.value)
                                actions.setConfig({ backgroundMode: { ...option, color: e.target.value } })
                              }}
                            />
                            :
                            <img src={option.imageUrl} alt={`${option.label} Image`} className="w-28 aspect-4/3 rounded-sm" />
                          }
                          {option.label}
                        </Button>
                      )
                    })}
                  </div>
                </div>
              </Field>
            </FieldGroup>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </CardContent>

      <CardFooter>
        {isLeader ? (
          <StepActions onBack={() => actions.go(1)} onNext={() => actions.go(3)} />
        ) : (
          <WaitingForLeader what="to continue" />
        )}
      </CardFooter>
    </Card>
  )
}

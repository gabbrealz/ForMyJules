import { useRef } from "react"
import { CheckIcon } from "lucide-react"

import {
  Stepper,
  StepperContent,
  StepperDescription,
  StepperIndicator,
  StepperItem,
  StepperNav,
  StepperPanel,
  StepperSeparator,
  StepperTitle,
  StepperTrigger,
} from "#components/ui/stepper"

import { ORIGIN_BACKGROUND_OPTION } from "../constants.ts"
import { CameraPreview } from "../components/camera-preview"
import { useCamera } from "../hooks/use-camera"
import type { PackSource } from "../rtc/alpha-pack"
import { useAlphaPacker } from "../rtc/use-alpha-packer"
import { usePeerMesh } from "../rtc/use-peer-mesh"
import { useBoothSessionContext } from "../session/booth-session-context"
import type { BoothVoteStep } from "../session/types"
import { GroupExperienceStep } from "./group-experience-step"
import { GroupFrameStep } from "./group-frame-step"
import { GroupLayoutStep } from "./group-layout-step"
import { GroupPhotosStep } from "./group-photos-step"
import { sceneAnchor } from "./scene-anchor"
import { useGroupStills } from "./use-group-stills"
import { useShooting } from "./use-round-clock"
import { VoteBanner } from "./vote-banner"

// Same four steps as the solo flow, driven by the server's `step` instead of local state.
const STEPS = [
  { step: 1, title: "Layout", description: "Choose a layout" },
  { step: 2, title: "Experience", description: "Filter and timing" },
  { step: 3, title: "Photos", description: "Strike a pose" },
  { step: 4, title: "Frame", description: "Pick a frame" },
]

const INDICATORS = { completed: <CheckIcon className="size-3.5" /> }

/**
 * The shared steps, shown once everyone is ready in the waiting room. The server decides which
 * step the group is on and everyone's stepper follows it. Forward is one step at a time, with each
 * step's Next; clicking an earlier step asks the others to go back there.
 */
export function GroupBoothFlow({ onExit }: { onExit: () => void }) {
  const { state, me, actions } = useBoothSessionContext()
  const step = state?.step ?? 1
  const shooting = useShooting(state?.round ?? null)

  // Like the solo flow: the camera only runs while a step needs it, and the stream carries over
  // from the experience step to the photos step.
  const camerasOn = step === 2 || step === 3
  const camera = useCamera(camerasOn)
  // The video links to the others outlive the cameras: they stay up through the frame step too.
  // "Retake photos" goes from step 4 straight back to step 3, and links built from scratch there
  // have to be negotiated while people are already looking at the preview (a slow or lost offer
  // shows up as a missing picture). Kept up, the new camera just takes over the existing link.
  const linksOn = step >= 2

  // This person's own picture for the steps: the cutout canvas while the background is removed,
  // otherwise the plain video. <CameraPreview> below fills it. The stage previews from it, photos
  // are taken from it, and the packer below sends it to the others.
  const localSourceRef = useRef<PackSource | null>(null)
  const backgroundMode = state?.config.backgroundMode ?? ORIGIN_BACKGROUND_OPTION
  const removeBackground = backgroundMode.mode !== "origin"
  // Pictures are scaled by their short side, so faces are the same size on a portrait phone and a
  // landscape webcam (see drawFit). In one shared scene a narrow picture also stands on its side
  // of it (sceneAnchor); in separate cells it stays in the middle of its slice.
  const anchor = state?.config.scene === "one-scene" ? sceneAnchor(state.members, me) : 0.5

  // What the others get to see of this camera. A cutout can't travel as transparency, so with the
  // background removed it is packed into colour-plus-matte video (see rtc/alpha-pack.ts).
  const cameraTrack = camera.stream?.getVideoTracks()[0] ?? null
  const packedTrack = useAlphaPacker(
    camerasOn && removeBackground && !!camera.stream,
    localSourceRef,
    anchor,
  )
  const sendTrack = removeBackground ? packedTrack : cameraTrack

  // Live previews of the others, while cameras are on. Links are made at step 2, so they are
  // already up when the countdown starts.
  const previews = usePeerMesh(linksOn, sendTrack)
  // Held here, above the steps, so stills still arriving at the frame step aren't lost.
  const stills = useGroupStills()

  if (!state) return null

  // Only earlier steps can be clicked, and not while a vote or a countdown is under way.
  const isLocked = (target: number) =>
    target > step || (target < step && (state.vote !== null || shooting))

  return (
    <div className="flex flex-col gap-4">
      {/*
        The camera itself, kept playing but invisible (not display:none: browsers may stop updating a
        hidden video). It runs the background removal and is the source the stage draws from.
      */}
      {camerasOn && (
        <CameraPreview
          camera={camera}
          captureRef={localSourceRef}
          backgroundMode={backgroundMode}
          className="pointer-events-none fixed bottom-0 left-0 -z-10 w-24 opacity-0"
        />
      )}

      <VoteBanner />

      <Stepper
        value={step}
        onValueChange={(target) => {
          if (target < step) actions.propose(target as BoothVoteStep, "back")
        }}
        indicators={INDICATORS}
        className="space-y-6"
      >
        <StepperNav>
          {STEPS.map(({ step: n, title, description }) => (
            <StepperItem key={n} step={n} disabled={isLocked(n)}>
              <StepperTrigger>
                <StepperIndicator>{n}</StepperIndicator>
                <div className="hidden text-left sm:block">
                  <StepperTitle>{title}</StepperTitle>
                  <StepperDescription className="mt-1 text-xs">
                    {description}
                  </StepperDescription>
                </div>
              </StepperTrigger>
              {n < STEPS.length && (
                <StepperSeparator className="group-data-[state=completed]/step:bg-primary" />
              )}
            </StepperItem>
          ))}
        </StepperNav>

        <StepperPanel>
          <StepperContent value={1}>
            <GroupLayoutStep onExit={onExit} />
          </StepperContent>
          <StepperContent value={2}>
            <GroupExperienceStep
              camera={camera}
              previews={previews}
              localSourceRef={localSourceRef}
              onExit={onExit}
            />
          </StepperContent>
          <StepperContent value={3}>
            <GroupPhotosStep
              camera={camera}
              stills={stills}
              previews={previews}
              localSourceRef={localSourceRef}
              onExit={onExit}
            />
          </StepperContent>
          <StepperContent value={4}>
            <GroupFrameStep stills={stills} onExit={onExit} />
          </StepperContent>
        </StepperPanel>
      </Stepper>
    </div>
  )
}

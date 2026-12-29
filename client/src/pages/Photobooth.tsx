import { useCallback, useState } from "react"
import { CheckIcon } from "lucide-react"

import { usePageTitle } from "#hooks/use-page-title"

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
import { ANCHORS, anchorProps } from "#features/live-cursor"
import {
  BoothLobby,
  BoothSessionProvider,
  ChooseLayoutStep,
  ChooseModeScreen,
  ConfigureExperienceStep,
  DEFAULT_EXPERIENCE,
  GroupBoothFlow,
  LeaderCursor,
  PhotoboothModeContext,
  PickFrameStep,
  TakePhotosStep,
  useBoothSessionContext,
  useCamera,
  type Experience,
  type PhotoboothMode,
  type PhotoLayout,
} from "#features/photobooth"
import { PageShell } from "#layouts/page-shell"
import type { Placement } from "#features/stickers"

import { usePreloadBackgroundRemoval } from "#features/photobooth"

// Steps are 1-indexed to match the Stepper component.
const STEPS = [
  { step: 1, title: "Layout", description: "Choose a layout" },
  { step: 2, title: "Experience", description: "Filter and timing" },
  { step: 3, title: "Photos", description: "Strike a pose" },
  { step: 4, title: "Frame", description: "Pick a frame" },
]

const INDICATORS = { completed: <CheckIcon className="size-3.5" /> }

export default function Photobooth() {
  usePageTitle("Photobooth")
  usePreloadBackgroundRemoval()

  // Chosen once per visit, before the stepper. It is held here, above the
  // stepper, so it survives every step change and "start over".
  const [mode, setMode] = useState<PhotoboothMode | null>(null)

  if (mode === null) {
    return (
      <PageShell
        title="Photobooth"
        subtitle="Choose how you'd like to take your photos."
      >
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-4 md:p-8">
          <ChooseModeScreen onSelect={setMode} />
        </div>
      </PageShell>
    )
  }

  // Steps read the mode with `usePhotoboothMode()`, not through props. Only "with others" joins
  // the shared session; solo never opens it.
  return (
    <PhotoboothModeContext.Provider value={mode}>
      {mode === "with-others" ? (
        <BoothSessionProvider>
          <GroupPhotobooth onExit={() => setMode(null)} />
        </BoothSessionProvider>
      ) : (
        <PhotoboothSteps setMode={setMode} />
      )}
    </PhotoboothModeContext.Provider>
  )
}

/** "With others": the waiting room first, then the shared steps once the leader starts. */
function GroupPhotobooth({ onExit }: { onExit: () => void }) {
  const { state } = useBoothSessionContext()
  const inFlow = state?.phase === "flow"

  // The leader's cursor is pinned to the stage, so it lands in the same place on every screen.
  return (
    <>
      <LeaderCursor />
      <PageShell
        title="Photobooth"
        subtitle={
          inFlow
            ? "Choose a layout, set up the camera, and take your photos together."
            : "Wait for everyone to join, then the leader starts."
        }
      >
        <div
          {...anchorProps(ANCHORS.boothStage)}
          className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-4 md:p-8"
        >
          {inFlow ? (
            <GroupBoothFlow onExit={onExit} />
          ) : (
            <BoothLobby onExit={onExit} />
          )}
        </div>
      </PageShell>
    </>
  )
}

function PhotoboothSteps({ setMode }: { setMode: (v: PhotoboothMode | null) => void}) {
  const [step, setStep] = useState(1)
  const [layout, setLayout] = useState<PhotoLayout | null>(null)
  const [experience, setExperience] = useState<Experience>(DEFAULT_EXPERIENCE)
  const [photos, setPhotos] = useState<string[]>([])
  // Kept through Back and a retake. Cleared on a layout change or a new round.
  const [stickers, setStickers] = useState<Placement[]>([])

  // The camera only runs while a step needs it (configure + take photos),
  // and the same stream carries over between the two.
  const camera = useCamera(step === 2 || step === 3)

  // Photos depend on the layout and the filter, so changing either discards them.
  const handleSelectLayout = useCallback(
    (next: PhotoLayout) => {
      if (next.id !== layout?.id) {
        setPhotos([])
        setStickers([])
      }
      setLayout(next)
    },
    [layout],
  )

  const handleExperienceChange = useCallback((next: Experience) => {
    setPhotos((current) => (current.length ? [] : current))
    setExperience(next)
  }, [])

  const handleCapture = useCallback(
    (dataUrl: string) => setPhotos((current) => [...current, dataUrl]),
    [],
  )
  const handleReset = useCallback(() => setPhotos([]), [])

  // After saving a frame: drop the photos and go back to the start. The
  // layout and experience are kept, so the next round is quick to set up.
  const handleStartOver = useCallback(() => {
    setPhotos([])
    setStickers([])
    setStep(1)
  }, [])

  // Later steps unlock as their prerequisites are met.
  const isComplete = layout !== null && photos.length >= layout.shots
  const isLocked = (target: number) =>
    (target >= 2 && layout === null) || (target >= 4 && !isComplete)

  const next = () => setStep((current) => Math.min(current + 1, STEPS.length))
  const back = () => setStep((current) => Math.max(current - 1, 1))

  return (
    <PageShell
      title="Photobooth"
      subtitle="Choose a layout, set up the camera, and take your photos."
    >
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col p-4 md:p-8">
        <Stepper
          value={step}
          onValueChange={setStep}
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
              <ChooseLayoutStep
                layoutId={layout?.id ?? null}
                onSelect={handleSelectLayout}
                onBack={() => setMode(null)}
                onNext={next}
              />
            </StepperContent>

            <StepperContent value={2}>
              <ConfigureExperienceStep
                experience={experience}
                onChange={handleExperienceChange}
                camera={camera}
                onBack={back}
                onNext={next}
              />
            </StepperContent>

            <StepperContent value={3}>
              {layout && (
                <TakePhotosStep
                  layout={layout}
                  experience={experience}
                  camera={camera}
                  photos={photos}
                  onCapture={handleCapture}
                  onReset={handleReset}
                  onBack={back}
                  onNext={next}
                />
              )}
            </StepperContent>

            <StepperContent value={4}>
              {layout && (
                <PickFrameStep
                  layout={layout}
                  photos={photos}
                  placements={stickers}
                  onPlacementsChange={setStickers}
                  onBack={back}
                  onStartOver={handleStartOver}
                />
              )}
            </StepperContent>
          </StepperPanel>
        </Stepper>
      </div>
    </PageShell>
  )
}

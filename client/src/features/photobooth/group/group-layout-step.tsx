import { useTheme } from "#components/theme-provider"

import { Button } from "#components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
} from "#components/ui/card"

import { GroupStepCardHeader } from "./group-step-card-header"
import { FramePreview } from "../components/frame-preview.tsx"
import { StepActions } from "../components/step-actions"
import { LAYOUTS } from "../constants"
import { useBoothSessionContext } from "../session/booth-session-context"
import { describeDenied } from "./denied-message"
import { GroupRoster } from "./group-roster"
import { useReadyToggle } from "./use-ready-toggle"

/**
 * Step 1 of the group flow. Anyone can change the layout and everyone sees it at once; the group
 * moves on when everyone has pressed Next. The solo ChooseLayoutStep is untouched.
 */
export function GroupLayoutStep({ onExit }: { onExit: () => void }) {
  const { state, denied, actions } = useBoothSessionContext()
  const next = useReadyToggle()
  const { theme } = useTheme()
  if (!state) return null

  const { layoutId } = state.config
  const error = describeDenied(denied, ["ready", "config"])

  return (
    <Card className="@container">
      <GroupStepCardHeader
        title="Choose a Layout"
        description="The layout decides how many photos you'll take together."
        onExit={onExit}
      />
      <CardContent className="flex flex-col gap-4">
        <GroupRoster />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {LAYOUTS.map((layout) => {
            const selected = layout.id === layoutId
            return (
              <Button
                key={layout.id}
                type="button"
                variant={selected ? "default" : "outline"}
                hasRipple={true}
                aria-pressed={selected}
                onClick={() => actions.setConfig({ layoutId: layout.id })}
                className="h-auto flex-col gap-2 py-4"
              >
                <FramePreview layout={layout} color={theme === "light" ? "#ffffff" : "#333333"} />
                <span className="font-heading text-base font-bold">
                  {layout.name}
                </span>
                <span className="text-xs font-normal opacity-80">
                  {layout.shots} {layout.shots === 1 ? "photo" : "photos"}
                </span>
              </Button>
            )
          })}
        </div>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </CardContent>

      <CardFooter>
        <StepActions
          onNext={next.toggle}
          nextCount={next.count}
          nextPressed={next.ready}
          nextDisabled={!layoutId || next.blocked}
        />
      </CardFooter>
    </Card>
  )
}

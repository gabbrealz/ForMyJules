import type { ReactNode } from "react"
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "lucide-react"

import { Button } from "#components/ui/button"

/**
 * Wider and a little taller than the default button, with the default text and
 * icon size. `has-[>svg]:px-8` is needed because the button shrinks its padding
 * whenever it holds an icon.
 */
export const STEP_BUTTON_CLASS = "h-10 min-w-32 px-8 has-[>svg]:px-8"

type StepActionsProps = {
  onBack?: () => void
  onNext?: () => void
  nextDisabled?: boolean
  backDisabled?: boolean
  nextLabel?: string
  /** Shown after the label. Defaults to an arrow. */
  nextIcon?: ReactNode
  /** Makes Next a toggle (the group booth's "I'm ready"), showing whether it is pressed. */
  nextPressed?: boolean
  /** How many are ready ("1/3"), shown between the label and the icon. */
  nextCount?: string
}

export function StepActions({
  onBack,
  onNext,
  nextDisabled,
  backDisabled,
  nextLabel = "Next",
  nextIcon = <ArrowRightIcon />,
  nextPressed,
  nextCount,
}: StepActionsProps) {
  return (
    <div className="flex w-full items-center justify-between gap-1">
      {onBack ? (
        <Button
          type="button"
          variant="outline"
          className={STEP_BUTTON_CLASS}
          onClick={onBack}
          disabled={backDisabled}
        >
          <ArrowLeftIcon /> Back
        </Button>
      ) : (
        <span />
      )}
      {onNext && (
        <Button
          type="button"
          variant={nextPressed ? "outline" : "default"}
          className={STEP_BUTTON_CLASS}
          onClick={onNext}
          disabled={nextDisabled}
          aria-pressed={nextPressed}
        >
          {nextLabel}
          {nextCount && <span className="tabular-nums">({nextCount})</span>}
          {nextPressed ? <CheckIcon /> : nextIcon}
        </Button>
      )}
    </div>
  )
}

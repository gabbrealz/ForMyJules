import { cn } from "cn"

import soloImgA from "#assets/photobooth/solo-1.png"
import soloImgB from "#assets/photobooth/solo-2.png"
import withOthersA from "#assets/photobooth/with-others-1.png"
import withOthersB from "#assets/photobooth/with-others-2.png"

import { Button } from "#components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "#components/ui/card"

import type { PhotoboothMode } from "../types"

/*
 * The two prints of a choice lie in a loose pile and are dealt apart when it is hovered, focused or
 * pressed. Distances are percentages of the print's own box, so the fan scales with the button.
 * Touch screens can't hover, so there the pile starts slightly open to show there are two.
 */
const TO_LEFT = cn(
  "-rotate-3 pointer-coarse:-translate-x-[9%] pointer-coarse:-rotate-6",
  "group-hover/mode:-translate-x-[30%] group-hover/mode:-translate-y-[3%] group-hover/mode:-rotate-10",
  "group-focus-visible/mode:-translate-x-[30%] group-focus-visible/mode:-translate-y-[3%] group-focus-visible/mode:-rotate-10",
  "group-active/mode:-translate-x-[30%] group-active/mode:-rotate-10",
  // Stated again for touch, or the resting tilt above wins over the press.
  "pointer-coarse:group-active/mode:-translate-x-[30%] pointer-coarse:group-active/mode:-rotate-10",
)
const TO_RIGHT = cn(
  "rotate-3 pointer-coarse:translate-x-[9%] pointer-coarse:rotate-6",
  "group-hover/mode:translate-x-[30%] group-hover/mode:-translate-y-[3%] group-hover/mode:rotate-10",
  "group-focus-visible/mode:translate-x-[30%] group-focus-visible/mode:-translate-y-[3%] group-focus-visible/mode:rotate-10",
  "group-active/mode:translate-x-[30%] group-active/mode:rotate-10",
  "pointer-coarse:group-active/mode:translate-x-[30%] pointer-coarse:group-active/mode:rotate-10",
)

/** The overshoot in the curve is what makes the prints settle like paper rather than slide. */
const PRINT = cn(
  "absolute inset-0 size-full object-contain drop-shadow-sm",
  "transition-[translate,rotate,scale,filter] duration-500 ease-[cubic-bezier(0.34,1.3,0.64,1)] motion-reduce:transition-none",
  "group-hover/mode:scale-105 group-hover/mode:drop-shadow-lg",
  "group-focus-visible/mode:scale-105 group-focus-visible/mode:drop-shadow-lg",
)

const MODES: {
  id: PhotoboothMode
  title: string
  description: string
  /** Bottom of the pile first. */
  prints: { src: string; pose: string }[]
}[] = [
  {
    id: "solo",
    title: "Solo",
    description: "Just you, on this device.",
    prints: [
      { src: soloImgB, pose: TO_LEFT },
      { src: soloImgA, pose: TO_RIGHT },
    ],
  },
  {
    id: "with-others",
    title: "With Others",
    description: "Join a shared session and take photos together.",
    prints: [
      { src: withOthersB, pose: TO_RIGHT },
      { src: withOthersA, pose: TO_LEFT },
    ],
  },
]

type ChooseModeScreenProps = {
  onSelect: (mode: PhotoboothMode) => void
}

/**
 * Shown when the photobooth opens, before the stepper. Picking a mode moves on
 * straight away, so there is no Next button.
 */
export function ChooseModeScreen({ onSelect }: ChooseModeScreenProps) {
  return (
    <Card className="mx-auto w-full max-w-4xl">
      <CardHeader>
        <CardTitle className="font-heading text-lg">
          How do you want to take photos?
        </CardTitle>
        <CardDescription>
          You can go solo or join others in a shared session.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {MODES.map(({ id, title, description, prints }) => (
            <Button
              key={id}
              type="button"
              variant="outline"
              hasRipple={true}
              onClick={() => onSelect(id)}
              className="group/mode @container/mode h-auto w-full flex-col gap-5 px-5 py-8 whitespace-normal"
            >
              <span
                aria-hidden="true"
                className="relative block aspect-10/9 w-[min(13rem,52cqw)] shrink-0"
              >
                {prints.map((print, index) => (
                  <img
                    key={print.src}
                    src={print.src}
                    alt=""
                    className={cn(
                      PRINT,
                      print.pose,
                      // The top print follows the bottom one by a beat.
                      index === 1 && "group-hover/mode:delay-75",
                    )}
                  />
                ))}
              </span>

              <span className="flex flex-col gap-1 text-center">
                <span className="font-heading text-lg font-bold">{title}</span>
                <span className="text-sm font-normal text-muted-foreground">
                  {description}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

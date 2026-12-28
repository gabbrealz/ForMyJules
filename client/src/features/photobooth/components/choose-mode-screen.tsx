import type { ReactElement } from "react"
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

const MODES: {
  id: PhotoboothMode
  title: string
  description: string
  image: ReactElement
}[] = [
  {
    id: "solo",
    title: "Solo",
    description: "Just you, on this device.",
    image: (
      <div className="w-50 h-45 relative grid place-items-center">
        <img
          src={soloImgB}
          alt="Solo photobooth picture B"
          className={cn(
            "col-start-1 row-start-1 -rotate-4 origin-center",
            "group-hover:-translate-x-20 group-hover:-rotate-8 transition-transform ease-out",
          )}
        />
        <img
          src={soloImgA}
          alt="Solo photobooth picture A"
          className={cn(
            "col-start-1 row-start-1 rotate-2 origin-center",
            "group-hover:translate-x-20 group-hover:rotate-6 transition-transform ease-out",
          )}
        />
      </div>
    ),
  },
  {
    id: "with-others",
    title: "With Others",
    description: "Join a shared session and take photos together.",
    image: (
      <div className="w-50 h-45 relative grid place-items-center">
        <img
          src={withOthersB}
          alt="Duo photobooth picture A"
          className={cn(
            "col-start-1 row-start-1 rotate-4 origin-center",
            "group-hover:translate-x-20 group-hover:rotate-8 transition-transform ease-out"  ,
          )}
        />
        <img
          src={withOthersA}
          alt="Duo photobooth picture B"
          className={cn(
            "col-start-1 row-start-1 -rotate-2 origin-center",
            "group-hover:-translate-x-20 group-hover:-rotate-6 transition-transform ease-out",
          )}
        />
      </div>
    ),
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
          {MODES.map(({ id, title, description, image }) => (
            <Button
              key={id}
              type="button"
              variant="outline"
              hasRipple={true}
              onClick={() => onSelect(id)}
              className="group h-auto flex-col gap-2 py-6 whitespace-normal"
            >
              {image}
              <span className="font-heading text-lg font-bold">{title}</span>
              <span className="text-sm font-normal opacity-80">
                {description}
              </span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

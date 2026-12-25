import { useColorInput } from "#hooks/use-color-input"

import { Button } from "#components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "#components/ui/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "#components/ui/field"

import { FILTERS, INTERVALS, BACKGROUND_OPTIONS, getFilter } from "../constants"
import type { CameraState } from "../hooks/use-camera"
import type { Experience } from "../types"
import { CameraPreview } from "./camera-preview"
import { StepActions } from "./step-actions"

type ConfigureExperienceStepProps = {
  experience: Experience
  onChange: (next: Experience) => void
  camera: CameraState
  onBack: () => void
  onNext: () => void
}

export function ConfigureExperienceStep({
  experience,
  onChange,
  camera,
  onBack,
  onNext,
}: ConfigureExperienceStepProps) {
  const { color, setColor } = useColorInput()

  return (
    <Card className="@container">
      <CardHeader>
        <CardTitle className="font-heading">Configure the experience</CardTitle>
        <CardDescription>
          Pick a camera filter and how long to wait between photos.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-6 @xl:grid-cols-2">
        <CameraPreview
          camera={camera}
          filter={getFilter(experience.filterId).css}
          backgroundMode={experience.backgroundMode}
        />

        <div className="@lg:relative @lg:self-stretch">
          <FieldGroup className="@lg:absolute @lg:inset-0 @lg:overflow-y-auto @lg:pr-1">
            <Field>
              <FieldLabel>Filter</FieldLabel>
              <div className="grid grid-cols-3 gap-2">
                {FILTERS.map((filter) => {
                  const selected = filter.id === experience.filterId
                  return (
                    <Button
                      className="text-xs sm:text-sm"
                      key={filter.id}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      hasRipple={true}
                      aria-pressed={selected}
                      onClick={() =>
                        onChange({ ...experience, filterId: filter.id })
                      }
                    >
                      {filter.name}
                    </Button>
                  )
                })}
              </div>
            </Field>

            <Field>
              <FieldLabel htmlFor="interval-seconds">
                Time between photos
              </FieldLabel>
              <div className="flex flex-wrap gap-2">
                {INTERVALS.map((interval) => {
                  const selected = interval.id === experience.intervalId
                  return (
                    <Button
                      className="flex-1 text-xs sm:text-sm"
                      key={interval.id}
                      type="button"
                      size="sm"
                      variant={selected ? "default" : "outline"}
                      hasRipple={true}
                      aria-pressed={selected}
                      onClick={() =>
                        onChange({ ...experience, intervalId: interval.id })
                      }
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
                    const selected = option.id === experience.backgroundMode.id
                    return (
                      <Button
                        className="w-fit h-auto p-1.25 text-xs sm:text-sm flex flex-col justify-center gap-1"
                        key={option.id}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        hasRipple={true}
                        aria-pressed={selected}
                        onClick={() =>
                          option.mode !== "color"
                            ? onChange({ ...experience, backgroundMode: option })
                            : onChange({ ...experience, backgroundMode: { ...option, color } })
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
                            value={color}
                            onChange={(e) => {
                              setColor(e.target.value)
                              onChange({ ...experience, backgroundMode: { ...option, color: e.target.value } })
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
      </CardContent>

      <CardFooter>
        <StepActions onBack={onBack} onNext={onNext} />
      </CardFooter>
    </Card>
  )
}

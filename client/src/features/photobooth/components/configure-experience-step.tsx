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

import { FILTERS, INTERVALS, getFilter } from "../constants"
import type { CameraState } from "../hooks/use-camera"
import type { Experience } from "../types"
import { BackgroundPicker } from "./background-picker"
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
  return (
    <Card className="@container/step">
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

        <div className="@xl:relative @xl:self-stretch">
          <FieldGroup className="@xl:absolute @xl:inset-0 @xl:overflow-y-auto @xl:pr-1">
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
                <BackgroundPicker
                  className="max-h-[50svh] overflow-y-auto rounded-lg border p-2 @xl/step:max-h-none @xl/step:overflow-visible @xl/step:border-0 @xl/step:p-1"
                  selected={experience.backgroundMode}
                  onSelect={(backgroundMode) => onChange({ ...experience, backgroundMode })}
                />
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

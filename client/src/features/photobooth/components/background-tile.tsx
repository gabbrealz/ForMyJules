import type { ComponentProps, ReactNode } from "react"
import { cn } from "cn"
import { CheckIcon } from "lucide-react"

import { Button } from "#components/ui/button"

type BackgroundTileProps = Omit<ComponentProps<typeof Button>, "children" | "className"> & {
  label: string
  /** Leave out for a tile that is an action rather than a choice. */
  selected?: boolean
  /** Fills the 4:3 area above the label. */
  thumbnail: ReactNode
  /** Laid over the whole tile, for a control a button can't contain (the colour input). */
  overlay?: ReactNode
}

/**
 * One tile of the background picker. Every tile is the same size: a 4:3 picture over one line of
 * text. A name too long for the line ends in "…" and slides to show the rest while the tile is
 * hovered or has keyboard focus.
 */
export function BackgroundTile({
  label,
  selected,
  thumbnail,
  overlay,
  ...props
}: BackgroundTileProps) {
  return (
    <div className="group/tile relative min-w-0 rounded-md has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50">
      <Button
        type="button"
        variant="ghost"
        hasRipple={true}
        aria-pressed={selected}
        title={label}
        {...props}
        className={cn(
          "flex h-auto w-full min-w-0 flex-col items-stretch gap-1.5 p-1 pb-1.5 text-xs",
          // A chosen tile stays at full strength for people who can't change it.
          "aria-pressed:disabled:opacity-100",
          selected
            ? "border-primary bg-primary/10 font-semibold ring-1 ring-primary"
            : "border-border bg-background font-medium",
        )}
      >
        <span className="relative block aspect-4/3 w-full overflow-hidden rounded-sm">
          {thumbnail}
        </span>

        {/* A size container, so the slide can stop exactly at the last letter (100cqw). */}
        <span className="@container block w-full overflow-hidden text-center leading-4">
          <span
            className={cn(
              "block truncate",
              "motion-safe:group-hover/tile:w-max motion-safe:group-hover/tile:min-w-full motion-safe:group-hover/tile:animate-[label-marquee_3s_linear_infinite_alternate]",
              "motion-safe:group-has-[:focus-visible]/tile:w-max motion-safe:group-has-[:focus-visible]/tile:min-w-full motion-safe:group-has-[:focus-visible]/tile:animate-[label-marquee_3s_linear_infinite_alternate]",
            )}
          >
            {label}
          </span>
        </span>
      </Button>
      {overlay}
    </div>
  )
}

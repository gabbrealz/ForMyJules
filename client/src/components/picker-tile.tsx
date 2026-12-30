import { useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from "react"
import { cn } from "cn"

import { Button } from "#components/ui/button"

type PickerTileProps = Omit<ComponentProps<typeof Button>, "children" | "className"> & {
  label: string
  /** Leave out for a tile that is an action rather than a choice. */
  selected?: boolean
  /** Fills the 4:3 area above the label. */
  thumbnail: ReactNode
  /** Laid over the whole tile, for a control a button can't contain (the colour input). */
  overlay?: ReactNode
  /** Added to the tile's button. */
  className?: string
}

/**
 * One tile of a picker (backgrounds, stickers). Every tile is a 4:3 picture over one line of
 * text. A name too long for the line ends in "…" and slides to show the rest while the tile is
 * selected, hovered or has keyboard focus.
 */
export function PickerTile({
  label,
  selected,
  thumbnail,
  overlay,
  className,
  ...props
}: PickerTileProps) {
  const boxRef = useRef<HTMLSpanElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)
  /** How many pixels of the name don't fit. 0 means it never moves. */
  const [overflow, setOverflow] = useState(0)

  useLayoutEffect(() => {
    const box = boxRef.current
    const text = textRef.current
    if (!box || !text) return
    // scrollWidth is the whole name's width, whether it is currently cut off or not.
    const measure = () => setOverflow(Math.max(0, text.scrollWidth - box.clientWidth))
    measure()
    // The columns resize with the window, and the web font can arrive after the first measure.
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    void document.fonts.ready.then(measure)
    return () => observer.disconnect()
  }, [label, selected])

  return (
    <div className="group/tile relative min-w-0 rounded-md has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-ring/50">
      <Button
        type="button"
        variant="ghost"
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
          className,
        )}
      >
        <span className="relative block aspect-4/3 w-full overflow-hidden rounded-sm">
          {thumbnail}
        </span>

        <span ref={boxRef} className="block w-full overflow-hidden text-center leading-4">
          <span
            ref={textRef}
            style={{ "--marquee-shift": `-${overflow}px` } as CSSProperties}
            className={cn(
              "block truncate",
              overflow > 0 && [
                "motion-safe:group-hover/tile:w-max motion-safe:group-hover/tile:animate-[label-marquee_3s_linear_infinite_alternate]",
                "motion-safe:group-has-[:focus-visible]/tile:w-max motion-safe:group-has-[:focus-visible]/tile:animate-[label-marquee_3s_linear_infinite_alternate]",
                selected && "motion-safe:w-max motion-safe:animate-[label-marquee_3s_linear_infinite_alternate]",
              ],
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

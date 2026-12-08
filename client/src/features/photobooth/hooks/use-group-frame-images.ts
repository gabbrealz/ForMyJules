import { useState, useEffect, useRef } from "react"

import type { GroupStills } from "../group/use-group-stills.ts"
import { loadStillImage, type GroupImages } from "../group/render-group-frame.ts"


export function useGroupFrameImages(
  stills: GroupStills,
  roster: readonly number[],
  count: number,
) {
  const cache = useRef(new Map<string, HTMLImageElement>())
  const [images, setImages] = useState<GroupImages>(new Map())
  const [complete, setComplete] = useState(false)
  const rosterKey = roster.join(",")

  useEffect(() => {
    let cancelled = false
    
    const load = async () => {
      const next = new Map<number, (HTMLImageElement | undefined)[]>()
      let allThere = true;
      for (const id of roster) {
        const row: (HTMLImageElement | undefined)[] = []
        for (let shot = 0; shot < count; shot += 1) {
          const entry = stills.get(id, shot)
          if (!entry) { row.push(undefined); allThere = false; continue }
          try { row.push(await loadStillImage(entry.url, cache.current)) }
          catch { row.push(undefined); allThere = false }
        }
        next.set(id, row)
      }
      if (cancelled) return
      setImages(next)
      setComplete(allThere && count > 0)
    }
    void load()
    return () => { cancelled = true }
  }, [stills, stills.version, rosterKey, count])

  return { images, complete }
}

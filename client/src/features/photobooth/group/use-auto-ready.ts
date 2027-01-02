import { useEffect, useState } from "react"

import { useBoothSessionContext } from "../session/booth-session-context"

const isTabVisible = () => document.visibilityState === "visible"

/** Is this tab on screen? A hidden tab can't be trusted to take a photo on time. */
export function useTabVisible(): boolean {
  const [visible, setVisible] = useState(isTabVisible)
  useEffect(() => {
    const onChange = () => setVisible(isTabVisible())
    document.addEventListener("visibilitychange", onChange)
    return () => document.removeEventListener("visibilitychange", onChange)
  }, [])
  return visible
}

/**
 * Whether this person can be photographed: the camera window is open, the camera is running and
 * the tab is visible. Pressing Ready is up to them, but if this stops being true before the
 * countdown, their Ready is taken back.
 */
export function useCameraReadyGuard(windowOpen: boolean, cameraRunning: boolean) {
  const { state, self, joinStatus, actions } = useBoothSessionContext()
  const visible = useTabVisible()
  const canBeReady = joinStatus === "joined" && windowOpen && cameraRunning && visible

  // After the countdown, "ready" means the Next button, which has nothing to do with the camera.
  const mustUnready = !canBeReady && state?.round === null && self?.ready === true

  const { setReady } = actions
  useEffect(() => {
    if (mustUnready) setReady(false)
  }, [mustUnready, setReady])

  return { canBeReady, visible }
}

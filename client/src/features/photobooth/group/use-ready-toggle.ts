import { useBoothSessionContext } from "../session/booth-session-context"

/** My Next / Ready button: whether it is pressed, and what pressing it does. */
export function useReadyToggle() {
  const { state, self, actions } = useBoothSessionContext()
  const ready = self?.ready ?? false
  const active = state?.members.filter((member) => member.status === "active") ?? []
  // Only possible after someone left. Pressing then moves the group on instead of un-readying.
  const everyoneReady = active.length > 0 && active.every((member) => member.ready)

  return {
    ready,
    /** How many are ready, as "1/3". */
    count: `${active.filter((member) => member.ready).length}/${active.length}`,
    /** A vote is open: nobody moves forward until it is settled. */
    blocked: state?.vote != null,
    toggle: () => actions.setReady(everyoneReady ? true : !ready),
  }
}

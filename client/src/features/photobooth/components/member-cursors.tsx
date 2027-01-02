import { useEffect, useMemo, useState } from "react"

import {
  CursorLayer,
  usePointerBroadcast,
  type Peer,
} from "#features/live-cursor"

import { boothChannel } from "../session/booth-channel"
import { useBoothSessionContext } from "../session/booth-session-context"

/** By place in the member list, so all screens agree. */
const MEMBER_CURSOR_COLORS = ["#ff5d8f", "#3b82f6", "#22c55e", "#f59e0b"]

type Position = Peer["pos"]

/**
 * Everyone's live cursor. Each member shares their pointer and sees the others', labelled with
 * their names. It runs over the booth channel, not the live-cursor feature, so guests see it too.
 * Positions are relative to the `boothStage` anchor, so screens of different sizes line up.
 */
export function MemberCursors() {
  const { state, me, joinStatus } = useBoothSessionContext()

  usePointerBroadcast({
    active: joinStatus === "joined",
    send: (pos) => boothChannel.send({ f: "booth", t: "cursor", pos }),
    onLeave: () => {
      boothChannel.send({ f: "booth", t: "cursor-leave" })
    },
  })

  // Outlives the peer objects, so a cursor keeps its place when the member list changes.
  const [positions] = useState(() => new Map<number, Position>())

  // A string, so the peers are only rebuilt when something on a cursor's label or look changes.
  const others = JSON.stringify(
    (state?.members ?? []).flatMap((member, index) => {
      if (member.id === me) return []
      return {
        id: member.id,
        name: member.name,
        color: MEMBER_CURSOR_COLORS[index % MEMBER_CURSOR_COLORS.length],
      }
    })
  )

  const peers = useMemo<Peer[]>(
    () =>
      (JSON.parse(others) as { id: number; name: string; color: string }[]).map(
        ({ id, name, color }) => ({
          id,
          user: { name, color, shape: "triangle" },
          pos: positions.get(id) ?? null,
        })
      ),
    [others, positions]
  )

  useEffect(
    () =>
      boothChannel.subscribe((message) => {
        if (message.t !== "cursor" && message.t !== "cursor-leave") return
        const pos = message.t === "cursor" ? message.pos : null
        positions.set(message.id, pos)
        const peer = peers.find((candidate) => candidate.id === message.id)
        if (peer) peer.pos = pos
      }),
    [peers, positions]
  )

  if (peers.length === 0) return null
  return <CursorLayer peers={peers} />
}

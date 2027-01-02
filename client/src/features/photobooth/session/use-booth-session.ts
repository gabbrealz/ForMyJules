import { useCallback, useEffect, useMemo, useState } from "react"

import { useSocketConnection } from "#hooks/use-socket-connection"
import type { SocketStatus } from "#services/socket"

import type { Placement } from "#features/stickers"

import { boothChannel } from "./booth-channel"
import { ClockSync } from "./clock-sync"
import type {
  BoothClientMessage,
  BoothConfigPatch,
  BoothDeniedReason,
  BoothMember,
  BoothState,
  BoothStickerPatch,
  BoothVoteReason,
  BoothVoteStep,
} from "./types"

/** Pings sent right after joining, so the clock is usable within about two seconds. */
const SYNC_BURST = 8
const SYNC_BURST_INTERVAL_MS = 250
/** After that, one ping now and then keeps following drift. */
const SYNC_STEADY_INTERVAL_MS = 30_000
/** The countdown waits for this many samples. */
const SYNC_MIN_SAMPLES = 3

export type BoothRefusal = "full" | "already_joined"

/** A request the server turned down. A fresh `state` always follows, so the screen can fall back to it. */
export type BoothDenied = {
  /** Increases for every denial, so the same reason twice in a row is still a new event. */
  id: number
  /** The request that was refused ('config', 'ready', ...). */
  for: string
  reason: BoothDeniedReason
}

/** The requests a person can make. The server decides what is allowed: otherwise `denied`. */
export type BoothActions = {
  /** Everyone: change layout, experience or frame colour. */
  setConfig: (patch: BoothConfigPatch) => void
  /** Everyone: I want to move on (or not any more). The group moves when all do. */
  setReady: (ready: boolean) => void
  /** Propose going back; the others vote. */
  propose: (step: BoothVoteStep, reason: BoothVoteReason) => void
  vote: (id: number, yes: boolean) => void
  /** Everyone, at the frame step: one request per sticker change. */
  addSticker: (sticker: Placement) => void
  updateSticker: (id: string, patch: BoothStickerPatch) => void
  removeSticker: (id: string) => void
  stickerToFront: (id: string) => void
  /** admin / partner: I will save this photo to the gallery. The first claim wins. */
  claimSave: () => void
  finishSave: () => void
  failSave: () => void
}

export type BoothSession = {
  /** The shared socket's status. */
  connection: SocketStatus
  /**
   * connecting: the socket is not open yet. joining: waiting for the server to answer.
   * joined: in the session. refused: the session is full, or this account is already in it
   * from another tab or device.
   */
  joinStatus: "connecting" | "joining" | "joined" | "refused"
  refusal: BoothRefusal | null
  /** This person's member id (the id of their socket connection). */
  me: number | null
  /** This person's entry in `state.members`. */
  self: BoothMember | null
  /** Everything the server knows. Null until joined. Never edit it: send a request instead. */
  state: BoothState | null
  /** The clock estimate has enough samples for the countdown to be trusted. */
  clockReady: boolean
  /** The server's clock, as far as it can be told. Place the shared timeline with it. */
  serverNow: () => number
  denied: BoothDenied | null
  actions: BoothActions
}

/**
 * Takes part in the shared photobooth session while the calling component is mounted: joins when
 * the socket opens, leaves on unmount (or when the socket drops, since the server removes a
 * dropped connection), keeps the server's state, and keeps the clock in sync.
 *
 * Use it once, through <BoothSessionProvider>, and read it with useBoothSessionContext().
 */
export function useBoothSession(enabled = true): BoothSession {
  const connection = useSocketConnection(enabled)
  const [clock] = useState(() => new ClockSync())

  const [me, setMe] = useState<number | null>(null)
  const [state, setState] = useState<BoothState | null>(null)
  const [refusal, setRefusal] = useState<BoothRefusal | null>(null)
  const [clockReady, setClockReady] = useState(false)
  const [denied, setDenied] = useState<BoothDenied | null>(null)

  useEffect(() => {
    if (!enabled || connection !== "open") return

    let deniedCount = 0

    // Subscribe before joining, so the first answer can't be missed.
    const unsubscribe = boothChannel.subscribe((message) => {
      switch (message.t) {
        case "joined":
          setMe(message.me)
          break
        case "refused":
          setRefusal(message.reason)
          break
        case "state":
          // Never go back to an older state, whatever order messages arrive in.
          setState((current) =>
            current && message.state.v < current.v ? current : message.state,
          )
          break
        case "sync":
          if (
            clock.addSample(message.c, message.s) &&
            clock.sampleCount >= SYNC_MIN_SAMPLES
          ) {
            setClockReady(true)
          }
          break
        case "denied":
          deniedCount += 1
          setDenied({
            id: deniedCount,
            for: message.for,
            reason: message.reason,
          })
          break
        default:
          // rtc and still messages belong to the preview and the photo exchange.
          break
      }
    })

    const ping = () =>
      boothChannel.send({ f: "booth", t: "sync", c: clock.now() })

    boothChannel.send({ f: "booth", t: "join" })
    ping()
    let pings = 1
    const burst = window.setInterval(() => {
      ping()
      pings += 1
      if (pings >= SYNC_BURST) window.clearInterval(burst)
    }, SYNC_BURST_INTERVAL_MS)
    const steady = window.setInterval(ping, SYNC_STEADY_INTERVAL_MS)

    return () => {
      unsubscribe()
      window.clearInterval(burst)
      window.clearInterval(steady)
      boothChannel.send({ f: "booth", t: "leave" })
      // A new connection is a new member, so nothing from this one carries over.
      clock.reset()
      setMe(null)
      setState(null)
      setRefusal(null)
      setClockReady(false)
      setDenied(null)
    }
  }, [enabled, connection, clock])

  const serverNow = useCallback(() => clock.serverNow(), [clock])

  const actions = useMemo<BoothActions>(() => {
    const send = (message: BoothClientMessage) => {
      boothChannel.send(message)
    }
    return {
      setConfig: (patch) => send({ f: "booth", t: "config", patch }),
      propose: (step, reason) => send({ f: "booth", t: "back", step, reason }),
      vote: (id, yes) => send({ f: "booth", t: "vote", id, yes }),
      setReady: (ready) => send({ f: "booth", t: "ready", ready }),
      addSticker: (sticker) => send({ f: "booth", t: "sticker-add", sticker }),
      updateSticker: (id, patch) =>
        send({ f: "booth", t: "sticker-update", id, patch }),
      removeSticker: (id) => send({ f: "booth", t: "sticker-remove", id }),
      stickerToFront: (id) => send({ f: "booth", t: "sticker-front", id }),
      claimSave: () => send({ f: "booth", t: "save-claim" }),
      finishSave: () => send({ f: "booth", t: "save-done" }),
      failSave: () => send({ f: "booth", t: "save-fail" }),
    }
  }, [])

  const self = state?.members.find((member) => member.id === me) ?? null
  const joinStatus: BoothSession["joinStatus"] = refusal
    ? "refused"
    : connection !== "open"
      ? "connecting"
      : state && self
        ? "joined"
        : "joining"

  return {
    connection,
    joinStatus,
    refusal,
    me,
    self,
    state,
    clockReady,
    serverNow,
    denied,
    actions,
  }
}

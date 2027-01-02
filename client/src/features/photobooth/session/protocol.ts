import type { Placement } from "#features/stickers"
import type { PhotoBackgroundMode } from "../types.ts"
import type {
  BoothConfig,
  BoothCursorPos,
  BoothDeniedReason,
  BoothFinal,
  BoothImageMime,
  BoothMember,
  BoothRole,
  BoothRound,
  BoothRtcSignal,
  BoothServerMessage,
  BoothState,
  BoothStep,
  BoothStillServerHeader,
  BoothVote,
} from "./types"

export const BOOTH_FEATURE = "booth" as const

// Inbound validation. Types vanish at runtime, so nothing from the socket is trusted.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value)

const isId = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 1

const isString = (value: unknown): value is string => typeof value === "string"

const MAX_NAME_LENGTH = 64
const BACKGROUND_MODES = new Set(["origin", "color", "local", "cloud"]);
const ROLES: readonly BoothRole[] = ["admin", "partner", "guest"]
const MIMES: readonly BoothImageMime[] = ["image/png", "image/webp", "image/jpeg"]
const REASONS: readonly BoothDeniedReason[] = [
  "not_member",
  "locked",
  "in_lobby",
  "bad_step",
  "no_layout",
  "no_round",
  "no_final",
  "cannot_save",
  "busy",
  "already_saved",
  "limit",
  "not_found",
]

function parseStep(value: unknown): BoothStep | null {
  return value === 1 || value === 2 || value === 3 || value === 4 ? value : null
}

function parseMember(value: unknown): BoothMember | null {
  if (!isRecord(value)) return null
  const { id, name, role, status, ready } = value
  const matchedRole = ROLES.find((candidate) => candidate === role)
  if (!isId(id) || !isString(name) || !matchedRole) return null
  if (status !== "active" && status !== "waiting") return null
  if (typeof ready !== "boolean") return null
  return {
    id,
    name: name.slice(0, MAX_NAME_LENGTH),
    role: matchedRole,
    status,
    ready,
  }
}

function parseBackgroundMode(value: unknown): PhotoBackgroundMode | null {
  if (!value || typeof value !== "object") return null
  const v = value as Record<string, unknown>

  if (typeof v.id !== "string" || v.id.length > 128) return null
  if (typeof v.label !== "string" || v.label.length > 64) return null
  if (typeof v.mode !== "string" || !BACKGROUND_MODES.has(v.mode)) return null
  if (v.imageUrl !== undefined && (typeof v.imageUrl !== "string" || v.imageUrl.length > 2048)) return null
  if (v.color !== undefined && (typeof v.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(v.color))) return null

  return {
    id: v.id,
    mode: v.mode as PhotoBackgroundMode["mode"],
    label: v.label,
    ...(v.imageUrl !== undefined && { imageUrl: v.imageUrl as string }),
    ...(v.color !== undefined && { color: v.color as string }),
  };
}

function parseConfig(value: unknown): BoothConfig | null {
  if (!isRecord(value)) return null
  const { layoutId, scene, intervalId, backgroundMode: rawBackgroundMode, filterId, frameColor, layerOrder } = value
  const backgroundMode = parseBackgroundMode(rawBackgroundMode)

  if (layoutId !== null && !isString(layoutId)) return null
  if (scene !== "one-scene" && scene !== "separate-cells") return null
  if (!isString(intervalId) || !isString(filterId)) return null
  if (!backgroundMode) return null
  if (!isString(frameColor) || !/^#[0-9a-f]{6}$/i.test(frameColor)) return null
  if (layerOrder !== undefined && (!Array.isArray(layerOrder) || !layerOrder.every(isId))) return null
  return {
    layoutId,
    scene,
    intervalId,
    backgroundMode,
    filterId,
    frameColor: frameColor.toLowerCase(),
    layerOrder: (layerOrder as number[] | undefined) ?? [],
  }
}

function parseRound(value: unknown): BoothRound | null {
  if (!isRecord(value)) return null
  const { status, shots, intervalMs, startAt, roster } = value
  if (status !== "running" && status !== "complete") return null
  if (!isNumber(shots) || !isNumber(intervalMs) || !isNumber(startAt)) return null
  if (!Array.isArray(roster) || !roster.every(isId)) return null
  return { status, shots, intervalMs, startAt, roster: roster as number[] }
}

function parseVote(value: unknown): BoothVote | null {
  if (!isRecord(value)) return null
  const { id, by, step, reason, yes, no, expiresAt } = value
  if (!isId(id) || !isId(by) || !isNumber(expiresAt)) return null
  if (step !== 1 && step !== 2 && step !== 3) return null
  if (reason !== "back" && reason !== "retake" && reason !== "new-round") return null
  if (!Array.isArray(yes) || !yes.every(isId)) return null
  if (!Array.isArray(no) || !no.every(isId)) return null
  return { id, by, step, reason, yes: yes as number[], no: no as number[], expiresAt }
}

function parseFinal(value: unknown): BoothFinal | null {
  if (!isRecord(value)) return null
  const { id, mime, size, save } = value
  const matchedMime = MIMES.find((candidate) => candidate === mime)
  if (!isId(id) || !matchedMime || !isNumber(size) || !isRecord(save)) return null
  const { status, by } = save
  if (status !== "none" && status !== "saving" && status !== "saved") return null
  if (by !== null && !isId(by)) return null
  return { id, mime: matchedMime, size, save: { status, by } }
}

function parseSticker(value: unknown): Placement | null {
  if (!isRecord(value)) return null
  const { id, source, stickerId, imageUrl, x, y, width, aspect, rotation } = value
  if (!isString(id) || !isString(stickerId) || !isString(imageUrl)) return null
  if (source !== "local" && source !== "cloud") return null
  // Only the app's own images end up in the canvas.
  const prefix =
    source === "local" ? "/images/stickers/" : "https://res.cloudinary.com/"
  if (!imageUrl.startsWith(prefix) || imageUrl.length > 2048) return null
  if (!isNumber(x) || !isNumber(y) || !isNumber(width)) return null
  if (!isNumber(aspect) || aspect <= 0 || !isNumber(rotation)) return null
  return { id, source, stickerId, imageUrl, x, y, width, aspect, rotation }
}

function parseState(value: unknown): BoothState | null {
  if (!isRecord(value)) return null
  const { v, phase, step, members, config, stickers, round, vote, final } = value
  if (!isNumber(v)) return null
  if (phase !== "lobby" && phase !== "flow") return null
  const parsedStep = parseStep(step)
  if (!parsedStep) return null
  if (!Array.isArray(members)) return null

  const parsedMembers = members.map(parseMember)
  if (parsedMembers.some((member) => member === null)) return null
  const parsedConfig = parseConfig(config)
  if (!parsedConfig) return null

  if (!Array.isArray(stickers)) return null
  const parsedStickers = stickers.map(parseSticker)
  if (parsedStickers.some((sticker) => sticker === null)) return null

  const parsedRound = round === null ? null : parseRound(round)
  if (round !== null && !parsedRound) return null
  const parsedVote = vote === null ? null : parseVote(vote)
  if (vote !== null && !parsedVote) return null
  const parsedFinal = final === null ? null : parseFinal(final)
  if (final !== null && !parsedFinal) return null

  return {
    v,
    phase,
    step: parsedStep,
    members: parsedMembers as BoothMember[],
    config: parsedConfig,
    stickers: parsedStickers as Placement[],
    round: parsedRound,
    vote: parsedVote,
    final: parsedFinal,
  }
}

function parseSignal(value: unknown): BoothRtcSignal | null {
  if (!isRecord(value)) return null
  if (value.kind === "description") {
    const { type, sdp } = value
    if (
      type !== "offer" &&
      type !== "answer" &&
      type !== "pranswer" &&
      type !== "rollback"
    ) {
      return null
    }
    if (sdp !== undefined && !isString(sdp)) return null
    return { kind: "description", type, sdp }
  }
  if (value.kind === "candidate") {
    const { candidate, sdpMid, sdpMLineIndex, usernameFragment } = value
    if (!isString(candidate)) return null
    return {
      kind: "candidate",
      candidate,
      sdpMid: isString(sdpMid) ? sdpMid : null,
      sdpMLineIndex: isNumber(sdpMLineIndex) ? sdpMLineIndex : null,
      usernameFragment: isString(usernameFragment) ? usernameFragment : null,
    }
  }
  return null
}

const ANCHOR_PATTERN = /^[a-z0-9_-]{1,32}$/i
const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

function parseCursorPos(value: unknown): BoothCursorPos | null {
  if (!isRecord(value)) return null
  const { a, x, y, fx, fy } = value
  if (!isNumber(fx) || !isNumber(fy)) return null
  if (a === null) return { a: null, fx: clamp01(fx), fy: clamp01(fy) }
  if (!isString(a) || !ANCHOR_PATTERN.test(a)) return null
  if (!isNumber(x) || !isNumber(y)) return null
  return { a, x: clamp01(x), y: clamp01(y), fx: clamp01(fx), fy: clamp01(fy) }
}

/** Returns the message if it is a well-formed booth message, otherwise null. */
export function parseBoothMessage(value: unknown): BoothServerMessage | null {
  if (!isRecord(value) || value.f !== BOOTH_FEATURE) return null

  switch (value.t) {
    case "joined":
      return isId(value.me)
        ? { f: BOOTH_FEATURE, t: "joined", me: value.me }
        : null
    case "refused":
      return value.reason === "full" || value.reason === "already_joined"
        ? { f: BOOTH_FEATURE, t: "refused", reason: value.reason }
        : null
    case "state": {
      const state = parseState(value.state)
      return state ? { f: BOOTH_FEATURE, t: "state", state } : null
    }
    case "sync":
      return isNumber(value.c) && isNumber(value.s)
        ? { f: BOOTH_FEATURE, t: "sync", c: value.c, s: value.s }
        : null
    case "denied": {
      const reason = REASONS.find((candidate) => candidate === value.reason)
      return isString(value.for) && reason
        ? { f: BOOTH_FEATURE, t: "denied", for: value.for, reason }
        : null
    }
    case "rtc": {
      const signal = parseSignal(value.signal)
      return isId(value.from) && signal
        ? { f: BOOTH_FEATURE, t: "rtc", from: value.from, signal }
        : null
    }
    case "still-ack":
      return isNumber(value.shot) && isId(value.by)
        ? { f: BOOTH_FEATURE, t: "still-ack", shot: value.shot, by: value.by }
        : null
    case "still-failed":
      return isNumber(value.shot)
        ? { f: BOOTH_FEATURE, t: "still-failed", shot: value.shot }
        : null
    case "cursor": {
      const pos = parseCursorPos(value.pos)
      return isId(value.id) && pos
        ? { f: BOOTH_FEATURE, t: "cursor", id: value.id, pos }
        : null
    }
    case "cursor-leave":
      return isId(value.id)
        ? { f: BOOTH_FEATURE, t: "cursor-leave", id: value.id }
        : null
    default:
      return null
  }
}

/** Returns the header if it is a well-formed still header, otherwise null. */
export function parseStillHeader(value: unknown): BoothStillServerHeader | null {
  if (!isRecord(value) || value.f !== BOOTH_FEATURE || value.t !== "still") {
    return null
  }
  const { from, shot, mime } = value
  if (!isId(from) || !Number.isInteger(shot) || (shot as number) < 0) return null
  if (mime !== "image/png" && mime !== "image/webp") return null
  return { f: BOOTH_FEATURE, t: "still", from, shot: shot as number, mime }
}

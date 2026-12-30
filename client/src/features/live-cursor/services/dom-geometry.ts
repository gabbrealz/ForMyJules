import { ANCHOR_ATTRIBUTE, ANCHORS } from "../anchors.ts"
import { ANCHOR_NAME_PATTERN } from "../constants.ts"
import type { CursorPos } from "../types.ts"
import { toFraction } from "../utils.ts"

// The only place that reads layout. Positions travel as fractions, so these two
// functions are what turn a pointer into fractions and fractions back into pixels.

function pageSize() {
  const root = document.documentElement
  return {
    width: Math.max(root.scrollWidth, 1),
    height: Math.max(root.scrollHeight, 1),
  }
}

/**
 * Controls in the group photobooth need no tagging: each is named after its label, which is the same
 * on every screen however the page wraps.
 */
const CONTROL_SCOPE = `[${ANCHOR_ATTRIBUTE}="${ANCHORS.boothStage}"]`
const CONTROLS = "button, input, label, [role=button], [role=radio]"
const CONTROL_PREFIX = "ctl-"
/** Pictures. They win over controls laid on top of them, like the sticker handles. */
const PICTURE_NAMES: string[] = [ANCHORS.boothCamera, ANCHORS.boothFrame]

function controlName(element: Element): string | null {
  const label = (
    element.getAttribute("aria-label") ||
    element.getAttribute("title") ||
    element.textContent
  )?.trim()
  if (!label) return null
  // A short hash, so any label fits the anchor name rules.
  let hash = 0
  for (let i = 0; i < label.length; i += 1) {
    hash = (Math.imul(hash, 31) + label.charCodeAt(i)) >>> 0
  }
  return CONTROL_PREFIX + hash.toString(36)
}

function findAnchor(name: string): Element | null {
  if (!name.startsWith(CONTROL_PREFIX)) {
    return document.querySelector(`[${ANCHOR_ATTRIBUTE}="${name}"]`)
  }
  const controls = document.querySelector(CONTROL_SCOPE)?.querySelectorAll(CONTROLS)
  return (
    Array.from(controls ?? []).find((el) => controlName(el) === name) ?? null
  )
}

/** The most precise thing under the pointer that other screens can find too. */
function anchorAt(clientX: number, clientY: number) {
  const top = document.elementFromPoint(clientX, clientY)
  const region = top?.closest(`[${ANCHOR_ATTRIBUTE}]`)
  if (!top || !region) return null

  // Look through overlays for a picture underneath, but never outside the region.
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    const inner = element.closest(`[${ANCHOR_ATTRIBUTE}]`)
    const name = inner?.getAttribute(ANCHOR_ATTRIBUTE)
    if (inner && name && PICTURE_NAMES.includes(name) && region.contains(inner)) {
      return { element: inner, name }
    }
  }

  const control = top.closest(CONTROLS)
  if (control?.closest(CONTROL_SCOPE)) {
    const name = controlName(control)
    if (name) return { element: control, name }
  }

  const name = region.getAttribute(ANCHOR_ATTRIBUTE)
  return name ? { element: region, name } : null
}

/** Box of the named anchor, or null if it's missing or hidden (e.g. `display: none` on mobile). */
function anchorRect(name: string): DOMRect | null {
  const element = findAnchor(name)
  if (!element) return null
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 ? rect : null
}

/** Pointer (viewport pixels) -> fractions within the closest anchor, plus page-level fallback fractions. */
export function measurePointer(clientX: number, clientY: number): CursorPos {
  const { width, height } = pageSize()
  const fx = toFraction((clientX + window.scrollX) / width)
  const fy = toFraction((clientY + window.scrollY) / height)

  const anchor = anchorAt(clientX, clientY)

  if (anchor && ANCHOR_NAME_PATTERN.test(anchor.name)) {
    const rect = anchor.element.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      return {
        a: anchor.name,
        x: toFraction((clientX - rect.left) / rect.width),
        y: toFraction((clientY - rect.top) / rect.height),
        fx,
        fy,
      }
    }
  }
  return { a: null, fx, fy }
}

/** Position from a peer (fractions) -> viewport pixels on this screen. Falls back to page-level when the anchor isn't here. */
export function resolveTarget(pos: CursorPos): { x: number; y: number } {
  if (pos.a !== null) {
    const rect = anchorRect(pos.a)
    if (rect) {
      return {
        x: rect.left + pos.x * rect.width,
        y: rect.top + pos.y * rect.height,
      }
    }
  }
  const { width, height } = pageSize()
  return {
    x: pos.fx * width - window.scrollX,
    y: pos.fy * height - window.scrollY,
  }
}

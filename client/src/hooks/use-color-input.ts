import { useState } from "react"

export const DEFAULT_FRAME_COLOR = "#ffffff"

export function useColorInput(defaultColor: string = DEFAULT_FRAME_COLOR) {
  const parseHex = (value: string): string | null => {
    const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())
    if (!match) return null
    let hex = match[1].toLowerCase()
    if (hex.length === 3) hex = [...hex].map((char) => char + char).join("")
    return `#${hex}`
  }

  const applyColor = (value: string) => {
    setColor(value)
    setHexInput(value.toUpperCase())
  }

  const handleHexChange = (value: string) => {
    setHexInput(value)
    const parsed = parseHex(value)
    if (parsed) setColor(parsed)
  }

  const [color, setColor] = useState(defaultColor)
  const [hexInput, setHexInput] = useState(defaultColor.toUpperCase())
  const isHexInvalid = parseHex(hexInput) === null

  return {
    color,
    setColor,
    hexInput,
    setHexInput,
    isHexInvalid,
    parseHex,
    applyColor,
    handleHexChange,
  }
}

'use client'

import { useEffect, useState } from 'react'

/** Mystery gift window: one Saudi calendar day, then restarts at next Riyadh midnight. */
export const GIFT_WINDOW_HOURS = 24
/** Shown gift value so customers see what they would miss. */
export const MULLEIN_GIFT_VALUE_ONE_SAR = 149
export const MULLEIN_GIFT_VALUE_TWO_SAR = 229

export function getMulleinGiftValueSar(giftCount?: number): number {
  return (giftCount ?? 0) >= 2 ? MULLEIN_GIFT_VALUE_TWO_SAR : MULLEIN_GIFT_VALUE_ONE_SAR
}
/** Saudi Arabia has no DST — always UTC+3. */
const RIYADH_OFFSET_MS = 3 * 60 * 60 * 1000

export type GiftCountdown = {
  totalMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
  isExpired: boolean
  deadline: Date
  /** Short Arabic date label for the current gift day end, e.g. "16 ديسمبر" */
  deadlineLabel: string
}

const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
]

function getRiyadhParts(now = new Date()) {
  const shifted = new Date(now.getTime() + RIYADH_OFFSET_MS)
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  }
}

function formatDeadlineLabel(deadline: Date): string {
  const parts = getRiyadhParts(new Date(deadline.getTime() - 1000))
  return `${parts.day} ${ARABIC_MONTHS[parts.month]}`
}

function buildCountdown(deadline: Date, nowMs = Date.now()): GiftCountdown {
  const totalMs = Math.max(0, deadline.getTime() - nowMs)
  const totalSeconds = Math.floor(totalMs / 1000)
  const days = Math.floor(totalSeconds / 86400)
  const hours = Math.floor((totalSeconds % 86400) / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return {
    totalMs,
    days,
    hours,
    minutes,
    seconds,
    isExpired: totalMs <= 0,
    deadline,
    deadlineLabel: formatDeadlineLabel(deadline),
  }
}

/**
 * End of the current Saudi Arabia calendar day (next midnight Asia/Riyadh).
 * When that hits, the next tick starts a fresh 24h window automatically.
 */
export function getMulleinGiftDeadline(now = new Date()): Date {
  const { year, month, day } = getRiyadhParts(now)
  const nextMidnightUtcMs = Date.UTC(year, month, day + 1, 0, 0, 0) - RIYADH_OFFSET_MS
  // Exact midnight: jump to the following day's end so the timer shows a full 24h again.
  if (nextMidnightUtcMs <= now.getTime()) {
    return new Date(Date.UTC(year, month, day + 2, 0, 0, 0) - RIYADH_OFFSET_MS)
  }
  return new Date(nextMidnightUtcMs)
}

export function getMulleinGiftCountdown(now = new Date()): GiftCountdown {
  return buildCountdown(getMulleinGiftDeadline(now), now.getTime())
}

export function useMulleinGiftCountdown(): GiftCountdown {
  const [countdown, setCountdown] = useState<GiftCountdown>(() =>
    getMulleinGiftCountdown(),
  )

  useEffect(() => {
    const tick = () => setCountdown(getMulleinGiftCountdown(new Date()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  return countdown
}

export function pad2(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0')
}

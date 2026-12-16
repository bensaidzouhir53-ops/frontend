'use client'

import { useEffect, useState } from 'react'

/** Mystery gift with mullein drops stays available for 3 days per visitor. */
export const GIFT_WINDOW_DAYS = 3
export const GIFT_WINDOW_MS = GIFT_WINDOW_DAYS * 24 * 60 * 60 * 1000
const GIFT_DEADLINE_STORAGE_KEY = 'nasama_mullein_gift_deadline_v1'

export type GiftCountdown = {
  totalMs: number
  days: number
  hours: number
  minutes: number
  seconds: number
  isExpired: boolean
  deadline: Date
  /** Short Arabic date label, e.g. "16 ديسمبر" */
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

function riyadhNow(): Date {
  return new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Riyadh' }))
}

function formatDeadlineLabel(deadline: Date): string {
  const riyadh = new Date(deadline.toLocaleString('en-US', { timeZone: 'Asia/Riyadh' }))
  return `${riyadh.getDate()} ${ARABIC_MONTHS[riyadh.getMonth()]}`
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

/** Stable 3-day deadline per browser so the timer does not reset on every refresh. */
export function getMulleinGiftDeadline(now = new Date()): Date {
  if (typeof window === 'undefined') {
    return new Date(now.getTime() + GIFT_WINDOW_MS)
  }

  try {
    const raw = localStorage.getItem(GIFT_DEADLINE_STORAGE_KEY)
    if (raw) {
      const existing = new Date(raw)
      if (!Number.isNaN(existing.getTime()) && existing.getTime() > now.getTime()) {
        return existing
      }
    }
  } catch {
    // localStorage unavailable
  }

  const deadline = new Date(now.getTime() + GIFT_WINDOW_MS)
  try {
    localStorage.setItem(GIFT_DEADLINE_STORAGE_KEY, deadline.toISOString())
  } catch {
    // localStorage unavailable
  }
  return deadline
}

export function getMulleinGiftCountdown(now = new Date()): GiftCountdown {
  return buildCountdown(getMulleinGiftDeadline(now), now.getTime())
}

export function useMulleinGiftCountdown(): GiftCountdown {
  const [countdown, setCountdown] = useState<GiftCountdown>(() =>
    buildCountdown(new Date(Date.now() + GIFT_WINDOW_MS)),
  )

  useEffect(() => {
    const tick = () => setCountdown(getMulleinGiftCountdown(riyadhNow()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [])

  return countdown
}

export function pad2(value: number): string {
  return String(Math.max(0, value)).padStart(2, '0')
}

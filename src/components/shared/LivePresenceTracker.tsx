'use client'

import { useEffect } from 'react'

const VISITOR_KEY = 'nasama_visitor_id'
const SESSION_KEY = 'nasama_session_id'
const HEARTBEAT_MS = 10_000

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function getStoredId(storage: Storage, key: string): string {
  const existing = storage.getItem(key)
  if (existing) return existing
  const value = randomId()
  storage.setItem(key, value)
  return value
}

function isStorefrontPath(path: string): boolean {
  return (
    !path.startsWith('/admin') &&
    !path.startsWith('/redirectmonster') &&
    !path.startsWith('/ads/')
  )
}

function sendPresence(action: 'heartbeat' | 'leave'): void {
  if (typeof window === 'undefined') return
  if (!isStorefrontPath(window.location.pathname)) return

  try {
    const payload = JSON.stringify({
      visitor_id: getStoredId(window.localStorage, VISITOR_KEY),
      session_id: getStoredId(window.sessionStorage, SESSION_KEY),
      page_url: window.location.href,
      action,
    })

    if (action === 'leave' && navigator.sendBeacon) {
      navigator.sendBeacon(
        '/api/tracking/presence',
        new Blob([payload], { type: 'application/json' }),
      )
      return
    }

    void fetch('/api/tracking/presence', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    })
  } catch {
    // Presence is best-effort and must never break the storefront.
  }
}

/** Keep this tab in the live-visitor count only while it is open and visible. */
export default function LivePresenceTracker() {
  useEffect(() => {
    if (!isStorefrontPath(window.location.pathname)) return

    let heartbeatId = 0

    const startHeartbeat = () => {
      window.clearInterval(heartbeatId)
      sendPresence('heartbeat')
      heartbeatId = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          sendPresence('heartbeat')
        }
      }, HEARTBEAT_MS)
    }

    const stopAndLeave = () => {
      window.clearInterval(heartbeatId)
      sendPresence('leave')
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        startHeartbeat()
      } else {
        stopAndLeave()
      }
    }

    const onPageHide = () => {
      stopAndLeave()
    }

    if (document.visibilityState === 'visible') {
      startHeartbeat()
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)

    return () => {
      window.clearInterval(heartbeatId)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      sendPresence('leave')
    }
  }, [])

  return null
}

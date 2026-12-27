import { NextResponse } from 'next/server'
import { getBackendCandidates } from '@/lib/orders.server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  let payload: Record<string, unknown>

  try {
    payload = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: false }, { status: 202 })
  }

  for (const baseUrl of getBackendCandidates()) {
    try {
      const response = await fetch(`${baseUrl}/api/tracking/presence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: AbortSignal.timeout(4_000),
      })

      if (response.ok) {
        const body = await response.json().catch(() => ({ ok: true }))
        return NextResponse.json(body, { status: 202 })
      }

      return NextResponse.json({ ok: false }, { status: 202 })
    } catch (error) {
      console.error(`[presence] Backend unreachable at ${baseUrl}:`, error)
    }
  }

  return NextResponse.json({ ok: false }, { status: 202 })
}

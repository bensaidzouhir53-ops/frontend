'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useCartStore } from '@/store/cartStore'
import { readStoredOrder } from '@/lib/orderStorage'
import { clearPendingUpsell, readPendingUpsell, UPSELL_DELAY_MS } from '@/lib/upsell'

function orderAlreadyHasUpsell(): boolean {
  try {
    return Boolean(readStoredOrder()?.upsell_item)
  } catch {
    return false
  }
}

function hasPendingOrder(): boolean {
  try {
    return Boolean(readStoredOrder()?.order_id)
  } catch {
    return false
  }
}

/** Shows the upsell popup 15 seconds after the customer lands on thank-you. */
export default function UpsellDelayedTrigger() {
  const pathname = usePathname()
  const openUpsell = useCartStore((state) => state.openUpsell)
  const pendingUpsell = useCartStore((state) => state.pendingUpsell)
  const isUpsellOpen = useCartStore((state) => state.isUpsellOpen)
  const scheduleUpsell = useCartStore((state) => state.scheduleUpsell)

  useEffect(() => {
    if (isUpsellOpen || orderAlreadyHasUpsell() || !hasPendingOrder()) return

    const stored = pendingUpsell ?? readPendingUpsell()
    if (!stored) return

    if (!pendingUpsell) {
      scheduleUpsell(stored)
    }

    // Wait 15 seconds then show the upsell popup
    const timer = setTimeout(() => {
      // Re-check in case the order was updated or modal already open
      if (!orderAlreadyHasUpsell()) {
        openUpsell(stored)
      } else {
        clearPendingUpsell()
      }
    }, UPSELL_DELAY_MS)

    return () => clearTimeout(timer)
  }, [pathname, pendingUpsell, isUpsellOpen, openUpsell, scheduleUpsell])

  return null
}

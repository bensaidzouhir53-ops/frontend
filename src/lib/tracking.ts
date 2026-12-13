/**
 * Deferred pixel tracking for Meta, TikTok, and Snapchat.
 * Track functions are safe to call before pixels have loaded — events are queued and flushed on init.
 */

import {
  DEFAULT_META_PIXEL_ID,
  EXTRA_META_PIXEL_ID,
  filterMetaPixelIds,
} from '@/lib/meta-pixel'

/** The only Meta pixels this store may fire. Each ID gets its own trackSingle copy. */
const STORE_META_PIXEL_IDS = [DEFAULT_META_PIXEL_ID, EXTRA_META_PIXEL_ID] as const

export interface AttributionData {
  fbclid?: string
  ttclid?: string
  sc_click_id?: string
  _fbp?: string
  _fbc?: string
  _ttp?: string
  _scid?: string
  landing_page?: string
  utm?: {
    source: string
    medium: string
    campaign: string
    content: string
    term: string
  }
}

export interface TikTokContent {
  content_id: string
  content_name?: string
  content_type?: string
  quantity?: number
  price?: number
}

export interface TrackingProps {
  value?: number
  currency?: string
  content_ids?: string[]
  content_type?: string
  event_id?: string
  order_id?: string
  contents?: TikTokContent[]
  phone?: string
}

// ---------------------------------------------------------------------------
// Window type augmentation — type-safe access to pixel globals
// ---------------------------------------------------------------------------
declare global {
  interface Window {
    fbq?: {
      (...args: unknown[]): void
      callMethod?: (...args: unknown[]) => void
      queue?: unknown[]
      loaded?: boolean
      version?: string
      push?: (...args: unknown[]) => void
    }
    _fbq?: Window['fbq']
    ttq?: {
      load?: (id: string) => void
      page?: () => void
      identify?: (payload: Record<string, string>) => void
      track?: (
        event: string,
        params?: Record<string, unknown>,
        options?: { event_id?: string },
      ) => void
      push?: (...args: unknown[]) => void
      [key: string]: unknown
    }
    snaptr?: ((
      action: string,
      event?: string,
      params?: Record<string, unknown>,
    ) => void) & {
      queue?: unknown[]
      handleRequest?: (...args: unknown[]) => void
    }
    TiktokAnalyticsObject?: string
    __nasamaSnapReady?: boolean
    __nasamaSnapInitStarted?: boolean
    __nasamaSnapPageViewTracked?: boolean
    __nasamaSyncSnapReady?: () => void
    /** Set by PixelScripts' inline bootstrap once it has loaded/init'd ttq — tracking.ts
     *  must not load/init it again or TikTok counts every browser event twice. */
    __nasamaTtqReady?: boolean
    __nasamaTtqInitStarted?: boolean
    __nasamaSyncTtqReady?: () => void
    __nasamaMetaReady?: boolean
    __nasamaSyncMetaReady?: () => void
    __nasamaInitializedPixelIds?: string[]
    __nasamaActiveMetaPixelId?: string
    __nasamaPageViewTracked?: boolean
    /** Set from layout when backend CAPI handles Meta Purchase — skip browser duplicate. */
    __nasamaCapiEnabled?: boolean
    /** Set from layout when backend TikTok CAPI handles Purchase — skip browser PlaceAnOrder. */
    __nasamaTikTokCapiEnabled?: boolean
  }
}

// ---------------------------------------------------------------------------
// Internal event queues (flushed when each pixel is initialised)
// ---------------------------------------------------------------------------
type FbqEntry = [string, string, Record<string, unknown>?, string?]
type TtqEntry = [string, Record<string, unknown>?, string?, string?]
type SnapEntry = [string, string?, Record<string, unknown>?]

const _metaQueue: FbqEntry[] = []
const _metaSentKeys = new Set<string>()
const META_PURCHASE_KEYS_STORAGE = 'nasama_meta_purchase_keys'

function rememberMetaKey(key: string): void {
  _metaSentKeys.add(key)
  try {
    const raw = sessionStorage.getItem(META_PURCHASE_KEYS_STORAGE)
    const keys = raw ? (JSON.parse(raw) as string[]) : []
    if (!keys.includes(key)) {
      keys.push(key)
      sessionStorage.setItem(META_PURCHASE_KEYS_STORAGE, JSON.stringify(keys))
    }
  } catch {
    // sessionStorage unavailable
  }
}

function hasMetaKey(key: string): boolean {
  if (_metaSentKeys.has(key)) return true
  try {
    const raw = sessionStorage.getItem(META_PURCHASE_KEYS_STORAGE)
    const keys = raw ? (JSON.parse(raw) as string[]) : []
    if (keys.includes(key)) {
      _metaSentKeys.add(key)
      return true
    }
  } catch {
    // ignore
  }
  return false
}
const _ttqQueue: TtqEntry[] = []
const _ttqSentKeys = new Set<string>()
const _ttqInflightKeys = new Set<string>()
const _snapQueue: SnapEntry[] = []
let _metaReady = false
let _metaPageViewTracked = false
const _metaInitializedIds = new Set<string>()
let _ttqReady = false
let _snapReady = false
let _capiEnabled = false
let _tiktokCapiEnabled = false

export function setCapiEnabled(enabled: boolean): void {
  _capiEnabled = enabled
  if (typeof window !== 'undefined') {
    window.__nasamaCapiEnabled = enabled
  }
}

export function setTikTokCapiEnabled(enabled: boolean): void {
  _tiktokCapiEnabled = enabled
  if (typeof window !== 'undefined') {
    window.__nasamaTikTokCapiEnabled = enabled
  }
}

function getMetaPixelRegistry(): string[] {
  if (typeof window === 'undefined') return []
  if (!window.__nasamaInitializedPixelIds) {
    window.__nasamaInitializedPixelIds = []
  }
  return window.__nasamaInitializedPixelIds
}

/** Called by MetaPixel after init — enables trackSingle routing for all pixels. */
export function registerMetaPixelIds(ids: string[]): void {
  const registry = getMetaPixelRegistry()
  for (const id of ids) {
    if (!registry.includes(id)) registry.push(id)
    _metaInitializedIds.add(id)
  }
  _metaReady = true
  flushMetaQueue()
}

function metaTrackKeys(
  event: string,
  eventId?: string,
  params?: Record<string, unknown>,
): string[] {
  if (event !== 'Purchase') return []
  const keys: string[] = []
  if (eventId) keys.push(`Purchase:event:${eventId}`)
  const orderId = typeof params?.order_id === 'string' ? params.order_id : ''
  if (orderId) keys.push(`Purchase:order:${orderId}`)
  return keys
}

function fireFbqTrack(
  event: string,
  params?: Record<string, unknown>,
  eventId?: string,
): boolean {
  if (typeof window === 'undefined' || !window.fbq) return false

  const dedupeKeys = metaTrackKeys(event, eventId, params)
  if (dedupeKeys.some((key) => hasMetaKey(key))) return true
  for (const key of dedupeKeys) rememberMetaKey(key)

  const options = eventId ? { eventID: eventId } : undefined

  // Fire each store pixel on its own. Never fbq('track') — that broadcasts to
  // every initialized pixel and makes 1435851508750967 pick up 576636091443534.
  const allPixels = [...STORE_META_PIXEL_IDS]
  for (const id of allPixels) {
    disableMetaAutoConfig(id)
    initMetaPixelId(id)
  }

  for (const id of allPixels) {
    if (options) {
      window.fbq('trackSingle', id, event, params, options)
    } else {
      window.fbq('trackSingle', id, event, params)
    }
  }
  return true
}

function disableMetaAutoConfig(id: string): void {
  // Meta Automatic Events can invent extra Purchases from the order button
  // and thank-you page. Turn that off before init so only our store events count.
  window.fbq?.('set', 'autoConfig', false, id)
}

function initMetaPixelId(id: string): void {
  if (!STORE_META_PIXEL_IDS.includes(id as (typeof STORE_META_PIXEL_IDS)[number])) {
    return
  }
  const registry = getMetaPixelRegistry()
  if (registry.includes(id) || _metaInitializedIds.has(id)) return
  disableMetaAutoConfig(id)
  window.fbq?.('init', id)
  registry.push(id)
  _metaInitializedIds.add(id)
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

export function generateEventId(): string {
  return crypto.randomUUID()
}

const FIRST_LANDING_KEY = 'nasama_first_landing_url'

/** Persist the first page URL (with query params) for the visitor's lifetime. */
export function saveFirstLandingUrl(): void {
  if (typeof window === 'undefined') return
  const path = window.location.pathname
  if (
    path.startsWith('/admin') ||
    path.startsWith('/redirectmonster') ||
    path.startsWith('/ads/')
  ) {
    return
  }

  try {
    if (!localStorage.getItem(FIRST_LANDING_KEY)) {
      localStorage.setItem(FIRST_LANDING_KEY, window.location.href)
    }
  } catch {
    // localStorage unavailable (private browsing, etc.)
  }
}

function getFirstLandingUrl(): string | undefined {
  if (typeof window === 'undefined') return undefined

  try {
    return localStorage.getItem(FIRST_LANDING_KEY) ?? undefined
  } catch {
    return undefined
  }
}

function utmFromUrl(url: string): NonNullable<AttributionData['utm']> {
  const empty = { source: '', medium: '', campaign: '', content: '', term: '' }
  try {
    const params = new URL(url).searchParams
    return {
      source: params.get('utm_source') ?? '',
      medium: params.get('utm_medium') ?? '',
      campaign: params.get('utm_campaign') ?? '',
      content: params.get('utm_content') ?? '',
      term: params.get('utm_term') ?? '',
    }
  } catch {
    return empty
  }
}

/** Meta click ID cookie format — required for CAPI match quality. */
export function buildFbcFromFbclid(fbclid: string): string {
  const id = fbclid.trim()
  if (id.startsWith('fb.')) return id
  return `fb.1.${Date.now()}.${id}`
}

const SC_CLICK_STORAGE_KEY = 'nasama_sccid'

function snapClickIdFromParams(params: URLSearchParams): string | undefined {
  return (
    params.get('ScCid') ||
    params.get('sccid') ||
    params.get('sc_click_id') ||
    undefined
  )
}

function persistSnapClickId(value: string | undefined): string | undefined {
  if (value) {
    try {
      sessionStorage.setItem(SC_CLICK_STORAGE_KEY, value)
    } catch {
      // ignore storage failures
    }
    return value
  }
  try {
    return sessionStorage.getItem(SC_CLICK_STORAGE_KEY) || undefined
  } catch {
    return undefined
  }
}

function clickIdsFromUrl(url: string): Pick<
  AttributionData,
  'fbclid' | 'ttclid' | 'sc_click_id'
> {
  try {
    const params = new URL(url).searchParams
    return {
      fbclid: params.get('fbclid') ?? undefined,
      ttclid: params.get('ttclid') ?? undefined,
      sc_click_id: persistSnapClickId(snapClickIdFromParams(params)),
    }
  } catch {
    return {}
  }
}

export function captureAttribution(): AttributionData {
  if (typeof window === 'undefined') return {}

  saveFirstLandingUrl()

  const firstLanding = getFirstLandingUrl()
  const attributionUrl = firstLanding ?? window.location.href
  const params = new URL(firstLanding ?? window.location.href).searchParams

  const getCookie = (name: string): string | undefined => {
    const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`))
    return match ? decodeURIComponent(match[2]) : undefined
  }

  const clickIds = firstLanding
    ? clickIdsFromUrl(firstLanding)
    : {
        fbclid: params.get('fbclid') ?? undefined,
        ttclid: params.get('ttclid') ?? undefined,
        sc_click_id: persistSnapClickId(snapClickIdFromParams(params)),
      }

  let fbc = getCookie('_fbc')
  if (!fbc && clickIds.fbclid) {
    fbc = buildFbcFromFbclid(clickIds.fbclid)
    try {
      document.cookie = `_fbc=${encodeURIComponent(fbc)}; path=/; max-age=7776000; SameSite=Lax`
    } catch {
      // ignore cookie write failures
    }
  }

  return {
    ...clickIds,
    _fbp: getCookie('_fbp'),
    _fbc: fbc,
    _ttp: getCookie('_ttp'),
    _scid: getCookie('_scid'),
    landing_page: attributionUrl,
    utm: firstLanding
      ? utmFromUrl(firstLanding)
      : {
          source: params.get('utm_source') ?? '',
          medium: params.get('utm_medium') ?? '',
          campaign: params.get('utm_campaign') ?? '',
          content: params.get('utm_content') ?? '',
          term: params.get('utm_term') ?? '',
        },
  }
}

// ---------------------------------------------------------------------------
// Pixel loaders
// ---------------------------------------------------------------------------

function isValidPixelId(value: string | null | undefined): value is string {
  if (!value) return false
  const id = value.trim()
  if (!id) return false
  const lower = id.toLowerCase()
  if (lower === 'your_id' || lower === 'your_token' || lower.startsWith('your_')) {
    return false
  }
  return /^[A-Za-z0-9_-]+$/.test(id)
}

function flushMetaQueue(): void {
  _metaQueue.forEach(([action, event, params, eventId]) => {
    if (action === 'track' || action === 'trackEach') {
      fireFbqTrack(event, params, eventId)
    } else {
      window.fbq?.(action, event, params)
    }
  })
  _metaQueue.length = 0
}

/** Sync with PixelScripts when it inits fbq before tracking.ts sets _metaReady. */
export function syncMetaReadyState(): void {
  if (typeof window === 'undefined' || !window.fbq) return
  if (!window.fbq.callMethod) return
    if (!_metaReady) {
    _metaReady = true
    window.__nasamaMetaReady = true
    if (window.__nasamaPageViewTracked) _metaPageViewTracked = true
    registerMetaPixelIds(getMetaPixelRegistry())
    flushMetaQueue()
  }
}

if (typeof window !== 'undefined') {
  window.__nasamaSyncMetaReady = syncMetaReadyState
}

function ensureMetaPixelScript(onReady: () => void): void {
  if (typeof window === 'undefined') return

  if (window.fbq) {
    onReady()
    return
  }

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) {
      fbq.callMethod(...args)
    } else {
      fbq.queue!.push(args)
    }
  } as NonNullable<Window['fbq']>

  fbq.push = fbq
  fbq.loaded = true
  fbq.version = '2.0'
  fbq.queue = []
  window.fbq = fbq
  window._fbq = fbq

  const script = document.createElement('script')
  script.async = true
  script.src = 'https://connect.facebook.net/en_US/fbevents.js'
  script.onload = onReady
  document.head.appendChild(script)
}

function loadMetaPixels(pixelIds: string[]): void {
  const ids = pixelIds.filter((id) => isValidPixelId(id))
  if (!ids.length || typeof window === 'undefined') return

  const initAll = () => {
    for (const id of ids) {
      initMetaPixelId(id)
    }
    if (!_metaPageViewTracked && !window.__nasamaMetaReady && !window.__nasamaPageViewTracked) {
      for (const id of ids) {
        window.fbq?.('trackSingle', id, 'PageView')
      }
      _metaPageViewTracked = true
      window.__nasamaPageViewTracked = true
    } else if (window.__nasamaMetaReady || window.__nasamaPageViewTracked) {
      _metaPageViewTracked = true
    }
    _metaReady = true
    flushMetaQueue()
  }

  if (window.fbq) {
    initAll()
    return
  }

  ensureMetaPixelScript(initAll)
}

function loadMetaPixel(pixelId: string): void {
  loadMetaPixels([pixelId])
}

function loadTikTokPixel(_pixelId: string): void {
  // TikTokHeadScripts in layout <head> owns a single ttq.load()/events.js — never init here.
  syncTtqReadyState()
}

function flushSnapQueue(): void {
  if (typeof window === 'undefined' || typeof window.snaptr !== 'function') return
  _snapQueue.forEach(([action, event, params]) => {
    window.snaptr?.(action, event, params)
  })
  _snapQueue.length = 0
}

/** Sync with SnapHeadScripts when it inits snaptr before tracking.ts sets _snapReady. */
export function syncSnapReadyState(): void {
  if (typeof window === 'undefined' || typeof window.snaptr !== 'function') return
  if (!_snapReady) {
    _snapReady = true
    window.__nasamaSnapReady = true
  }
  flushSnapQueue()
}

if (typeof window !== 'undefined') {
  window.__nasamaSyncSnapReady = syncSnapReadyState
}

function loadSnapPixel(pixelId: string): void {
  if (!pixelId || typeof window === 'undefined') return

  if (window.snaptr) {
    syncSnapReadyState()
    return
  }

  window.__nasamaSnapInitStarted = true
  type SnaptrFn = NonNullable<Window['snaptr']>
  const queued: unknown[][] = []
  const snaptrFn: SnaptrFn = Object.assign(
    (action: string, event?: string, params?: Record<string, unknown>) => {
      const live = window.snaptr as SnaptrFn | undefined
      if (live?.handleRequest) {
        live.handleRequest(action, event, params)
        return
      }
      queued.push([action, event, params])
    },
    { queue: queued },
  )
  window.snaptr = snaptrFn

  const script = document.createElement('script')
  script.async = true
  script.src = 'https://sc-static.net/scevent.min.js'
  script.onload = () => {
    window.__nasamaSnapReady = true
    syncSnapReadyState()
  }
  document.head.appendChild(script)

  snaptrFn('init', pixelId)
  if (!window.__nasamaSnapPageViewTracked) {
    snaptrFn('track', 'PAGE_VIEW')
    window.__nasamaSnapPageViewTracked = true
  }
  syncSnapReadyState()
}

// ---------------------------------------------------------------------------
// Pixel config — backend env (Easypanel) with optional NEXT_PUBLIC fallback
// ---------------------------------------------------------------------------

interface PixelConfig {
  enabled: boolean
  meta_pixel_id: string
  meta_pixel_ids: string[]
  tiktok_pixel_id: string
  snap_pixel_id: string
  capi_enabled: boolean
  tiktok_capi_enabled: boolean
}

function collectMetaIdsFromEnv(): string[] {
  const ids: string[] = []
  for (const raw of [
    process.env.NEXT_PUBLIC_META_PIXEL_ID,
    process.env.NEXT_PUBLIC_META_PIXEL_ID_2,
  ]) {
    if (!isValidPixelId(raw)) continue
    const trimmed = raw.trim()
    if (!ids.includes(trimmed)) ids.push(trimmed)
  }
  return filterMetaPixelIds(ids)
}

function configFromEnv(): PixelConfig | null {
  if (process.env.NEXT_PUBLIC_ENABLE_PIXELS !== 'true') return null

  const metaIds = collectMetaIdsFromEnv()
  const tiktok = process.env.NEXT_PUBLIC_TIKTOK_PIXEL_ID?.trim() ?? ''
  const snap = process.env.NEXT_PUBLIC_SNAP_PIXEL_ID?.trim() ?? ''
  if (!metaIds.length && !tiktok && !snap) return null

  return {
    enabled: true,
    meta_pixel_id: metaIds[0] ?? '',
    meta_pixel_ids: metaIds,
    tiktok_pixel_id: tiktok,
    snap_pixel_id: snap,
    capi_enabled: false,
    tiktok_capi_enabled: false,
  }
}

function parsePixelConfigResponse(data: {
  enabled?: boolean
  meta_pixel_id?: string | null
  meta_pixel_ids?: string[] | null
  tiktok_pixel_id?: string | null
  snap_pixel_id?: string | null
  capi_enabled?: boolean
  tiktok_capi_enabled?: boolean
}): PixelConfig | null {
  if (!data.enabled) return null

  const metaIds: string[] = []
  const addMeta = (value: string | null | undefined) => {
    if (isValidPixelId(value)) {
      const trimmed = value.trim()
      if (!metaIds.includes(trimmed)) metaIds.push(trimmed)
    }
  }
  addMeta(data.meta_pixel_id)
  for (const id of data.meta_pixel_ids ?? []) addMeta(id)

  const tiktok = isValidPixelId(data.tiktok_pixel_id) ? data.tiktok_pixel_id!.trim() : ''
  const snap = isValidPixelId(data.snap_pixel_id) ? data.snap_pixel_id!.trim() : ''
  if (!metaIds.length && !tiktok && !snap) return null

  return {
    enabled: true,
    meta_pixel_id: metaIds[0] ?? '',
    meta_pixel_ids: metaIds,
    tiktok_pixel_id: tiktok,
    snap_pixel_id: snap,
    capi_enabled: Boolean(data.capi_enabled),
    tiktok_capi_enabled: Boolean(data.tiktok_capi_enabled),
  }
}

async function fetchFromUrl(url: string): Promise<PixelConfig | null> {
  const res = await fetch(url, { cache: 'no-store' })
  if (!res.ok) return null
  return parsePixelConfigResponse(
    (await res.json()) as Parameters<typeof parsePixelConfigResponse>[0],
  )
}

async function fetchPixelConfig(): Promise<PixelConfig | null> {
  const urls = ['/api/tracking/config']
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, '')
  if (apiBase) {
    urls.push(`${apiBase}/api/tracking/config`)
  }

  for (const url of urls) {
    try {
      const config = await fetchFromUrl(url)
      if (config) return config
    } catch {
      // try next source
    }
  }
  return null
}

function applyPixelConfig(config: PixelConfig): void {
  setCapiEnabled(Boolean(config.capi_enabled))
  setTikTokCapiEnabled(Boolean(config.tiktok_capi_enabled))

  const metaIds = filterMetaPixelIds(
    config.meta_pixel_ids.length > 0
      ? config.meta_pixel_ids
      : isValidPixelId(config.meta_pixel_id)
        ? [config.meta_pixel_id.trim()]
        : [],
  )
  if (metaIds.length > 0) {
    loadMetaPixels(metaIds)
    registerMetaPixelIds(metaIds)
  }

  const tiktok = config.tiktok_pixel_id?.trim()
  const snap = isValidPixelId(config.snap_pixel_id)
    ? config.snap_pixel_id.trim()
    : '700c360f-b027-411e-8fbd-47ff5e4e91b7'
  if (tiktok) loadTikTokPixel(tiktok)
  if (snap) loadSnapPixel(snap)
  syncMetaReadyState()
}

export interface ServerPixelConfigInput {
  enabled: boolean
  meta_pixel_id: string | null
  meta_pixel_ids?: string[]
  tiktok_pixel_id: string | null
  snap_pixel_id: string | null
  capi_enabled?: boolean
  tiktok_capi_enabled?: boolean
}

/** Called from layout — pixels may already be injected via PixelScripts. */
export function initPixelsFromServerConfig(config: ServerPixelConfigInput): void {
  if (typeof window === 'undefined') return

  setCapiEnabled(Boolean(config.capi_enabled))
  setTikTokCapiEnabled(Boolean(config.tiktok_capi_enabled))

  const metaIds =
    config.meta_pixel_ids && config.meta_pixel_ids.length > 0
      ? config.meta_pixel_ids.filter((id) => isValidPixelId(id))
      : isValidPixelId(config.meta_pixel_id)
        ? [config.meta_pixel_id.trim()]
        : []

  if (!config.enabled && metaIds.length === 0) return
  const tiktok = isValidPixelId(config.tiktok_pixel_id)
    ? config.tiktok_pixel_id.trim()
    : null
  const snap = isValidPixelId(config.snap_pixel_id)
    ? config.snap_pixel_id.trim()
    : '700c360f-b027-411e-8fbd-47ff5e4e91b7'

  applyPixelConfig({
    enabled: true,
    meta_pixel_id: metaIds[0] ?? '',
    meta_pixel_ids: metaIds,
    tiktok_pixel_id: tiktok ?? '',
    snap_pixel_id: snap ?? '',
    capi_enabled: Boolean(config.capi_enabled),
    tiktok_capi_enabled: Boolean(config.tiktok_capi_enabled),
  })
}

// ---------------------------------------------------------------------------
// Public API: initialise all enabled pixels (deferred)
// ---------------------------------------------------------------------------

export async function initPixels(): Promise<void> {
  if (typeof window === 'undefined') return

  const load = async () => {
    const config = (await fetchPixelConfig()) ?? configFromEnv()
    if (!config?.enabled) return
    applyPixelConfig(config)
  }

  const schedule =
    typeof window !== 'undefined' && 'requestIdleCallback' in window
      ? (fn: () => void) => window.requestIdleCallback(fn, { timeout: 3000 })
      : (fn: () => void) => setTimeout(fn, 1000)

  schedule(() => {
    void load()
  })
}

// ---------------------------------------------------------------------------
// Safe track helpers — queue events if pixel not yet loaded
// ---------------------------------------------------------------------------

function metaEventParams(props: TrackingProps): Record<string, unknown> {
  const contentIds = props.content_ids ?? []
  const contents = props.contents?.length
    ? props.contents.map((item) => ({
        id: item.content_id,
        quantity: item.quantity ?? 1,
        item_price: item.price,
      }))
    : contentIds.map((id) => ({ id, quantity: 1 }))
  return {
    value: props.value,
    currency: props.currency ?? 'SAR',
    content_ids: contentIds,
    content_type: props.content_type ?? 'product',
    contents,
    order_id: props.order_id,
  }
}

function isMetaPixelReady(): boolean {
  if (typeof window === 'undefined' || !window.fbq) return false
  // Require fbevents.js — stub-only fbq can drop trackSingle/track before the library loads.
  return Boolean(window.fbq.callMethod)
}

function safeFbq(
  action: string,
  event: string,
  params?: Record<string, unknown>,
  eventId?: string,
): void {
  syncMetaReadyState()
  const dispatch = (): boolean => {
    if (!isMetaPixelReady()) return false
    if (action === 'track' || action === 'trackEach') {
      return fireFbqTrack(event, params, eventId)
    }
    window.fbq!(action, event, params)
    return true
  }

  if (dispatch()) return

  const alreadyQueued = _metaQueue.some(
    ([a, e, p, id]) =>
      a === action &&
      e === event &&
      id === eventId &&
      (event !== 'Purchase' || p?.order_id === params?.order_id),
  )
  if (!alreadyQueued) {
    _metaQueue.push([action, event, params, eventId])
  }
  // Retry after pixel script loads (head bootstrap + fbevents.js).
  if (typeof window !== 'undefined') {
    let attempts = 0
    const retry = window.setInterval(() => {
      attempts += 1
      syncMetaReadyState()
      if (dispatch()) {
        const idx = _metaQueue.findIndex(
          ([a, e, , id]) => a === action && e === event && id === eventId,
        )
        if (idx >= 0) _metaQueue.splice(idx, 1)
        window.clearInterval(retry)
      } else if (attempts >= 100) {
        window.clearInterval(retry)
      }
    }, 200)
  }
}

function ttqTrackKey(
  event: string,
  eventId?: string,
  orderId?: string,
): string | null {
  if ((event === 'PlaceAnOrder' || event === 'CompletePayment') && orderId) {
    return `TikTokPurchase:order:${orderId}`
  }
  if (eventId) return `${event}:${eventId}`
  return null
}

function tiktokContents(props: TrackingProps): TikTokContent[] {
  if (props.contents && props.contents.length > 0) {
    return props.contents.map((item) => ({
      content_id: item.content_id,
      content_name: item.content_name,
      content_type: item.content_type ?? props.content_type ?? 'product',
      quantity: item.quantity ?? 1,
      price: item.price,
    }))
  }
  return (props.content_ids ?? []).map((id) => ({
    content_id: id,
    content_type: props.content_type ?? 'product',
    quantity: 1,
  }))
}

function tiktokEventParams(props: TrackingProps): Record<string, unknown> {
  const contents = tiktokContents(props)
  const eventId = props.event_id ?? props.order_id
  return {
    contents,
    content_type: props.content_type ?? 'product',
    content_id: contents[0]?.content_id,
    value: props.value,
    currency: props.currency ?? 'SAR',
    ...(props.order_id ? { order_id: String(props.order_id) } : {}),
    ...(eventId ? { event_id: eventId } : {}),
  }
}

function toTikTokPhone(phone?: string): string | undefined {
  if (!phone) return undefined
  const digits = phone.replace(/\D/g, '')
  if (!digits) return undefined
  if (digits.startsWith('966')) return `+${digits}`
  if (digits.startsWith('05') && digits.length === 10) return `+966${digits.slice(1)}`
  if (digits.startsWith('5') && digits.length === 9) return `+966${digits}`
  return undefined
}

function identifyTikTokCustomer(props: TrackingProps): void {
  if (typeof window === 'undefined' || typeof window.ttq?.identify !== 'function') return
  const phone = toTikTokPhone(props.phone)
  const payload: Record<string, string> = {}
  if (phone) payload.phone_number = phone
  if (props.order_id) payload.external_id = String(props.order_id)
  if (Object.keys(payload).length === 0) return
  window.ttq.identify(payload)
}

function hasTikTokDedupeKey(dedupeKey: string): boolean {
  if (_ttqSentKeys.has(dedupeKey)) return true
  if (typeof window === 'undefined') return false
  try {
    return Boolean(
      sessionStorage.getItem(`nasama_tiktok_${dedupeKey}`) ||
        localStorage.getItem(`nasama_tiktok_${dedupeKey}`),
    )
  } catch {
    return false
  }
}

function markTikTokDedupeKey(dedupeKey: string): void {
  _ttqSentKeys.add(dedupeKey)
  if (typeof window === 'undefined') return
  try {
    sessionStorage.setItem(`nasama_tiktok_${dedupeKey}`, '1')
    if (dedupeKey.startsWith('TikTokPurchase:')) {
      localStorage.setItem(`nasama_tiktok_${dedupeKey}`, '1')
    }
  } catch {
    // ignore storage failures
  }
}

function fireTtqTrack(
  event: string,
  params?: Record<string, unknown>,
  eventId?: string,
  orderId?: string,
): void {
  if (!isTikTokPixelReady() || typeof window.ttq?.track !== 'function') return

  const dedupeKey = ttqTrackKey(event, eventId, orderId)
  if (dedupeKey) {
    if (hasTikTokDedupeKey(dedupeKey)) {
      _ttqInflightKeys.delete(dedupeKey)
      return
    }
    markTikTokDedupeKey(dedupeKey)
    _ttqInflightKeys.delete(dedupeKey)
  }

  if (eventId) {
    window.ttq.track(event, params, { event_id: eventId })
  } else {
    window.ttq.track(event, params)
  }
}

/** Sync with TikTokHeadScripts once events.js has loaded. */
export function syncTtqReadyState(): void {
  if (typeof window === 'undefined') return
  if (_ttqReady) return
  if (!window.__nasamaTtqReady) return

  _ttqReady = true
  flushTtqQueue()
}

function flushTtqQueue(): void {
  if (_ttqQueue.length === 0) return
  const pending = _ttqQueue.splice(0, _ttqQueue.length)
  pending.forEach(([event, params, eventId, orderId]) => {
    fireTtqTrack(event, params, eventId, orderId)
  })
}

let _ttqRetryTimer: number | null = null

function scheduleTtqRetry(): void {
  if (typeof window === 'undefined' || _ttqRetryTimer !== null) return
  let attempts = 0
  _ttqRetryTimer = window.setInterval(() => {
    attempts += 1
    syncTtqReadyState()
    if (isTikTokPixelReady()) {
      flushTtqQueue()
    }
    if (_ttqQueue.length === 0 || attempts >= 100) {
      if (_ttqRetryTimer !== null) {
        window.clearInterval(_ttqRetryTimer)
        _ttqRetryTimer = null
      }
    }
  }, 200)
}

if (typeof window !== 'undefined') {
  window.__nasamaSyncTtqReady = syncTtqReadyState
}

function isTikTokPixelReady(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__nasamaTtqReady && window.ttq?.track)
}

function safeTtq(
  event: string,
  params?: Record<string, unknown>,
  eventId?: string,
  orderId?: string,
): void {
  const dedupeKey = ttqTrackKey(event, eventId, orderId)
  if (dedupeKey) {
    if (hasTikTokDedupeKey(dedupeKey) || _ttqInflightKeys.has(dedupeKey)) return
  }

  syncTtqReadyState()

  if (isTikTokPixelReady()) {
    fireTtqTrack(event, params, eventId, orderId)
    return
  }

  if (
    dedupeKey &&
    _ttqQueue.some(([queuedEvent, , queuedEventId, queuedOrderId]) => {
      return ttqTrackKey(queuedEvent, queuedEventId, queuedOrderId) === dedupeKey
    })
  ) {
    return
  }

  if (dedupeKey) _ttqInflightKeys.add(dedupeKey)
  _ttqQueue.push([event, params, eventId, orderId])
  scheduleTtqRetry()
}

/** TikTok funnel events — each action counts exactly once in Ads Manager. */
function trackTikTokFunnel(
  event: 'AddToCart' | 'InitiateCheckout' | 'PlaceAnOrder',
  props: TrackingProps,
  dedupeId: string,
  orderId?: string,
): void {
  if (!dedupeId) return
  if (event === 'PlaceAnOrder') {
    if (_tiktokCapiEnabled) return
    identifyTikTokCustomer(props)
  }
  safeTtq(
    event,
    tiktokEventParams({ ...props, event_id: dedupeId, order_id: orderId ?? props.order_id }),
    dedupeId,
    orderId,
  )
}

function snapEventParams(
  props: TrackingProps,
  extra?: Record<string, unknown>,
): Record<string, unknown> {
  const eventId = props.event_id ?? props.order_id
  return {
    price: props.value,
    currency: props.currency ?? 'SAR',
    item_ids: props.content_ids,
    client_dedup_id: eventId,
    transaction_id: eventId,
    ...extra,
  }
}

function safeSnaptr(
  action: string,
  event?: string,
  params?: Record<string, unknown>,
): void {
  syncSnapReadyState()
  if (typeof window !== 'undefined' && typeof window.snaptr === 'function') {
    window.snaptr(action, event, params)
    return
  }
  _snapQueue.push([action, event, params])
}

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

function trackFirstParty(eventName: string, props: TrackingProps = {}): void {
  if (typeof window === 'undefined') return
  const path = window.location.pathname
  if (
    path.startsWith('/admin') ||
    path.startsWith('/redirectmonster') ||
    path.startsWith('/ads/')
  ) {
    return
  }

  try {
    const attribution = captureAttribution()
    const payload = {
      event_name: eventName,
      event_id: props.event_id,
      visitor_id: getStoredId(window.localStorage, 'nasama_visitor_id'),
      session_id: getStoredId(window.sessionStorage, 'nasama_session_id'),
      page_url: window.location.href,
      referrer: document.referrer,
      user_agent: navigator.userAgent,
      value: props.value,
      currency: props.currency ?? 'SAR',
      content_ids: props.content_ids ?? [],
      metadata: {
        content_type: props.content_type ?? 'product',
        order_id: props.order_id,
      },
      utm: attribution.utm ?? {},
      click_ids: {
        fbclid: attribution.fbclid ?? '',
        ttclid: attribution.ttclid ?? '',
        sc_click_id: attribution.sc_click_id ?? '',
      },
      cookies: {
        _fbp: attribution._fbp ?? '',
        _fbc: attribution._fbc ?? '',
        _ttp: attribution._ttp ?? '',
        _scid: attribution._scid ?? '',
      },
    }
    const body = JSON.stringify(payload)

    if (navigator.sendBeacon) {
      const blob = new Blob([body], { type: 'application/json' })
      navigator.sendBeacon('/api/tracking/events', blob)
      return
    }

    void fetch('/api/tracking/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    })
  } catch (error) {
    console.warn('[tracking] First-party event failed:', error)
  }
}

// ---------------------------------------------------------------------------
// Public track events
// ---------------------------------------------------------------------------

export function trackFirstPartyPageView(): void {
  trackFirstParty('PageView')
}

export function trackPageView(): void {
  trackFirstParty('PageView')
  // Head bootstrap already sent Meta PageView — avoid duplicate on hydration.
  if (
    typeof window === 'undefined' ||
    (!window.__nasamaPageViewTracked && !_metaPageViewTracked)
  ) {
    // Use trackSingle per pixel — fbq('track') broadcasts to ALL pixels and
    // causes each pixel to count the other pixels' PageViews.
    safeFbq('trackEach', 'PageView')
    _metaPageViewTracked = true
    if (typeof window !== 'undefined') window.__nasamaPageViewTracked = true
  } else {
    _metaPageViewTracked = true
    syncMetaReadyState()
  }
  // ttq.page() in TikTokHeadScripts already sent the page view — skip duplicate ViewContent.
  if (typeof window === 'undefined' || !window.__nasamaSnapPageViewTracked) {
    safeSnaptr('track', 'PAGE_VIEW')
    if (typeof window !== 'undefined') window.__nasamaSnapPageViewTracked = true
  } else {
    syncSnapReadyState()
  }
}

export function trackViewContent(props: TrackingProps): void {
  safeFbq('track', 'ViewContent', metaEventParams(props))
  safeTtq('ViewContent', tiktokEventParams(props))
  safeSnaptr('track', 'VIEW_CONTENT', snapEventParams(props))
  trackFirstParty('ViewContent', props)
}

export const CHECKOUT_IC_FIRED_SUFFIX = '_tiktok_ic_fired'

export function checkoutInitiateCheckoutFiredKey(sessionKey: string): string {
  return `${sessionKey}${CHECKOUT_IC_FIRED_SUFFIX}`
}

export function trackAddToCart(props: TrackingProps): void {
  const {
    value,
    currency = 'SAR',
    content_ids = [],
    content_type = 'product',
  } = props
  const event_id = props.event_id ?? generateEventId()

  // Same event_id is sent to the backend below, which forwards to Meta CAPI —
  // sharing it here lets Meta dedupe the browser + server events into one.
  safeFbq('track', 'AddToCart', metaEventParams({ ...props, event_id }), event_id)
  trackTikTokFunnel('AddToCart', { ...props, value, currency, content_ids, content_type, event_id }, event_id)
  safeSnaptr('track', 'ADD_CART', snapEventParams({ ...props, event_id }))
  trackFirstParty('AddToCart', { ...props, event_id })
}

/** Fire InitiateCheckout once per checkout session (modal open). */
export function trackInitiateCheckoutOnce(
  props: TrackingProps & { session_key?: string },
): boolean {
  if (typeof window === 'undefined') return false

  const event_id = props.event_id ?? generateEventId()
  const sessionKey =
    props.session_key ??
    `nasama_checkout_${(props.content_ids ?? []).join('-')}`
  const firedKey = checkoutInitiateCheckoutFiredKey(sessionKey)

  try {
    if (sessionStorage.getItem(firedKey)) return false
    sessionStorage.setItem(firedKey, '1')
  } catch {
    return false
  }

  trackInitiateCheckout({ ...props, event_id })
  return true
}

export function trackInitiateCheckout(props: TrackingProps): void {
  const { value, currency = 'SAR', content_ids = [], event_id } = props
  const dedupeId = event_id ?? generateEventId()

  // Same event_id is sent to the backend below, which forwards to Meta CAPI —
  // sharing it here lets Meta dedupe the browser + server events into one.
  safeFbq(
    'track',
    'InitiateCheckout',
    metaEventParams({ ...props, event_id: dedupeId }),
    dedupeId,
  )
  trackTikTokFunnel(
    'InitiateCheckout',
    { ...props, value, currency, content_ids, event_id: dedupeId },
    dedupeId,
  )
  safeSnaptr('track', 'START_CHECKOUT', snapEventParams({ ...props, event_id: dedupeId }))
  trackFirstParty('InitiateCheckout', { ...props, event_id: dedupeId })
}

export function trackPurchase(props: TrackingProps): void {
  const { event_id } = props

  // Always fire browser Purchase — CAPI dedupes via shared event_id when present.
  safeFbq('track', 'Purchase', metaEventParams(props), event_id)
}

/** TikTok, Snap, and first-party order analytics (no Meta fbq Purchase). */
export function trackPurchaseSideEffects(props: TrackingProps): void {
  const {
    value,
    currency = 'SAR',
    content_ids = [],
    content_type = 'product',
    order_id,
    event_id,
  } = props

  // Browser pixel only — one PlaceAnOrder per order (no TikTok server CAPI).
  // event_id is always order_id so Ads Manager cannot count retries as extra purchases.
  if (order_id) {
    trackTikTokFunnel(
      'PlaceAnOrder',
      {
        ...props,
        value,
        currency,
        content_ids,
        content_type,
        order_id,
        event_id: order_id,
      },
      order_id,
      order_id,
    )
  }

  safeSnaptr(
    'track',
    'PURCHASE',
    snapEventParams({
      value,
      currency,
      content_ids,
      order_id,
      event_id,
    }),
  )
  trackFirstParty('OrderCompleted', props)
}

/** Fire Purchase once per order (prevents duplicate pixel events on retries/upsell). */
const _purchaseOrdersFired = new Set<string>()
const _purchaseSideEffectsFired = new Set<string>()

function purchaseAlreadyFired(orderId: string, eventId: string, keys: string[]): boolean {
  if (_purchaseOrdersFired.has(orderId) || _purchaseOrdersFired.has(eventId)) {
    return true
  }
  try {
    return keys.some(
      (key) => sessionStorage.getItem(key) || localStorage.getItem(key),
    )
  } catch {
    return false
  }
}

function rememberPurchaseFired(orderId: string, eventId: string, keys: string[]): void {
  _purchaseOrdersFired.add(orderId)
  _purchaseOrdersFired.add(eventId)
  try {
    for (const key of keys) {
      sessionStorage.setItem(key, orderId)
      localStorage.setItem(key, orderId)
    }
  } catch {
    // Memory keys still block a second Purchase in this tab.
  }
}

/** Meta Purchase only — one store order, same event_id on every pixel. */
export function trackMetaPurchaseOnce(
  props: TrackingProps & { order_id: string },
): boolean {
  if (typeof window === 'undefined') return false
  const orderId = String(props.order_id)
  const eventId = String(props.event_id ?? orderId)
  if (!orderId) return false

  const keys = [
    `nasama_purchase_fired_${orderId}`,
    `nasama_purchase_fired_event_${eventId}`,
  ]
  if (purchaseAlreadyFired(orderId, eventId, keys)) {
    rememberPurchaseFired(orderId, eventId, keys)
    return false
  }
  rememberPurchaseFired(orderId, eventId, keys)

  // One browser Purchase per successful store order. Upsell/thank-you must not
  // send another Purchase. Same event_id as CAPI so Meta counts one conversion.
  trackPurchase({
    ...props,
    event_id: eventId,
    order_id: orderId,
  })
  return true
}

function trackPurchaseSideEffectsOnce(
  props: TrackingProps & { order_id: string },
): boolean {
  const orderId = String(props.order_id)
  if (!orderId) return false
  const key = `nasama_purchase_side_${orderId}`
  if (_purchaseSideEffectsFired.has(orderId)) return false
  try {
    if (sessionStorage.getItem(key) || localStorage.getItem(key)) {
      _purchaseSideEffectsFired.add(orderId)
      return false
    }
    sessionStorage.setItem(key, orderId)
    localStorage.setItem(key, orderId)
  } catch {
    if (_purchaseSideEffectsFired.has(orderId)) return false
  }
  _purchaseSideEffectsFired.add(orderId)
  trackPurchaseSideEffects(props)
  return true
}

export function trackPurchaseOnce(
  props: TrackingProps & { order_id: string },
): boolean {
  const metaFired = trackMetaPurchaseOnce(props)
  const sideFired = trackPurchaseSideEffectsOnce(props)
  return metaFired || sideFired
}

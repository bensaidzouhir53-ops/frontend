import {
  DEFAULT_META_PIXEL_ID,
  EXTRA_META_PIXEL_ID,
  filterMetaPixelIds,
  getDefaultMetaPixelIds,
} from '@/lib/meta-pixel'

interface MetaPixelHeadScriptsProps {
  pixelId?: string | null
  pixelIds?: string[] | null
}

/**
 * Official Meta Pixel bootstrap as a raw inline <script> in <head>.
 * All pixels are inited then fired with trackSingle per-pixel — no broadcast fbq('track').
 */
export default function MetaPixelHeadScripts({
  pixelId,
  pixelIds,
}: MetaPixelHeadScriptsProps) {
  const resolved = filterMetaPixelIds(
    pixelIds?.length
      ? pixelIds
      : [pixelId ?? DEFAULT_META_PIXEL_ID, EXTRA_META_PIXEL_ID],
  )
  const ids = resolved.length > 0 ? resolved : getDefaultMetaPixelIds()
  if (ids.length === 0) return null

  const registry = ids.map((id) => `'${id}'`).join(',')
  // autoConfig off BEFORE init: Meta must not invent extra Purchase events from
  // the order button, form submit, or thank-you page.
  const autoConfigOff = ids
    .map((id) => `fbq('set','autoConfig',false,'${id}');`)
    .join('\n')
  // Init all pixels, then fire PageView with trackSingle per pixel so each
  // pixel counts exactly one PageView and not N pageviews from one fbq('track').
  const initAll = ids.map((id) => `fbq('init','${id}');`).join('\n')
  const pageViewAll = ids
    .map((id) => `fbq('trackSingle','${id}','PageView');`)
    .join('\n')

  const bootstrap = `
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;t.onload=function(){window.__nasamaMetaReady=true;window.__nasamaSyncMetaReady?.();};
s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
${autoConfigOff}
${initAll}
${pageViewAll}
window.__nasamaPageViewTracked=true;
window.__nasamaInitializedPixelIds=[${registry}];
`.trim()

  return (
    <>
      <script id="nasama-meta-pixel" dangerouslySetInnerHTML={{ __html: bootstrap }} />
      <noscript>
        {ids.map((id) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={id}
            height="1"
            width="1"
            style={{ display: 'none' }}
            src={`https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1`}
            alt=""
          />
        ))}
      </noscript>
    </>
  )
}

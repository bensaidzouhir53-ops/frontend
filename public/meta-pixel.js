(function () {
  if (typeof window === 'undefined') return
  if (window.__nasamaMetaReady && window.fbq) return

  var pixels = ['576636091443534', '1435851508750967']

  if (!window.fbq) {
    !(function (f, b, e, v, n, t, s) {
      if (f.fbq) return
      n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments)
      }
      if (!f._fbq) f._fbq = n
      n.push = n
      n.loaded = !0
      n.version = '2.0'
      n.queue = []
      t = b.createElement(e)
      t.async = !0
      t.src = v
      s = b.getElementsByTagName(e)[0]
      s.parentNode.insertBefore(t, s)
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js')
  }

  var inited = window.__nasamaInitializedPixelIds || []
  for (var i = 0; i < pixels.length; i++) {
    var pixelId = pixels[i]
    window.fbq('set', 'autoConfig', false, pixelId)
    if (inited.indexOf(pixelId) === -1) {
      window.fbq('init', pixelId)
      inited.push(pixelId)
    }
  }
  window.__nasamaInitializedPixelIds = inited

  if (!window.__nasamaPageViewTracked) {
    for (var j = 0; j < pixels.length; j++) {
      window.fbq('trackSingle', pixels[j], 'PageView')
    }
    window.__nasamaPageViewTracked = true
  }
  window.__nasamaMetaReady = true
})()

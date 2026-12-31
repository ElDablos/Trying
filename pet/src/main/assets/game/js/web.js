// The browser version, for iPhones and anything else that is not the Android app.
(() => {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), home = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  // A pet started in Safari does not follow you to the Home Screen, so say so before it hatches.
  const tip = () => !NATIVE && apple && !home ? `<div class="line">${UI.ic('living')}<div><b>On an iPhone? Do this first</b><br><span class="soft">Tap Share, then Add to Home Screen, and open Blipkin from there. It plays full screen and your pet is kept safe.</span></div></div>` : '';
  globalThis.WEB = { tip };
  if (NATIVE || location.protocol !== 'https:' && location.hostname !== 'localhost') return;
  navigator.storage?.persist?.().catch(() => { });
  if (document.querySelector('link[rel=manifest]') && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
})();

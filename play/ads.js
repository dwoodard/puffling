/* Reward-video bridge for the computer job.
   The game only ever calls window.PufflingAds.available() and window.PufflingAds.show({ maxSeconds }), which must
   resolve to { completed: true|false }. Nothing here runs unless config.js turns a provider on.

   - 'test'   : a pretend video for trying the flow (also on with ?adtest=1 in the address). Not a real ad.
   - 'native' : the App Store / Google Play builds. Needs a small native Capacitor plugin named KidsRewardedAds that
                wraps a kid-safe ad network's SDK (see docs/APP-STORES.md). The web version never shows real ads. */
(function () {
  const CFG = window.PUFFLING_CONFIG || {};
  const want = (CFG.ads && CFG.ads.provider) || null;
  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());

  if (want === 'native' && native) {
    const plug = () => cap.Plugins && cap.Plugins.KidsRewardedAds;
    window.PufflingAds = {
      name: 'native',
      available: () => !!plug(),
      show: (o) => plug().show(o).then((r) => ({ completed: !!(r && r.completed) })),
    };
    return;
  }

  if (want !== 'test' && !/[?&]adtest=1/.test(location.search)) return;
  window.PufflingAds = {
    name: 'test',
    available: () => true,
    show: ({ maxSeconds = 30 } = {}) => new Promise((resolve) => {
      const secs = Math.min(8, maxSeconds);
      const el = document.createElement('div');
      el.className = 'adtest';
      el.innerHTML = `<div class="adtest-box"><div class="adtest-tag">TEST VIDEO · not a real ad</div>
        <div class="adtest-stage"><span class="adtest-ball">⚽</span></div>
        <div class="adtest-left">Ends in <b>${secs}</b>s</div>
        <button class="btn" type="button">Stop video</button></div>`;
      document.body.appendChild(el);
      let left = secs, done = false;
      const finish = (completed) => { if (done) return; done = true; clearInterval(iv); clearTimeout(cap30); el.remove(); resolve({ completed }); };
      const iv = setInterval(() => { left--; el.querySelector('b').textContent = left; if (left <= 0) finish(true); }, 1000);
      const cap30 = setTimeout(() => finish(true), maxSeconds * 1000);   // never longer than the cap
      el.querySelector('button').onclick = () => finish(false);
    }),
  };
})();

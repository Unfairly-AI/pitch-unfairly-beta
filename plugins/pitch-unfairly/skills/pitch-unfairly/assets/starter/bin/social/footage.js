/* Footage in shorts (social@1.3). Loaded before shorts.js. The renderer decodes each clip to
   frames at the short's fps, already reframed to where they show (bin/social/footage-sources.mjs),
   and mounts them as plan.scenes[i].footage = { base, n, fit, box, indices, stops, motion, fps }.
   seek(t) swaps the <img> to the frame that time maps to and queues its decode on
   SOCIAL.pending, which the runner awaits before the screenshot: frame-exact, deterministic.
   The scrim is one linear-gradient of the brand's night colour, its stops solved in Node so the
   text over it passes the contrast check on every sampled frame (bin/social/footage.mjs). */
(function () {
  const SOCIAL = (window.SOCIAL = window.SOCIAL || {});
  SOCIAL.pending = SOCIAL.pending || [];
  const pad = (n) => String(n).padStart(5, '0');

  /** The footage layer for a scene: { el, draw(lt) }. el goes under the scene's text. */
  function footageLayer(sc, plan) {
    const F = sc.footage, W = plan.w, H = plan.h, u = W / 1080;
    const el = document.createElement('div');
    el.className = 'sh-footage';
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' });
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'sync';
    const box = F.fit === 'frame' ? F.box : { x: 0, y: 0, w: W, h: H };
    Object.assign(img.style, { position: 'absolute', left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px', display: 'block' });
    if (F.fit === 'frame') Object.assign(img.style, { borderRadius: 30 * u + 'px', boxShadow: `0 ${24 * u}px ${70 * u}px rgba(0,0,0,.35)`, transformOrigin: '50% 60%' });
    el.appendChild(img);
    if (F.fit !== 'frame' && F.stops?.length) {
      const scrim = document.createElement('i');
      const stops = F.stops.map((s) => `color-mix(in srgb, var(--night) ${(s.a * 100).toFixed(1)}%, transparent) ${s.y}px`).join(', ');
      Object.assign(scrim.style, { position: 'absolute', inset: 0, background: `linear-gradient(to bottom, ${stops})` });
      el.appendChild(scrim);
    }
    let cur = -1;
    const draw = (lt) => {
      const i = Math.min(F.indices.length - 1, Math.max(0, Math.floor(lt * F.fps + 1e-6)));
      const idx = Math.min(F.n - 1, F.indices[i]);
      if (idx !== cur) {
        cur = idx;
        img.src = `${F.base}/f${pad(idx)}.jpg`;
        SOCIAL.pending.push(img.decode().catch(() => {}));
      }
      if (F.fit === 'frame') {
        const p = SOCIAL.anim.k(lt, 0, 0.35, SOCIAL.anim.E.out);
        img.style.transform = `translateY(${(1 - p) * 60 * u}px) scale(${0.95 + 0.05 * p})`;
      }
    };
    return { el, draw };
  }
  SOCIAL.footageLayer = footageLayer;
})();

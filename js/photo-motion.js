// ==========================================================================
// AURELIA — photo motion sections (code-driven, zero dependencies)
//
// Two engines, both rebuilt as REAL page animation instead of video files:
//
//  1. initPhotoTicker()    — an endless diagonal photo wall: rows of cards
//     scroll forever in alternating directions (pure CSS keyframes built
//     here), pausing while a row is hovered.
//
//  2. initPhotoTrailAuto() — a self-driving trail of photo cards sweeping
//     across a band in a zigzag, each card easing forward then dissolving.
//     Uses the native Web Animations API (element.animate) — no GSAP, no
//     CDN, works fully offline. If the visitor moves their cursor inside
//     the band, the trail follows the cursor instead; when the cursor
//     leaves, the automatic sweep resumes.
// ==========================================================================

// ---------------------------------------------------------------- ticker --

/**
 * Builds an infinitely-scrolling photo wall inside `container`.
 * `rows` is an array of { images:[srcs], reverse:bool, duration:seconds }.
 * Each row's content is duplicated once, and a CSS animation slides the
 * track by exactly -50% — since both halves are identical, the loop point
 * is invisible and the wall scrolls forever without a seam.
 */
function initPhotoTicker(container, rows){
  if(!container) return;
  rows.forEach(row => {
    const rowEl = document.createElement("div");
    rowEl.className = "ticker-row" + (row.reverse ? " ticker-row-reverse" : "");
    const track = document.createElement("div");
    track.className = "ticker-track";
    track.style.animationDuration = (row.duration || 48) + "s";
    const cards = row.images.map(src =>
      `<div class="ticker-card"><img src="${src}" alt="" loading="lazy"></div>`
    ).join("");
    track.innerHTML = cards + cards; // duplicate for the seamless -50% loop
    rowEl.appendChild(track);
    container.appendChild(rowEl);
  });
}

// ----------------------------------------------------------------- orbit --

/**
 * A ring of photo cards orbiting the centre of `bandEl` — the CircularGallery
 * / orbit-video concept rebuilt as real page animation. Cards travel along an
 * ellipse but stay upright (translate only, no rotation), driven by a single
 * requestAnimationFrame loop. Pauses while hovered, resumes on leave.
 * Zero dependencies.
 */
function initPhotoOrbit(bandEl, images, opts){
  if(!bandEl) return;
  opts = opts || {};
  const period = opts.period || 36;   // seconds per full revolution
  const n = images.length;

  const layer = document.createElement("div");
  layer.className = "orbit-layer";
  layer.innerHTML = images.map(src =>
    `<div class="orbit-card"><img src="${src}" alt="" loading="lazy"></div>`
  ).join("");
  bandEl.appendChild(layer);
  const cards = [...layer.querySelectorAll(".orbit-card")];

  let paused = false;
  if(!matchMedia("(hover:none)").matches){
    bandEl.addEventListener("mouseenter", () => { paused = true; });
    bandEl.addEventListener("mouseleave", () => { paused = false; });
  }
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;

  let angle = -Math.PI / 2; // start with a card at the top, like the video
  let lastTime = null;

  function layout(){
    const w = bandEl.clientWidth, h = bandEl.clientHeight;
    const cw = cards[0] ? cards[0].offsetWidth : 170;
    const ch = cards[0] ? cards[0].offsetHeight : 200;
    const rx = Math.max(140, w * 0.30);
    const ry = Math.max(90, h * 0.5 - ch * 0.62);
    const cx = w / 2, cy = h / 2;
    cards.forEach((card, i) => {
      const a = angle + (i / n) * Math.PI * 2;
      const x = cx + rx * Math.cos(a) - cw / 2;
      const y = cy + ry * Math.sin(a) - ch / 2;
      // Cards nearer the bottom of the ellipse render on top — soft depth cue.
      card.style.zIndex = String(10 + Math.round(Math.sin(a) * 5));
      card.style.transform = `translate(${x}px, ${y}px)`;
    });
  }

  function tick(now){
    if(lastTime == null) lastTime = now;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if(!paused) angle += (Math.PI * 2 / period) * dt;
    layout();
    requestAnimationFrame(tick);
  }

  window.addEventListener("resize", layout);
  if(reduced){ layout(); return; }  // static ring, no motion
  requestAnimationFrame(tick);
}

// ----------------------------------------------------------------- trail --

function pmLerp(a, b, n){ return (1 - n) * a + n * b; }
function pmDist(p1, p2){ return Math.hypot(p1.x - p2.x, p1.y - p2.y); }

/**
 * Self-driving photo trail inside `layerEl` (an absolutely-positioned layer
 * filling its band). A virtual point zigzags across the band forever; every
 * `threshold` px of travel spawns the next card at the point's position —
 * the card eases toward the point's newest position, then fades and shrinks
 * away (same visual language as the React Bits ImageTrail, driven by the
 * native Web Animations API instead of GSAP).
 *
 * Interactive: while the cursor is inside `hoverEl` (the band), the virtual
 * point chases the cursor instead of the zigzag path.
 */
function initPhotoTrailAuto(layerEl, hoverEl, images, opts){
  if(!layerEl) return;
  opts = opts || {};
  const speed = opts.speed || 300;          // px/sec of the auto point
  const threshold = opts.threshold || 70;   // px travelled between spawns
  const lifetime = opts.lifetime || 1400;   // ms each card stays before dissolving
  const waypointCount = opts.waypointCount || 7;

  layerEl.innerHTML = images.map(src =>
    `<div class="trail-img"><div class="trail-img-inner" style="background-image:url('${src}')"></div></div>`
  ).join("");

  const items = [...layerEl.querySelectorAll(".trail-img")].map(el => {
    const item = { el, rect: null, anim: null };
    item.getRect = () => { item.rect = el.getBoundingClientRect(); };
    item.getRect();
    return item;
  });
  const total = items.length;
  if(total === 0) return;

  function buildWaypoints(){
    const rect = layerEl.getBoundingClientRect();
    const w = rect.width || layerEl.offsetWidth;
    const h = rect.height || layerEl.offsetHeight;
    const padX = Math.min(90, w * 0.08);
    const topY = h * 0.22, bottomY = h * 0.78;
    const pts = [];
    for(let i = 0; i <= waypointCount; i++){
      pts.push({
        x: padX + (w - padX * 2) * (i / waypointCount),
        y: i % 2 === 0 ? topY : bottomY,
      });
    }
    return pts;
  }

  let waypoints = buildWaypoints();
  let wpIndex = 0, direction = 1;
  let point = { ...waypoints[0] };
  let lastSpawn = { ...point };
  let cachePoint = { ...point };
  let zIndexVal = 1, imgPosition = 0, lastTime = null;

  // Cursor override — while hovering, the trail chases the mouse.
  let hovering = false;
  let mouse = { x: 0, y: 0 };
  if(hoverEl && !matchMedia("(hover:none)").matches){
    hoverEl.addEventListener("mouseenter", () => { hovering = true; });
    hoverEl.addEventListener("mouseleave", () => { hovering = false; });
    hoverEl.addEventListener("mousemove", (e) => {
      const r = layerEl.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    });
  }

  window.addEventListener("resize", () => {
    waypoints = buildWaypoints();
    items.forEach(it => it.getRect());
  });

  function showNextImage(){
    zIndexVal++;
    imgPosition = imgPosition < total - 1 ? imgPosition + 1 : 0;
    const img = items[imgPosition];
    const w = img.rect.width, h = img.rect.height;
    const sx = cachePoint.x - w / 2, sy = cachePoint.y - h / 2;
    const ex = point.x - w / 2, ey = point.y - h / 2;
    if(img.anim) img.anim.cancel();
    img.el.style.zIndex = zIndexVal;
    img.anim = img.el.animate([
      { transform: `translate(${sx}px, ${sy}px) scale(1)`,    opacity: 1, offset: 0 },
      { transform: `translate(${ex}px, ${ey}px) scale(1)`,    opacity: 1, offset: 0.4, easing: "ease-out" },
      { transform: `translate(${ex}px, ${ey}px) scale(0.25)`, opacity: 0, offset: 1 },
    ], { duration: lifetime, easing: "linear", fill: "forwards" });
  }

  function tick(now){
    if(lastTime == null) lastTime = now;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if(hovering){
      // Chase the cursor.
      point.x = pmLerp(point.x, mouse.x, 0.22);
      point.y = pmLerp(point.y, mouse.y, 0.22);
    } else {
      // Follow the zigzag path at constant speed.
      const target = waypoints[wpIndex];
      const dx = target.x - point.x, dy = target.y - point.y;
      const dist = Math.hypot(dx, dy);
      const step = speed * dt;
      if(dist <= step){
        point = { ...target };
        wpIndex += direction;
        if(wpIndex >= waypoints.length){ wpIndex = waypoints.length - 2; direction = -1; }
        else if(wpIndex < 0){ wpIndex = 1; direction = 1; }
      } else {
        point = { x: point.x + (dx / dist) * step, y: point.y + (dy / dist) * step };
      }
    }

    cachePoint.x = pmLerp(cachePoint.x, point.x, 0.12);
    cachePoint.y = pmLerp(cachePoint.y, point.y, 0.12);

    if(pmDist(point, lastSpawn) > threshold){
      showNextImage();
      lastSpawn = { ...point };
    }
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

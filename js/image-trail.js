// ==========================================================================
// AURELIA — ImageTrail
// Vanilla JS + GSAP port of React Bits' <ImageTrail /> (variant 1 — a clean
// fade/scale trail that eases toward the cursor, then dissolves). Same
// engine as the original class-based implementation, just without React.
// Degrades gracefully (no trail, no errors) if GSAP didn't load.
// ==========================================================================

function ptLerp(a, b, n){ return (1 - n) * a + n * b; }

function ptLocalPos(e, rect){
  let clientX = 0, clientY = 0;
  if(e.touches && e.touches.length > 0){
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }
  return { x: clientX - rect.left, y: clientY - rect.top };
}

function ptDistance(p1, p2){
  const dx = p1.x - p2.x, dy = p1.y - p2.y;
  return Math.hypot(dx, dy);
}

/**
 * Renders `images` into `layerEl` and drives a cursor-following image trail.
 *
 * `eventSource` is the element that listens for mousemove/touchmove — pass
 * a whole section (not the overlay itself) so real interactive content
 * inside it (nav links, buttons) stays fully clickable underneath the
 * trail. `layerEl` is the absolutely-positioned, pointer-events:none
 * overlay the trail images actually render into; it should be sized to
 * exactly cover `eventSource` since its bounding rect drives the cursor
 * math (same getLocalPointerPos/getRect pattern as the original component).
 */
function initImageTrail(eventSource, layerEl, images){
  layerEl.innerHTML = images.map(src =>
    `<div class="trail-img"><div class="trail-img-inner" style="background-image:url('${src}')"></div></div>`
  ).join("");

  const items = [...layerEl.querySelectorAll(".trail-img")].map(el => {
    const item = { el, rect: null };
    item.getRect = () => { item.rect = el.getBoundingClientRect(); };
    item.getRect();
    window.addEventListener("resize", () => {
      if(typeof gsap !== "undefined") gsap.set(el, { opacity: 0, x: 0, y: 0, scale: 1 });
      item.getRect();
    });
    return item;
  });

  const total = items.length;
  if(total === 0) return;

  let imgPosition = 0;
  let zIndexVal = 1;
  let activeCount = 0;
  let isIdle = true;
  const threshold = 80;
  let mousePos = { x: 0, y: 0 };
  let lastMousePos = { x: 0, y: 0 };
  let cacheMousePos = { x: 0, y: 0 };

  function localPos(ev){
    return ptLocalPos(ev, layerEl.getBoundingClientRect());
  }

  function showNextImage(){
    if(typeof gsap === "undefined") return;
    zIndexVal++;
    imgPosition = imgPosition < total - 1 ? imgPosition + 1 : 0;
    const img = items[imgPosition];
    gsap.killTweensOf(img.el);
    gsap.timeline({
      onStart: () => { activeCount++; isIdle = false; },
      onComplete: () => { activeCount--; if(activeCount === 0) isIdle = true; },
    })
      .fromTo(img.el, {
        opacity: 1, scale: 1, zIndex: zIndexVal,
        x: cacheMousePos.x - img.rect.width / 2,
        y: cacheMousePos.y - img.rect.height / 2,
      }, {
        duration: 0.4, ease: "power1",
        x: mousePos.x - img.rect.width / 2,
        y: mousePos.y - img.rect.height / 2,
      }, 0)
      .to(img.el, { duration: 0.4, ease: "power3", opacity: 0, scale: 0.2 }, 0.4);
  }

  function render(){
    const distance = ptDistance(mousePos, lastMousePos);
    cacheMousePos.x = ptLerp(cacheMousePos.x, mousePos.x, 0.1);
    cacheMousePos.y = ptLerp(cacheMousePos.y, mousePos.y, 0.1);
    if(distance > threshold){
      showNextImage();
      lastMousePos = { ...mousePos };
    }
    if(isIdle && zIndexVal !== 1) zIndexVal = 1;
    requestAnimationFrame(render);
  }

  const handleMove = (ev) => { mousePos = localPos(ev); };
  const initRender = (ev) => {
    mousePos = localPos(ev);
    cacheMousePos = { ...mousePos };
    requestAnimationFrame(render);
    eventSource.removeEventListener("mousemove", initRender);
    eventSource.removeEventListener("touchmove", initRender);
  };

  eventSource.addEventListener("mousemove", handleMove);
  eventSource.addEventListener("touchmove", handleMove);
  eventSource.addEventListener("mousemove", initRender);
  eventSource.addEventListener("touchmove", initRender);
}

/**
 * Self-driving variant of the trail — no cursor needed. A virtual point
 * sweeps back and forth across `layerEl` in a zigzag path (bouncing between
 * a low waypoint and a high one as it travels left→right, then right→left,
 * forever), feeding the exact same spawn-on-distance-threshold logic as the
 * cursor-driven version above — so the visual language matches, it's just
 * driven by a generated path instead of a mousemove listener.
 */
function initImageTrailAuto(layerEl, images, opts){
  opts = opts || {};
  const speed = opts.speed || 200;       // px/sec the virtual point travels
  const threshold = opts.threshold || 110; // px moved before spawning the next image
  const waypointCount = opts.waypointCount || 7;

  layerEl.innerHTML = images.map(src =>
    `<div class="trail-img"><div class="trail-img-inner" style="background-image:url('${src}')"></div></div>`
  ).join("");

  const items = [...layerEl.querySelectorAll(".trail-img")].map(el => {
    const item = { el, rect: null };
    item.getRect = () => { item.rect = el.getBoundingClientRect(); };
    item.getRect();
    return item;
  });

  const total = items.length;
  if(total === 0) return;

  function buildWaypoints(){
    const rect = layerEl.getBoundingClientRect();
    const w = rect.width, h = rect.height;
    const padX = Math.min(90, w * 0.08);
    const topY = h * 0.16;
    const bottomY = h * 0.84;
    const pts = [];
    for(let i = 0; i <= waypointCount; i++){
      const x = padX + (w - padX * 2) * (i / waypointCount);
      const y = i % 2 === 0 ? topY : bottomY;
      pts.push({ x, y });
    }
    return pts;
  }

  let waypoints = buildWaypoints();
  let wpIndex = 0;
  let direction = 1;
  let point = { ...waypoints[0] };
  let lastSpawnPoint = { ...point };
  let cachePoint = { ...point };
  let zIndexVal = 1;
  let activeCount = 0;
  let isIdle = true;
  let imgPosition = 0;
  let lastTime = null;

  window.addEventListener("resize", () => {
    waypoints = buildWaypoints();
    items.forEach(it => it.getRect());
  });

  function showNextImage(){
    if(typeof gsap === "undefined") return;
    zIndexVal++;
    imgPosition = imgPosition < total - 1 ? imgPosition + 1 : 0;
    const img = items[imgPosition];
    gsap.killTweensOf(img.el);
    gsap.timeline({
      onStart: () => { activeCount++; isIdle = false; },
      onComplete: () => { activeCount--; if(activeCount === 0) isIdle = true; },
    })
      .fromTo(img.el, {
        opacity: 1, scale: 1, zIndex: zIndexVal,
        x: cachePoint.x - img.rect.width / 2,
        y: cachePoint.y - img.rect.height / 2,
      }, {
        duration: 0.5, ease: "power1",
        x: point.x - img.rect.width / 2,
        y: point.y - img.rect.height / 2,
      }, 0)
      .to(img.el, { duration: 0.45, ease: "power3", opacity: 0, scale: 0.25 }, 0.45);
  }

  function tick(now){
    if(lastTime == null) lastTime = now;
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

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

    cachePoint.x = ptLerp(cachePoint.x, point.x, 0.12);
    cachePoint.y = ptLerp(cachePoint.y, point.y, 0.12);

    if(ptDistance(point, lastSpawnPoint) > threshold){
      showNextImage();
      lastSpawnPoint = { ...point };
    }
    if(isIdle && zIndexVal !== 1) zIndexVal = 1;
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

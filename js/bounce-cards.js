// ==========================================================================
// AURELIA — BounceCards
// Vanilla JS + GSAP port of the React Bits <BounceCards /> component.
// No React/JSX/build step needed — same GSAP engine, same transform-string
// trickery (getNoRotationTransform / getPushedTransform), just plain DOM.
// Degrades gracefully (cards render static, no bounce) if GSAP didn't load.
// ==========================================================================

function getNoRotationTransform(transformStr){
  const hasRotate = /rotate\([\s\S]*?\)/.test(transformStr);
  if(hasRotate) return transformStr.replace(/rotate\([\s\S]*?\)/, "rotate(0deg)");
  if(transformStr === "none") return "rotate(0deg)";
  return `${transformStr} rotate(0deg)`;
}

function getPushedTransform(baseTransform, offsetX){
  const translateRegex = /translate\(([-0-9.]+)px\)/;
  const match = baseTransform.match(translateRegex);
  if(match){
    const currentX = parseFloat(match[1]);
    const newX = currentX + offsetX;
    return baseTransform.replace(translateRegex, `translate(${newX}px)`);
  }
  return baseTransform === "none" ? `translate(${offsetX}px)` : `${baseTransform} translate(${offsetX}px)`;
}

/**
 * Renders a BounceCards fan into `container` and (if GSAP is present)
 * animates it in. Returns { cards, pushSiblings, resetSiblings } in case
 * the caller wants to trigger the hover effect programmatically.
 *
 * opts: { images[], transformStyles[], containerWidth, containerHeight,
 *         animationDelay, animationStagger, easeType, enableHover }
 */
function initBounceCards(container, opts){
  opts = opts || {};
  const images = opts.images || [];
  const transformStyles = opts.transformStyles || images.map(() => "none");
  const containerWidth = opts.containerWidth || 400;
  const containerHeight = opts.containerHeight || 400;
  const animationDelay = opts.animationDelay !== undefined ? opts.animationDelay : 0.5;
  const animationStagger = opts.animationStagger !== undefined ? opts.animationStagger : 0.06;
  const easeType = opts.easeType || "elastic.out(1, 0.8)";
  const enableHover = !!opts.enableHover;

  container.classList.add("bounceCardsContainer");
  container.style.width = containerWidth + "px";
  container.style.height = containerHeight + "px";
  container.innerHTML = "";

  const cards = images.map((src, idx) => {
    const base = transformStyles[idx] || "none";
    const card = document.createElement("div");
    card.className = `bounce-card bounce-card-${idx}`;
    card.style.transform = base;
    card.innerHTML = `<img class="bounce-card-img" src="${src}" alt="">`;
    container.appendChild(card);
    return card;
  });

  function pushSiblings(hoveredIdx){
    if(typeof gsap === "undefined") return;
    cards.forEach((target, i) => {
      gsap.killTweensOf(target);
      const baseTransform = transformStyles[i] || "none";
      if(i === hoveredIdx){
        gsap.to(target, {
          transform: getNoRotationTransform(baseTransform),
          duration: 0.4, ease: "back.out(1.4)", overwrite: "auto",
        });
      } else {
        const offsetX = i < hoveredIdx ? -160 : 160;
        const distance = Math.abs(hoveredIdx - i);
        gsap.to(target, {
          transform: getPushedTransform(baseTransform, offsetX),
          duration: 0.4, ease: "back.out(1.4)", delay: distance * 0.05, overwrite: "auto",
        });
      }
    });
  }

  function resetSiblings(){
    if(typeof gsap === "undefined") return;
    cards.forEach((target, i) => {
      gsap.killTweensOf(target);
      gsap.to(target, {
        transform: transformStyles[i] || "none",
        duration: 0.4, ease: "back.out(1.4)", overwrite: "auto",
      });
    });
  }

  if(enableHover){
    cards.forEach((card, idx) => {
      card.addEventListener("mouseenter", () => pushSiblings(idx));
      card.addEventListener("mouseleave", resetSiblings);
    });
  }

  if(typeof gsap !== "undefined"){
    gsap.fromTo(cards, { scale: 0 }, { scale: 1, stagger: animationStagger, ease: easeType, delay: animationDelay });
  }
  // else: no GSAP loaded (e.g. CDN unreachable) — cards simply render at
  // their resting transform with no entrance bounce and no hover-push.

  return { cards, pushSiblings, resetSiblings };
}

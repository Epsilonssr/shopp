// ==========================================================================
// AURELIA — shared product card renderer (Bershka-style retail card)
// Used by index.html (collection grid) and product.html (related grid).
// ==========================================================================

function productCardEl(id, t, opts){
  opts = opts || {};
  const meta = PRODUCTS[id];
  const p = t.products[id];
  const secondImg = meta.gallery[1] || meta.gallery[0];

  const a = document.createElement("a");
  a.className = "col-card";
  a.href = `product.html?id=${id}`;
  a.style.setProperty("--glow", meta.glow);

  const badge = (opts.badges && meta.isNew)
    ? `<span class="new-badge">${t.shop.newBadge}</span>` : "";

  const quickSizes = opts.quickSizes
    ? `<div class="quick-size-row" data-id="${id}">
        ${meta.sizes.map(s => `<button type="button" data-s="${s}">${s}</button>`).join("")}
      </div>`
    : "";

  a.innerHTML = `
    <div class="shot">
      ${badge}
      <img class="shot-img shot-img-a" src="${meta.gallery[0]}" alt="${p.name}" loading="lazy">
      <img class="shot-img shot-img-b" src="${secondImg}" alt="" loading="lazy">
      ${quickSizes}
    </div>
    <span class="tag">${p.tag}</span>
    <h3>${p.name}</h3>
    <div class="price">${meta.price}</div>
    <span class="btn-outline">${t.collection.viewPiece}</span>
  `;

  if(opts.quickSizes){
    a.querySelectorAll(".quick-size-row button").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const q = new URLSearchParams({ id, size: btn.dataset.s, qty: "1" });
        const url = `checkout.html?${q.toString()}`;
        if(typeof navigateWithTransition === "function") navigateWithTransition(url);
        else location.href = url;
      });
    });
  }

  return a;
}

function renderProductGrid(container, ids, t, opts){
  container.innerHTML = "";
  ids.forEach(id => container.appendChild(productCardEl(id, t, opts)));
  if(typeof initStagger === "function") initStagger();
}

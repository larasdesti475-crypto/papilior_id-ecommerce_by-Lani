// papilior_id — halaman detail produk dengan galeri foto yang bisa di-scroll/geser
renderShell("shop");
const page = $("#productPage");
let product, images = [], qty = 1;

async function loadProduct() {
  if (configWarning(page)) return;
  const id = +params.get("id");
  const { data, error } = await sb.from("products")
    .select("*, product_images(id,url,sort_order)").eq("id", id).maybeSingle();
  if (error || !data) {
    page.innerHTML = `<div class="empty-state"><h2>Produk tidak ditemukan</h2><p>Mungkin produk ini sudah tidak dijual.</p><a class="btn btn-dark" href="index.html#koleksi">Lihat koleksi</a></div>`;
    return;
  }
  product = data;
  images = (data.product_images || []).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id).map(i => imgUrl(i.url));
  if (!images.length) images = [imgUrl("")];
  document.title = `${data.name} — papilior_id`;
  render();
  loadRelated();
}

function render() {
  const p = product, soldOut = p.stock <= 0;
  const discount = p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  page.innerHTML = `
  <nav class="breadcrumb"><a href="index.html">Beranda</a> / <a href="index.html#koleksi">${esc(p.category)}</a> / <span>${esc(p.name)}</span></nav>
  <section class="pdp">
    <div class="gallery">
      <div class="thumbs" id="thumbs">${images.map((src, i) => `<button class="thumb ${i === 0 ? "active" : ""}" data-i="${i}"><img src="${esc(src)}" alt="Foto ${i + 1}"></button>`).join("")}</div>
      <div class="gallery-main">
        <div class="slides" id="slides">${images.map((src, i) => `<figure class="slide" data-i="${i}"><img src="${esc(src)}" alt="${esc(p.name)} foto ${i + 1}" ${i ? 'loading="lazy"' : ""}></figure>`).join("")}</div>
        ${images.length > 1 ? `<button class="g-arrow prev" id="gPrev" aria-label="Foto sebelumnya">‹</button><button class="g-arrow next" id="gNext" aria-label="Foto berikutnya">›</button>` : ""}
        <span class="g-count" id="gCount">1 / ${images.length}</span>
        <span class="g-zoom">⤢ Klik untuk perbesar</span>
        ${images.length > 1 ? `<div class="dots" id="dots">${images.map((_, i) => `<i class="${i === 0 ? "on" : ""}"></i>`).join("")}</div>` : ""}
      </div>
    </div>
    <div class="pdp-info">
      <p class="eyebrow">${esc(p.category.toUpperCase())}${p.tag ? ` · ${esc(p.tag.toUpperCase())}` : ""}</p>
      <h1>${esc(p.name)}</h1>
      <div class="pdp-price">${rupiah(p.price)} ${discount ? `<del>${rupiah(p.old_price)}</del><span class="disc">-${discount}%</span>` : ""}</div>
      <div class="pdp-meta"><span>Warna: <b>${esc(p.color)}</b></span><span class="${soldOut ? "out" : p.stock <= 5 ? "low" : "ok"}">${soldOut ? "Stok habis" : p.stock <= 5 ? `Sisa ${p.stock} lagi!` : `Stok tersedia (${p.stock})`}</span></div>
      <p class="pdp-desc">${esc(p.description || "").replace(/\n/g, "<br>")}</p>
      ${soldOut ? `<button class="btn btn-outline wide" disabled>Stok habis</button>` : `
      <div class="pdp-qty"><span>Jumlah</span><div class="qty big"><button id="qMinus">−</button><span id="qVal">1</span><button id="qPlus">+</button></div></div>
      <div class="pdp-actions"><button class="btn btn-outline" id="addBtn">+ Keranjang</button><button class="btn btn-dark" id="buyBtn">Beli Sekarang <span>→</span></button></div>`}
      <ul class="pdp-perks"><li>✧ Free ongkir untuk belanja minimal <b id="pdpFree">-</b></li><li>♡ Bayar pakai QRIS, e-wallet, atau transfer bank</li><li>⌁ Pesanan bisa dipantau di halaman Akun</li></ul>
    </div>
  </section>
  <section class="related section-wrap" id="related"></section>`;

  getSettings().then(s => $("#pdpFree").textContent = rupiah(s.free_shipping_min));
  setupGallery();
  if (!soldOut) {
    $("#qMinus").onclick = () => { qty = Math.max(1, qty - 1); $("#qVal").textContent = qty; };
    $("#qPlus").onclick = () => { if (qty >= p.stock) return toast(`Stok tersisa ${p.stock}`); qty++; $("#qVal").textContent = qty; };
    $("#addBtn").onclick = () => { addToCart(p, qty); openCart(); };
    $("#buyBtn").onclick = () => { addToCart(p, qty, true); location.href = "checkout.html"; };
  }
}

function setupGallery() {
  const slides = $("#slides");
  let current = 0;
  const go = i => { i = Math.max(0, Math.min(images.length - 1, i)); slides.scrollTo({ left: i * slides.clientWidth, behavior: "smooth" }); };
  const setActive = i => {
    current = i;
    $("#gCount").textContent = `${i + 1} / ${images.length}`;
    $$(".thumb").forEach((t, k) => t.classList.toggle("active", k === i));
    $$("#dots i").forEach((d, k) => d.classList.toggle("on", k === i));
    $(".thumb.active")?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  };
  let raf;
  slides.addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setActive(Math.round(slides.scrollLeft / slides.clientWidth))); });
  $$(".thumb").forEach(t => t.onclick = () => go(+t.dataset.i));
  $("#gPrev") && ($("#gPrev").onclick = () => go(current - 1));
  $("#gNext") && ($("#gNext").onclick = () => go(current + 1));
  $$(".slide").forEach(s => s.onclick = () => openLightbox(+s.dataset.i));
  document.addEventListener("keydown", e => {
    if ($("#lightbox").classList.contains("open")) { if (e.key === "Escape") closeLightbox(); return; }
    if (e.key === "ArrowRight") go(current + 1);
    if (e.key === "ArrowLeft") go(current - 1);
  });
}

function openLightbox(i) {
  const lb = $("#lightbox"), track = $("#lbTrack");
  track.innerHTML = images.map(src => `<div class="lb-slide"><img src="${esc(src)}" alt=""></div>`).join("");
  lb.classList.add("open"); document.body.style.overflow = "hidden";
  requestAnimationFrame(() => { track.scrollLeft = i * track.clientWidth; update(); });
  function update() { $("#lbCount").textContent = `${Math.round(track.scrollLeft / track.clientWidth) + 1} / ${images.length}`; }
  track.onscroll = update;
}
function closeLightbox() { $("#lightbox").classList.remove("open"); document.body.style.overflow = ""; }
$("#lbClose").onclick = closeLightbox;

async function loadRelated() {
  const { data } = await sb.from("products").select("id,name,category,color,price,old_price,stock,product_images(id,url,sort_order)")
    .eq("is_active", true).eq("category", product.category).neq("id", product.id).limit(4);
  if (!data?.length) return;
  $("#related").innerHTML = `<div class="section-heading"><div><p class="eyebrow">YOU MAY ALSO LIKE</p><h2>Produk <em>serupa</em></h2></div></div>
  <div class="product-grid">${data.map(p => `<article class="product-card"><div class="product-image"><a class="img-link" href="product.html?id=${p.id}"><img loading="lazy" src="${esc(firstImage(p))}" alt="${esc(p.name)}"></a></div>
  <a class="product-info" href="product.html?id=${p.id}"><span class="product-category">${esc(p.category)}</span><h3 class="product-name">${esc(p.name)}</h3><div class="product-price">${rupiah(p.price)}</div></a></article>`).join("")}</div>`;
}

loadProduct();

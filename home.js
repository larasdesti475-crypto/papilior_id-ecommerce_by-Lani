// papilior_id — halaman beranda & katalog
let products = [], activeCategory = "Semua", searchTerm = "";
const grid = $("#productGrid");
renderShell("home");

async function loadProducts() {
  if (configWarning(grid)) return;
  grid.innerHTML = `<div class="loading">Menyiapkan koleksi...</div>`;
  const { data, error } = await sb.from("products")
    .select("id,name,category,color,price,old_price,stock,tag,sort_order,product_images(id,url,sort_order)")
    .eq("is_active", true).order("sort_order").order("id");
  if (error) { grid.innerHTML = `<div class="no-results">Katalog belum dapat dimuat. Coba muat ulang halaman.</div>`; console.error(error); return; }
  products = data;
  buildFilters();
  renderProducts();
}

function buildFilters() {
  const cats = [...new Set(products.map(p => p.category).filter(Boolean))];
  $("#filters").innerHTML = ["Semua", ...cats].map(c => `<button class="filter-chip ${c === activeCategory ? "selected" : ""}" data-category="${esc(c)}">${esc(c)}</button>`).join("");
}

function filteredProducts() {
  const q = searchTerm.toLowerCase();
  const list = products.filter(p => (activeCategory === "Semua" || p.category === activeCategory) && `${p.name} ${p.color} ${p.category}`.toLowerCase().includes(q));
  const sort = $("#sortSelect").value;
  if (sort === "low") list.sort((a, b) => a.price - b.price);
  if (sort === "high") list.sort((a, b) => b.price - a.price);
  if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

function renderProducts() {
  const list = filteredProducts();
  $("#productCount").textContent = `Menampilkan ${list.length} produk`;
  if (!list.length) { grid.innerHTML = `<div class="no-results">Produk belum ditemukan. Coba kata kunci lain ya.</div>`; return; }
  grid.innerHTML = list.map(p => {
    const soldOut = p.stock <= 0;
    const photos = (p.product_images || []).length;
    return `<article class="product-card ${soldOut ? "sold-out" : ""}" data-id="${p.id}">
      <div class="product-image"><a class="img-link" href="product.html?id=${p.id}"><img loading="lazy" src="${esc(firstImage(p))}" alt="${esc(p.name)}"></a>
        ${soldOut ? `<span class="product-tag tag-soldout">Stok Habis</span>` : p.tag ? `<span class="product-tag">${esc(p.tag)}</span>` : ""}
        ${photos > 1 ? `<span class="photo-count">▣ ${photos}</span>` : ""}
        ${soldOut ? "" : `<button class="quick-add" data-add="${p.id}">+ Tambah ke keranjang</button>`}</div>
      <a class="product-info" href="product.html?id=${p.id}"><span class="product-category">${esc(p.category)}</span><h3 class="product-name">${esc(p.name)}</h3>
        <div class="product-price">${rupiah(p.price)} ${p.old_price > p.price ? `<del>${rupiah(p.old_price)}</del>` : ""}</div>
        <div class="product-color">Warna: ${esc(p.color)}${p.stock > 0 && p.stock <= 5 ? ` · <span class="low-stock">Sisa ${p.stock}</span>` : ""}</div></a>
    </article>`;
  }).join("");
  $$("[data-add]", grid).forEach(btn => btn.addEventListener("click", e => {
    e.preventDefault(); e.stopPropagation();
    addToCart(products.find(p => p.id === +btn.dataset.add));
  }));
}

$("#filters").addEventListener("click", e => {
  const b = e.target.closest("[data-category]"); if (!b) return;
  activeCategory = b.dataset.category;
  $$(".filter-chip").forEach(x => x.classList.toggle("selected", x === b));
  renderProducts();
});
$("#sortSelect").onchange = renderProducts;
$("#searchInput").oninput = e => { searchTerm = e.target.value; renderProducts(); };
$("#showMore").onclick = () => {
  activeCategory = "Semua"; searchTerm = ""; $("#searchInput").value = "";
  buildFilters(); renderProducts();
};

$("#newsletterForm").onsubmit = async e => {
  e.preventDefault();
  const email = $("#newsletterEmail").value.trim().toLowerCase();
  const msg = $("#newsletterMessage");
  if (!sb) return;
  const { error } = await sb.from("newsletter").insert({ email });
  if (error && error.code !== "23505") { msg.textContent = "Maaf, email belum bisa disimpan. Coba lagi ya."; return; }
  msg.textContent = "Terima kasih! Kamu akan jadi yang pertama tahu koleksi terbaru ♡";
  $("#newsletterEmail").value = "";
};

if (sb) getSettings().then(s => { const wa = $("#footerWa"); if (wa && s.whatsapp) { wa.href = `https://wa.me/${s.whatsapp}`; wa.target = "_blank"; } });
loadProducts();

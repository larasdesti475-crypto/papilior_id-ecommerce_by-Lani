// papilior_id — admin panel: pesanan, produk, stok, foto, pengaturan
renderShell();
const page = $("#adminPage");
let tab = params.get("tab") || "orders", orders = [], products = [], settings, orderFilter = "aktif", orderSearch = "";
const BUCKET = "product-images";

async function init() {
  if (configWarning(page)) return;
  const user = await requireLogin(); if (!user) return;
  const prof = await getProfile();
  if (prof?.role !== "admin") {
    page.innerHTML = `<div class="empty-state"><h2>Khusus admin</h2><p>Akun <b>${esc(user.email)}</b> belum menjadi admin. Jalankan perintah SQL di PANDUAN-SETUP.md (langkah "Jadikan akunmu admin").</p><a class="btn btn-dark" href="index.html">Kembali ke toko</a></div>`;
    return;
  }
  page.innerHTML = `
  <div class="account-head"><div><p class="eyebrow">ADMIN PANEL</p><h1 class="page-title">papilior<em>_id</em> admin</h1></div>
    <div class="account-head-actions"><a class="btn btn-outline" href="index.html" target="_blank">Lihat toko ↗</a><button class="btn btn-outline" id="logoutBtn">Keluar</button></div></div>
  <div class="stats" id="stats"></div>
  <div class="admin-tabs">${[["orders", "Pesanan"], ["products", "Produk & Stok"], ["settings", "Pengaturan"], ["newsletter", "Newsletter"]].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? "on" : ""}">${l}</button>`).join("")}</div>
  <div id="tabBody"></div>`;
  $("#logoutBtn").onclick = logout;
  $$("[data-tab]").forEach(b => b.onclick = () => { tab = b.dataset.tab; history.replaceState(null, "", `?tab=${tab}`); $$("[data-tab]").forEach(x => x.classList.toggle("on", x === b)); show(); });
  settings = await getSettings();
  await Promise.all([loadOrders(), loadProducts()]);
  renderStats();
  show();
}

function show() { ({ orders: renderOrders, products: renderProducts, settings: renderSettings, newsletter: renderNewsletter })[tab](); }

async function loadOrders() {
  const { data, error } = await sb.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }).limit(500);
  if (error) toast(friendlyError(error), "error");
  orders = data || [];
}
async function loadProducts() {
  const { data, error } = await sb.from("products").select("*, product_images(id,url,sort_order)").order("sort_order").order("id");
  if (error) toast(friendlyError(error), "error");
  products = (data || []).map(p => ({ ...p, product_images: (p.product_images || []).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id) }));
}

function renderStats() {
  const today = new Date().toDateString();
  const paidStatuses = ["dibayar", "diproses", "dikirim", "selesai"];
  const revenue = orders.filter(o => paidStatuses.includes(o.status)).reduce((n, o) => n + o.total, 0);
  const todayCount = orders.filter(o => new Date(o.created_at).toDateString() === today).length;
  const toProcess = orders.filter(o => o.status === "dibayar").length;
  const waiting = orders.filter(o => o.status === "menunggu_pembayaran").length;
  const lowStock = products.filter(p => p.is_active && p.stock <= 5).length;
  $("#stats").innerHTML = [
    ["Perlu diproses", toProcess, "Pesanan sudah dibayar"],
    ["Menunggu bayar", waiting, "Belum dibayar pembeli"],
    ["Pesanan hari ini", todayCount, ""],
    ["Pendapatan", rupiah(revenue), "Dari pesanan yang dibayar"],
    ["Stok menipis", lowStock, "Produk stok ≤ 5"],
  ].map(([l, v, s]) => `<div class="stat"><small>${l}</small><b>${v}</b>${s ? `<span>${s}</span>` : ""}</div>`).join("");
}

// ================= PESANAN =================
function renderOrders() {
  const filters = { aktif: "Perlu tindakan", semua: "Semua", ...Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v[0]])) };
  const q = orderSearch.toLowerCase();
  const list = orders.filter(o =>
    (orderFilter === "semua" || (orderFilter === "aktif" ? ["menunggu_pembayaran", "dibayar", "diproses"].includes(o.status) : o.status === orderFilter)) &&
    `${o.code} ${o.recipient_name} ${o.phone} ${o.city}`.toLowerCase().includes(q));
  $("#tabBody").innerHTML = `
  <div class="admin-toolbar"><select id="oFilter">${Object.entries(filters).map(([k, v]) => `<option value="${k}" ${k === orderFilter ? "selected" : ""}>${v}</option>`).join("")}</select>
    <input id="oSearch" type="search" placeholder="Cari kode, nama, no. HP, kota..." value="${esc(orderSearch)}"><button class="btn btn-outline" id="oRefresh">↻ Muat ulang</button></div>
  ${list.length ? list.map(adminOrderCard).join("") : `<div class="empty-state small"><p>Tidak ada pesanan.</p></div>`}`;
  $("#oFilter").onchange = e => { orderFilter = e.target.value; renderOrders(); };
  $("#oSearch").oninput = e => { orderSearch = e.target.value; clearTimeout(window.__s); window.__s = setTimeout(() => { renderOrders(); $("#oSearch").focus(); $("#oSearch").setSelectionRange(99, 99); }, 300); };
  $("#oRefresh").onclick = async () => { await loadOrders(); renderStats(); renderOrders(); toast("Pesanan diperbarui"); };
  $$("[data-save-order]").forEach(b => b.onclick = () => saveOrder(+b.dataset.saveOrder));
}

function adminOrderCard(o) {
  const phone = o.phone.replace(/\D/g, "").replace(/^0/, "62");
  return `<details class="order-card admin" id="ao-${o.id}">
    <summary><div><b>${esc(o.code)}</b><small>${formatDate(o.created_at)} · ${esc(o.recipient_name)}, ${esc(o.city)}</small></div>${statusBadge(o.status)}<strong>${rupiah(o.total)}</strong></summary>
    <div class="order-body two">
      <div>
        <div class="co-items">${o.order_items.map(it => `<div class="co-item"><img src="${esc(imgUrl(it.image_url))}" alt=""><div><b>${esc(it.product_name)}</b><small>${esc(it.color)} · ${it.qty} × ${rupiah(it.price)}</small></div><span>${rupiah(it.price * it.qty)}</span></div>`).join("")}</div>
        <div class="sum-row"><span>Ongkir</span><span>${rupiah(o.shipping_fee)}</span></div>
        <div class="sum-row total"><span>Total</span><b>${rupiah(o.total)}</b></div>
      </div>
      <div>
        <div class="ship-box"><b>${esc(o.recipient_name)}</b> · <a target="_blank" rel="noopener" href="https://wa.me/${esc(phone)}">${esc(o.phone)} (WA ↗)</a><br>${esc(o.address)}<br>${esc(o.city)} ${esc(o.postal_code)}${o.note ? `<br><i>Catatan: ${esc(o.note)}</i>` : ""}</div>
        <p class="muted">Bayar: ${o.payment_method === "midtrans" ? "Online (Midtrans)" : "Transfer manual"}${o.payment_type ? ` · ${esc(o.payment_type)}` : ""}${o.paid_at ? ` · lunas ${formatDate(o.paid_at)}` : ""}</p>
        ${o.status === "dibatalkan" ? `<p class="muted">Pesanan dibatalkan, stok sudah dikembalikan.</p>` : `
        <div class="form-grid one">
          <label>Status<select id="st-${o.id}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? "selected" : ""}>${v[0]}</option>`).join("")}</select></label>
          <label>Nomor resi<input id="resi-${o.id}" value="${esc(o.tracking_number)}" placeholder="Isi saat pesanan dikirim"></label>
          <button class="btn btn-dark" data-save-order="${o.id}">Simpan perubahan</button>
        </div>
        ${o.payment_method === "transfer" && o.status === "menunggu_pembayaran" ? `<p class="hint">Sudah cek mutasi rekening dan uang masuk ${rupiah(o.total)}? Ubah status ke <b>Dibayar</b>.</p>` : ""}`}
      </div>
    </div></details>`;
}

async function saveOrder(id) {
  const status = $(`#st-${id}`).value, tracking_number = $(`#resi-${id}`).value.trim();
  if (status === "dibatalkan" && !confirm("Batalkan pesanan ini? Stok akan dikembalikan dan tidak bisa diaktifkan lagi.")) return;
  const { error } = await sb.from("orders").update({ status, tracking_number }).eq("id", id);
  if (error) return toast(friendlyError(error), "error");
  toast("Pesanan diperbarui ✓");
  await Promise.all([loadOrders(), loadProducts()]); renderStats(); renderOrders();
  const el = $(`#ao-${id}`); if (el) el.open = true;
}

// ================= PRODUK =================
function renderProducts() {
  $("#tabBody").innerHTML = `
  <div class="admin-toolbar"><input id="pSearch" type="search" placeholder="Cari produk..."><button class="btn btn-dark" id="newProduct">+ Tambah produk</button></div>
  <div class="table-wrap"><table class="admin-table"><thead><tr><th></th><th>Produk</th><th>Harga</th><th>Stok</th><th>Foto</th><th>Status</th><th></th></tr></thead>
  <tbody id="pRows">${products.map(p => `<tr data-name="${esc((p.name + " " + p.color + " " + p.category).toLowerCase())}">
    <td><img class="t-thumb" src="${esc(firstImage(p))}" alt=""></td>
    <td><b>${esc(p.name)}</b><small>${esc(p.category)} · ${esc(p.color)}</small></td>
    <td>${rupiah(p.price)}${p.old_price > p.price ? `<small><del>${rupiah(p.old_price)}</del></small>` : ""}</td>
    <td><div class="stock-edit"><button data-stock="${p.id}" data-d="-1">−</button><input type="number" min="0" value="${p.stock}" data-stock-input="${p.id}" class="${p.stock <= 5 ? "low" : ""}"><button data-stock="${p.id}" data-d="1">+</button></div></td>
    <td>${p.product_images.length}</td>
    <td>${p.is_active ? `<span class="status st-done">Dijual</span>` : `<span class="status st-cancel">Disembunyikan</span>`}</td>
    <td><button class="btn btn-outline sm" data-edit="${p.id}">Edit</button></td></tr>`).join("")}</tbody></table></div>`;
  $("#pSearch").oninput = e => { const q = e.target.value.toLowerCase(); $$("#pRows tr").forEach(r => r.style.display = r.dataset.name.includes(q) ? "" : "none"); };
  $("#newProduct").onclick = () => editProduct(null);
  $$("[data-edit]").forEach(b => b.onclick = () => editProduct(products.find(p => p.id === +b.dataset.edit)));
  $$("[data-stock]").forEach(b => b.onclick = () => { const inp = $(`[data-stock-input="${b.dataset.stock}"]`); inp.value = Math.max(0, +inp.value + +b.dataset.d); saveStock(+b.dataset.stock, +inp.value); });
  $$("[data-stock-input]").forEach(inp => inp.onchange = () => saveStock(+inp.dataset.stockInput, Math.max(0, parseInt(inp.value) || 0)));
}

async function saveStock(id, stock) {
  const { error } = await sb.from("products").update({ stock }).eq("id", id);
  if (error) return toast(friendlyError(error), "error");
  const p = products.find(p => p.id === id); p.stock = stock;
  $(`[data-stock-input="${id}"]`).classList.toggle("low", stock <= 5);
  renderStats(); toast(`Stok ${p.name}: ${stock}`);
}

function openModal(html) { $("#modalBox").innerHTML = html; $("#modal").classList.add("open"); document.body.style.overflow = "hidden"; }
function closeModal() { $("#modal").classList.remove("open"); document.body.style.overflow = ""; }
$("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });

function editProduct(p) {
  const isNew = !p;
  p = p || { name: "", category: "", color: "", description: "", price: 0, old_price: 0, stock: 0, tag: "", is_active: true, sort_order: (products.at(-1)?.sort_order || 0) + 1, product_images: [] };
  const cats = [...new Set(["Pashmina", "Segi Empat", "Instant", ...products.map(x => x.category)])];
  openModal(`
  <div class="modal-head"><h3>${isNew ? "Tambah produk" : "Edit produk"}</h3><button class="close-btn" id="mClose">✕</button></div>
  <form id="pForm" class="form-grid">
    <label class="full">Nama produk<input name="name" required value="${esc(p.name)}"></label>
    <label>Kategori<input name="category" list="catList" required value="${esc(p.category)}"><datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>
    <label>Warna<input name="color" value="${esc(p.color)}"></label>
    <label>Harga jual (Rp)<input name="price" type="number" min="0" required value="${p.price}"></label>
    <label>Harga coret (Rp) <small>0 = tidak ada</small><input name="old_price" type="number" min="0" value="${p.old_price}"></label>
    <label>Stok<input name="stock" type="number" min="0" required value="${p.stock}"></label>
    <label>Label <small>(misal: New, Best Seller)</small><input name="tag" value="${esc(p.tag)}"></label>
    <label>Urutan tampil<input name="sort_order" type="number" value="${p.sort_order}"></label>
    <label class="check"><input type="checkbox" name="is_active" ${p.is_active ? "checked" : ""}> Tampilkan di toko</label>
    <label class="full">Deskripsi<textarea name="description" rows="4" placeholder="Bahan, ukuran, cara perawatan, dll">${esc(p.description)}</textarea></label>
    <div class="full"><b>Foto produk</b> <small class="muted">— foto pertama jadi foto utama. Bisa pilih banyak foto sekaligus.</small>
      <div class="img-manager" id="imgList"></div>
      <label class="upload-box"><input type="file" id="imgInput" accept="image/*" multiple hidden>＋ Pilih / tambah foto</label>
      <p class="muted" id="upMsg"></p></div>
    <div class="full modal-actions">${isNew ? "" : `<button type="button" class="btn btn-outline danger" id="delProduct">Hapus produk</button>`}<button class="btn btn-dark" type="submit">Simpan produk</button></div>
  </form>`);

  // foto: yang sudah ada + yang baru dipilih (belum di-upload)
  let imgs = p.product_images.map(i => ({ ...i }));
  const removed = [];
  const drawImgs = () => {
    $("#imgList").innerHTML = imgs.length ? imgs.map((im, i) => `<div class="img-item"><img src="${esc(im.preview || imgUrl(im.url))}" alt="">${i === 0 ? `<span class="main-badge">Utama</span>` : ""}
      <div class="img-tools"><button type="button" data-mv="${i}" data-d="-1" ${i === 0 ? "disabled" : ""}>←</button><button type="button" data-mv="${i}" data-d="1" ${i === imgs.length - 1 ? "disabled" : ""}>→</button><button type="button" data-rm="${i}">✕</button></div></div>`).join("") : `<p class="muted">Belum ada foto.</p>`;
    $$("[data-mv]").forEach(b => b.onclick = () => { const i = +b.dataset.mv, j = i + +b.dataset.d; [imgs[i], imgs[j]] = [imgs[j], imgs[i]]; drawImgs(); });
    $$("[data-rm]").forEach(b => b.onclick = () => { const [r] = imgs.splice(+b.dataset.rm, 1); if (r.id) removed.push(r); drawImgs(); });
  };
  drawImgs();
  $("#imgInput").onchange = e => { [...e.target.files].forEach(f => imgs.push({ file: f, preview: URL.createObjectURL(f) })); e.target.value = ""; drawImgs(); };
  $("#mClose").onclick = closeModal;
  if (!isNew) $("#delProduct").onclick = () => deleteProduct(p);

  $("#pForm").onsubmit = async e => {
    e.preventDefault();
    const btn = $("button[type=submit]", e.target); btn.disabled = true;
    const fd = Object.fromEntries(new FormData(e.target));
    const row = { name: fd.name.trim(), category: fd.category.trim(), color: fd.color.trim(), description: fd.description.trim(), tag: fd.tag.trim(),
      price: +fd.price, old_price: +fd.old_price || 0, stock: +fd.stock, sort_order: +fd.sort_order || 0, is_active: !!fd.is_active };
    try {
      let id = p.id;
      if (isNew) { const { data, error } = await sb.from("products").insert(row).select().single(); if (error) throw error; id = data.id; }
      else { const { error } = await sb.from("products").update(row).eq("id", id); if (error) throw error; }

      // hapus foto yang dibuang
      for (const r of removed) {
        await sb.from("product_images").delete().eq("id", r.id);
        const path = storagePath(r.url); if (path) await sb.storage.from(BUCKET).remove([path]);
      }
      // upload foto baru & simpan urutan
      for (let i = 0; i < imgs.length; i++) {
        const im = imgs[i];
        if (im.file) {
          $("#upMsg").textContent = `Mengupload foto ${i + 1} dari ${imgs.length}...`;
          const blob = await compressImage(im.file);
          const path = `products/${id}/${Date.now()}-${i}.jpg`;
          const { error: upErr } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
          if (upErr) throw upErr;
          const url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
          const { error } = await sb.from("product_images").insert({ product_id: id, url, sort_order: i });
          if (error) throw error;
        } else if (im.sort_order !== i) {
          await sb.from("product_images").update({ sort_order: i }).eq("id", im.id);
        }
      }
      toast("Produk tersimpan ✓"); closeModal();
      await loadProducts(); renderStats(); renderProducts();
    } catch (err) { toast(friendlyError(err), "error"); $("#upMsg").textContent = ""; btn.disabled = false; }
  };
}

function storagePath(url) { const m = String(url).split(`/storage/v1/object/public/${BUCKET}/`); return m.length > 1 ? decodeURIComponent(m[1]) : null; }

async function deleteProduct(p) {
  if (!confirm(`Hapus "${p.name}" permanen?\n\nTips: kalau hanya ingin berhenti menjual sementara, cukup hilangkan centang "Tampilkan di toko".`)) return;
  const paths = p.product_images.map(i => storagePath(i.url)).filter(Boolean);
  const { error } = await sb.from("products").delete().eq("id", p.id);
  if (error) return toast(friendlyError(error), "error");
  if (paths.length) await sb.storage.from(BUCKET).remove(paths);
  toast("Produk dihapus"); closeModal(); await loadProducts(); renderStats(); renderProducts();
}

// Perkecil foto dari HP (maks 1600px) supaya website tetap cepat
function compressImage(file, max = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(b => b ? resolve(b) : reject(new Error("Gagal memproses foto")), "image/jpeg", quality);
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => reject(new Error(`File ${file.name} bukan foto yang valid`));
    img.src = URL.createObjectURL(file);
  });
}

// ================= PENGATURAN =================
function renderSettings() {
  const s = settings;
  $("#tabBody").innerHTML = `
  <form class="panel form-grid" id="sForm" style="max-width:720px">
    <label>Nama toko<input name="store_name" value="${esc(s.store_name)}" required></label>
    <label>No. WhatsApp toko <small>(format 62..., tanpa + / spasi)</small><input name="whatsapp" value="${esc(s.whatsapp)}" pattern="62[0-9]{8,13}" required></label>
    <label>Ongkos kirim flat (Rp)<input name="shipping_fee" type="number" min="0" value="${s.shipping_fee}"></label>
    <label>Gratis ongkir mulai belanja (Rp)<input name="free_shipping_min" type="number" min="0" value="${s.free_shipping_min}"></label>
    <label class="full">Info rekening untuk transfer manual<textarea name="bank_info" rows="3">${esc(s.bank_info)}</textarea></label>
    <label class="check full"><input type="checkbox" name="midtrans_enabled" ${s.midtrans_enabled ? "checked" : ""}> Aktifkan pembayaran online (Midtrans)</label>
    <p class="hint full">${CFG.MIDTRANS_CLIENT_KEY ? `Midtrans Client Key terpasang · mode <b>${CFG.MIDTRANS_PRODUCTION ? "PRODUCTION (uang asli)" : "SANDBOX (uji coba)"}</b>` : `⚠ MIDTRANS_CLIENT_KEY di config.js masih kosong, jadi opsi bayar online belum muncul di checkout.`}</p>
    <div class="full"><button class="btn btn-dark" type="submit">Simpan pengaturan</button></div>
  </form>`;
  $("#sForm").onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const row = { store_name: fd.store_name.trim(), whatsapp: fd.whatsapp.trim(), shipping_fee: +fd.shipping_fee || 0, free_shipping_min: +fd.free_shipping_min || 0, bank_info: fd.bank_info.trim(), midtrans_enabled: !!fd.midtrans_enabled, updated_at: new Date().toISOString() };
    const { error } = await sb.from("store_settings").update(row).eq("id", 1);
    if (error) return toast(friendlyError(error), "error");
    settings = __settings = { ...settings, ...row }; toast("Pengaturan tersimpan ✓");
  };
}

// ================= NEWSLETTER =================
async function renderNewsletter() {
  $("#tabBody").innerHTML = `<div class="loading">Memuat...</div>`;
  const { data } = await sb.from("newsletter").select("*").order("created_at", { ascending: false });
  const list = data || [];
  $("#tabBody").innerHTML = `<div class="admin-toolbar"><b>${list.length} email terdaftar</b>${list.length ? `<button class="btn btn-outline" id="copyEmails">Salin semua email</button>` : ""}</div>
  <div class="table-wrap"><table class="admin-table"><thead><tr><th>Email</th><th>Tanggal daftar</th></tr></thead><tbody>${list.map(n => `<tr><td>${esc(n.email)}</td><td>${formatDate(n.created_at)}</td></tr>`).join("") || `<tr><td colspan="2" class="muted">Belum ada.</td></tr>`}</tbody></table></div>`;
  $("#copyEmails") && ($("#copyEmails").onclick = () => { navigator.clipboard.writeText(list.map(n => n.email).join(", ")); toast("Email disalin"); });
}

init();

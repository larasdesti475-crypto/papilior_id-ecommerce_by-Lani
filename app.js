// papilior_id — kode bersama untuk semua halaman toko
const CFG = window.PAPILIOR_CONFIG || {};
const CONFIG_READY = CFG.SUPABASE_URL && !CFG.SUPABASE_URL.includes("XXXX") && CFG.SUPABASE_ANON_KEY && !CFG.SUPABASE_ANON_KEY.startsWith("ISI_");
const sb = CONFIG_READY ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;

const rupiah = n => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n || 0);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const params = new URLSearchParams(location.search);
const imgUrl = u => u ? (/^https?:\/\//.test(u) ? u : u.replace(/^\/+/, "")) : "assets/products/product-016.jpg";
const firstImage = p => imgUrl((p.product_images || []).slice().sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)[0]?.url);
const formatDate = d => new Date(d).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const STATUS = {
  menunggu_pembayaran: ["Menunggu pembayaran", "st-wait"],
  dibayar: ["Dibayar", "st-paid"],
  diproses: ["Diproses", "st-proc"],
  dikirim: ["Dikirim", "st-ship"],
  selesai: ["Selesai", "st-done"],
  dibatalkan: ["Dibatalkan", "st-cancel"],
};
const statusBadge = s => `<span class="status ${STATUS[s]?.[1] || ""}">${STATUS[s]?.[0] || esc(s)}</span>`;

function toast(msg, type = "") {
  let el = $("#toast");
  if (!el) { el = document.createElement("div"); el.id = "toast"; el.className = "toast"; document.body.append(el); }
  el.textContent = msg; el.className = `toast show ${type}`;
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

function friendlyError(e) {
  const m = e?.message || String(e);
  if (/Invalid login credentials/i.test(m)) return "Email atau password salah.";
  if (/Email not confirmed/i.test(m)) return "Email belum dikonfirmasi. Cek inbox/spam email kamu.";
  if (/already registered|already been registered/i.test(m)) return "Email ini sudah terdaftar. Silakan masuk.";
  if (/Password should be/i.test(m)) return "Password minimal 6 karakter.";
  if (/rate limit/i.test(m)) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
  if (/Failed to fetch/i.test(m)) return "Koneksi bermasalah. Coba lagi.";
  return m;
}

// ---------- Pengaturan toko ----------
let __settings;
async function getSettings() {
  if (__settings) return __settings;
  const { data } = await sb.from("store_settings").select("*").eq("id", 1).single();
  __settings = data || { whatsapp: "", shipping_fee: 0, free_shipping_min: 0, bank_info: "", midtrans_enabled: false };
  return __settings;
}
const shippingFor = (subtotal, s) => subtotal >= s.free_shipping_min ? 0 : s.shipping_fee;
const midtransAvailable = s => s.midtrans_enabled && !!CFG.MIDTRANS_CLIENT_KEY;

// ---------- Login ----------
let __user = null, __profile = null;
async function getUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  __user = data.session?.user || null;
  return __user;
}
async function getProfile() {
  if (__profile) return __profile;
  const u = await getUser(); if (!u) return null;
  const { data } = await sb.from("profiles").select("*").eq("id", u.id).single();
  __profile = data; return data;
}
async function requireLogin() {
  const u = await getUser();
  if (!u) { location.href = `login.html?next=${encodeURIComponent(location.pathname.split("/").pop() + location.search)}`; return null; }
  return u;
}
async function logout() { await sb.auth.signOut(); location.href = "index.html"; }

// ---------- Keranjang (disimpan di browser, harga final dihitung server) ----------
let cart = [];
try { cart = JSON.parse(localStorage.getItem("papiliorCart") || "[]").filter(x => x && x.id && x.qty > 0); } catch { cart = []; }
function saveCart() { try { localStorage.setItem("papiliorCart", JSON.stringify(cart)); } catch {} renderCart(); }
function addToCart(p, qty = 1, silent = false) {
  const item = cart.find(x => x.id === p.id);
  const max = p.stock ?? 99;
  const nextQty = Math.min((item?.qty || 0) + qty, max);
  if (max <= 0) return toast("Maaf, stok produk ini habis", "error");
  if (item) Object.assign(item, { qty: nextQty, price: p.price, stock: p.stock });
  else cart.push({ id: p.id, qty: nextQty, name: p.name, color: p.color, price: p.price, stock: p.stock, image: firstImage(p) });
  saveCart();
  if (!silent) toast(nextQty === max && item ? `Stok tersisa ${max}, jumlah disesuaikan` : "Produk ditambahkan ke keranjang ♡");
}
const cartTotal = () => cart.reduce((n, x) => n + x.price * x.qty, 0);
const cartCount = () => cart.reduce((n, x) => n + x.qty, 0);

// ---------- Header, menu, & keranjang (sama di semua halaman) ----------
function renderShell(active = "") {
  const header = $("#siteHeader");
  if (header) header.outerHTML = `
  <div class="announcement">FREE SHIPPING untuk pembelian minimal <b id="freeMin">Rp200.000</b> <span>✦</span> Temukan warna favoritmu hari ini</div>
  <header class="site-header">
    <div class="header-inner">
      <button class="icon-btn menu-toggle" id="menuToggle" aria-label="Buka menu">☰</button>
      <a class="brand" href="index.html"><span class="brand-mark">r.</span><span>papilior<span class="brand-light">_id</span><small>MODEST FASHION STORE</small></span></a>
      <nav class="main-nav" id="mainNav">
        <a href="index.html#beranda" class="${active === "home" ? "active" : ""}">Beranda</a>
        <a href="index.html#koleksi" class="${active === "shop" ? "active" : ""}">Koleksi</a>
        <a href="index.html#tentang">Tentang Kami</a>
        <a href="index.html#kontak">Kontak</a>
        <a href="account.html" class="nav-mobile-only">Akun Saya</a>
      </nav>
      <div class="header-actions">
        <a class="account-link" id="accountLink" href="login.html">Masuk</a>
        <button class="cart-button" id="cartToggle" aria-label="Buka keranjang">♡ <span>Keranjang</span><b id="cartCount">0</b></button>
      </div>
    </div>
  </header>`;

  if (!$("#cartDrawer")) document.body.insertAdjacentHTML("beforeend", `
  <div class="overlay" id="overlay"></div>
  <aside class="cart-drawer" id="cartDrawer" aria-label="Keranjang belanja">
    <div class="drawer-head"><div><p class="eyebrow">YOUR SELECTION</p><h3>Keranjang <em>Belanja</em></h3></div><button class="close-btn" id="closeCart">✕</button></div>
    <div class="cart-items" id="cartItems"></div>
    <div class="cart-summary" id="cartSummary"><div><span>Subtotal</span><b id="cartSubtotal">Rp0</b></div><small>Ongkos kirim dihitung di halaman checkout.</small><a class="btn btn-dark checkout-btn" href="checkout.html">Checkout <span>→</span></a></div>
  </aside>
  <div class="toast" id="toast"></div>`);

  $("#menuToggle")?.addEventListener("click", () => $("#mainNav").classList.toggle("open"));
  $$(".main-nav a").forEach(a => a.addEventListener("click", () => $("#mainNav").classList.remove("open")));
  $("#cartToggle").onclick = openCart;
  $("#closeCart").onclick = closeCart;
  $("#overlay").onclick = closeCart;
  renderCart();

  if (!sb) return;
  getSettings().then(s => { const el = $("#freeMin"); if (el) el.textContent = rupiah(s.free_shipping_min); });
  getProfile().then(p => {
    const link = $("#accountLink");
    if (p) { link.textContent = p.role === "admin" ? "Admin" : "Akun"; link.href = p.role === "admin" ? "admin.html" : "account.html"; }
  });
}
function openCart() { $("#cartDrawer").classList.add("open"); $("#overlay").classList.add("show"); }
function closeCart() { $("#cartDrawer").classList.remove("open"); $("#overlay").classList.remove("show"); }
function renderCart() {
  const count = $("#cartCount"); if (count) count.textContent = cartCount();
  const wrap = $("#cartItems"), summary = $("#cartSummary");
  if (!wrap) return;
  if (!cart.length) {
    wrap.innerHTML = `<div class="empty-cart"><span>♡</span><h4>Keranjangmu masih kosong</h4><p>Yuk, temukan kerudung favoritmu.</p><a class="btn btn-dark" href="index.html#koleksi" id="continueShopping">Mulai Belanja</a></div>`;
    summary.style.display = "none";
    $("#continueShopping").onclick = closeCart;
    return;
  }
  summary.style.display = "block";
  wrap.innerHTML = cart.map(x => `<div class="cart-row"><a href="product.html?id=${x.id}"><img src="${esc(imgUrl(x.image))}" alt="${esc(x.name)}"></a><div><h4>${esc(x.name)}</h4><small>${esc(x.color)}</small><strong>${rupiah(x.price * x.qty)}</strong><div class="qty"><button data-qty="${x.id}" data-change="-1">−</button><span>${x.qty}</span><button data-qty="${x.id}" data-change="1">+</button></div></div><button class="remove-item" data-remove="${x.id}">✕</button></div>`).join("");
  $("#cartSubtotal").textContent = rupiah(cartTotal());
  $$("[data-qty]", wrap).forEach(b => b.onclick = () => {
    const x = cart.find(x => x.id === +b.dataset.qty);
    const next = x.qty + +b.dataset.change;
    if (x.stock != null && next > x.stock) return toast(`Stok tersisa ${x.stock}`);
    x.qty = next; if (x.qty < 1) cart = cart.filter(y => y.id !== x.id);
    saveCart();
  });
  $$("[data-remove]", wrap).forEach(b => b.onclick = () => { cart = cart.filter(x => x.id !== +b.dataset.remove); saveCart(); });
}

function configWarning(target) {
  if (CONFIG_READY) return false;
  (target || document.querySelector("main")).innerHTML = `<div class="setup-warning"><h3>Website belum terhubung ke database</h3><p>Isi <b>SUPABASE_URL</b> dan <b>SUPABASE_ANON_KEY</b> di file <code>config.js</code>. Lihat <b>PANDUAN-SETUP.md</b>.</p></div>`;
  return true;
}

// ---------- Midtrans Snap ----------
function loadSnap() {
  return new Promise((resolve, reject) => {
    if (window.snap) return resolve(window.snap);
    const s = document.createElement("script");
    s.src = `https://app${CFG.MIDTRANS_PRODUCTION ? "" : ".sandbox"}.midtrans.com/snap/snap.js`;
    s.setAttribute("data-client-key", CFG.MIDTRANS_CLIENT_KEY);
    s.onload = () => resolve(window.snap); s.onerror = () => reject(new Error("Gagal memuat Midtrans"));
    document.head.append(s);
  });
}
async function payWithMidtrans(orderId) {
  const { data, error } = await sb.functions.invoke("create-payment", { body: { order_id: orderId } });
  if (error || !data?.token) {
    let msg = data?.error;
    try { msg = msg || (await error.context.json()).error; } catch {}
    throw new Error(msg || "Gagal membuat pembayaran");
  }
  const snap = await loadSnap();
  return new Promise(resolve => snap.pay(data.token, {
    onSuccess: () => resolve("success"), onPending: () => resolve("pending"),
    onError: () => resolve("error"), onClose: () => resolve("close"),
  }));
}

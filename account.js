// papilior_id — akun pembeli: profil & riwayat pesanan
renderShell();
const page = $("#accountPage");
let settings, profile, orders = [];

async function init() {
  if (configWarning(page)) return;
  const user = await requireLogin(); if (!user) return;
  [settings, profile] = await Promise.all([getSettings(), getProfile()]);
  await loadOrders();
  render();
}

async function loadOrders() {
  const { data } = await sb.from("orders").select("*, order_items(*)").order("created_at", { ascending: false });
  orders = data || [];
}

function payMessage() {
  const pay = params.get("pay"), isNew = params.get("new");
  if (pay === "success") return `<div class="notice ok">Pembayaran berhasil! Terima kasih, pesananmu segera kami proses ♡</div>`;
  if (pay === "pending") return `<div class="notice">Pesanan dibuat. Selesaikan pembayaran sesuai instruksi (kode bayar/VA) sebelum batas waktu.</div>`;
  if (pay === "close" || pay === "error") return `<div class="notice">Pesanan sudah dibuat tapi belum dibayar. Klik <b>Bayar sekarang</b> di pesananmu untuk melanjutkan.</div>`;
  if (isNew) return `<div class="notice ok">Pesanan berhasil dibuat! Silakan transfer sesuai instruksi di bawah, lalu kirim bukti transfer lewat WhatsApp.</div>`;
  return "";
}

function waLink(text) { return `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(text)}`; }

function orderCard(o, open) {
  const items = o.order_items.map(it => `<div class="co-item"><img src="${esc(imgUrl(it.image_url))}" alt=""><div><b>${esc(it.product_name)}</b><small>${esc(it.color)} · ${it.qty} × ${rupiah(it.price)}</small></div><span>${rupiah(it.price * it.qty)}</span></div>`).join("");
  let action = "";
  if (o.status === "menunggu_pembayaran" && o.payment_method === "midtrans") {
    action = `<div class="order-action"><p>Selesaikan pembayaran dalam 24 jam, atau pesanan otomatis dibatalkan.</p><button class="btn btn-dark" data-pay="${o.id}">Bayar sekarang <span>→</span></button><button class="btn btn-outline" data-cancel="${o.id}">Batalkan pesanan</button></div>`;
  } else if (o.status === "menunggu_pembayaran") {
    const text = `Halo ${settings.store_name}, saya ingin konfirmasi pembayaran pesanan ${o.code} sebesar ${rupiah(o.total)}. Berikut bukti transfernya:`;
    action = `<div class="order-action"><p><b>Transfer ${rupiah(o.total)}</b> ke:</p><div class="bank-box">${esc(settings.bank_info).replace(/\n/g, "<br>")}</div><p class="muted">Setelah transfer, kirim foto bukti transfer lewat WhatsApp agar pesanan segera diproses.</p><a class="btn btn-dark" target="_blank" rel="noopener" href="${waLink(text)}">Kirim bukti via WhatsApp <span>↗</span></a><button class="btn btn-outline" data-cancel="${o.id}">Batalkan pesanan</button></div>`;
  } else if (o.status === "dikirim" && o.tracking_number) {
    action = `<div class="order-action"><p>Nomor resi: <b class="resi">${esc(o.tracking_number)}</b></p></div>`;
  }
  return `<details class="order-card" ${open ? "open" : ""} id="order-${o.id}">
    <summary><div><b>${esc(o.code)}</b><small>${formatDate(o.created_at)}</small></div>${statusBadge(o.status)}<strong>${rupiah(o.total)}</strong></summary>
    <div class="order-body">
      <div class="co-items">${items}</div>
      <div class="sum-row"><span>Subtotal</span><span>${rupiah(o.subtotal)}</span></div>
      <div class="sum-row"><span>Ongkos kirim</span><span>${o.shipping_fee ? rupiah(o.shipping_fee) : "GRATIS"}</span></div>
      <div class="sum-row total"><span>Total</span><b>${rupiah(o.total)}</b></div>
      <div class="ship-box"><b>Dikirim ke:</b> ${esc(o.recipient_name)} (${esc(o.phone)})<br>${esc(o.address)}, ${esc(o.city)} ${esc(o.postal_code)}${o.note ? `<br><i>Catatan: ${esc(o.note)}</i>` : ""}</div>
      <p class="muted">Pembayaran: ${o.payment_method === "midtrans" ? "Online (Midtrans)" : "Transfer manual"}${o.payment_type ? ` · ${esc(o.payment_type)}` : ""}${o.paid_at ? ` · dibayar ${formatDate(o.paid_at)}` : ""}</p>
      ${action}
    </div>
  </details>`;
}

function render() {
  const focus = +params.get("order");
  const pf = profile || {};
  page.innerHTML = `
  <div class="account-head"><div><p class="eyebrow">MY ACCOUNT</p><h1 class="page-title">Halo, <em>${esc(pf.full_name || "kamu")}</em></h1></div>
    <div class="account-head-actions">${pf.role === "admin" ? `<a class="btn btn-dark" href="admin.html">Admin panel</a>` : ""}<button class="btn btn-outline" id="logoutBtn">Keluar</button></div></div>
  ${payMessage()}
  <div class="account-grid">
    <section><h3 class="sub-title">Pesanan saya</h3>
      ${orders.length ? orders.map(o => orderCard(o, o.id === focus || (!focus && o === orders[0] && o.status === "menunggu_pembayaran"))).join("") : `<div class="empty-state small"><p>Belum ada pesanan.</p><a class="btn btn-dark" href="index.html#koleksi">Mulai belanja</a></div>`}
    </section>
    <aside class="panel"><h3>Profil & alamat</h3>
      <form id="profileForm" class="form-grid one">
        <label>Email<input value="${esc(pf.email || __user.email)}" disabled></label>
        <label>Nama lengkap<input name="full_name" value="${esc(pf.full_name)}"></label>
        <label>No. WhatsApp<input name="phone" value="${esc(pf.phone)}"></label>
        <label>Alamat<textarea name="address" rows="3">${esc(pf.address)}</textarea></label>
        <label>Kota / Kabupaten<input name="city" value="${esc(pf.city)}"></label>
        <label>Kode pos<input name="postal_code" value="${esc(pf.postal_code)}"></label>
        <button class="btn btn-dark wide" type="submit">Simpan profil</button>
      </form>
      <a class="small-link" href="login.html?mode=forgot">Ganti password</a>
    </aside>
  </div>`;

  $("#logoutBtn").onclick = logout;
  $("#profileForm").onsubmit = async e => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const { error } = await sb.from("profiles").update(fd).eq("id", __user.id);
    if (error) return toast(friendlyError(error), "error");
    profile = { ...profile, ...fd }; toast("Profil tersimpan ✓");
  };
  $$("[data-pay]").forEach(b => b.onclick = async () => {
    b.disabled = true;
    try {
      const r = await payWithMidtrans(+b.dataset.pay);
      if (r === "success") toast("Pembayaran berhasil ♡");
      setTimeout(async () => { await loadOrders(); render(); }, r === "success" ? 2500 : 0);
    } catch (err) { toast(friendlyError(err), "error"); b.disabled = false; }
  });
  $$("[data-cancel]").forEach(b => b.onclick = async () => {
    if (!confirm("Yakin ingin membatalkan pesanan ini?")) return;
    const { error } = await sb.rpc("cancel_my_order", { p_order_id: +b.dataset.cancel });
    if (error) return toast(friendlyError(error), "error");
    toast("Pesanan dibatalkan"); await loadOrders(); render();
  });
  if (focus) $(`#order-${focus}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

init();

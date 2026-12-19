// papilior_id — checkout: alamat, ringkasan, metode pembayaran
renderShell();
const page = $("#checkoutPage");
let settings, profile, fresh = [];

async function init() {
  if (configWarning(page)) return;
  const user = await requireLogin(); if (!user) return;
  if (!cart.length) {
    page.innerHTML = `<div class="empty-state"><span class="big-icon">♡</span><h2>Keranjangmu masih kosong</h2><p>Pilih produk dulu yuk sebelum checkout.</p><a class="btn btn-dark" href="index.html#koleksi">Mulai belanja</a></div>`;
    return;
  }
  [settings, profile] = await Promise.all([getSettings(), getProfile()]);

  // Ambil harga & stok terbaru dari database
  const { data } = await sb.from("products").select("id,name,color,price,stock,is_active,product_images(id,url,sort_order)").in("id", cart.map(x => x.id));
  const notes = [];
  cart = cart.filter(x => {
    const p = data?.find(p => p.id === x.id);
    if (!p || !p.is_active || p.stock <= 0) { notes.push(`${x.name} sudah habis dan dihapus dari keranjang`); return false; }
    if (x.qty > p.stock) { notes.push(`Jumlah ${p.name} disesuaikan dengan stok (${p.stock})`); x.qty = p.stock; }
    if (x.price !== p.price) notes.push(`Harga ${p.name} diperbarui`);
    Object.assign(x, { name: p.name, color: p.color, price: p.price, stock: p.stock, image: firstImage(p) });
    return true;
  });
  saveCart();
  if (!cart.length) return init();
  render(notes);
}

function render(notes) {
  const mt = midtransAvailable(settings);
  const pf = profile || {};
  page.innerHTML = `
  <h1 class="page-title">Checkout</h1>
  ${notes.length ? `<div class="notice">${notes.map(esc).join("<br>")}</div>` : ""}
  <form class="checkout-grid" id="coForm">
    <div class="co-left">
      <section class="panel"><h3><span>1</span> Alamat pengiriman</h3>
        <div class="form-grid">
          <label>Nama penerima<input name="recipient_name" required value="${esc(pf.full_name)}"></label>
          <label>No. WhatsApp<input name="phone" type="tel" required value="${esc(pf.phone)}" placeholder="08xxxxxxxxxx"></label>
          <label class="full">Alamat lengkap<textarea name="address" rows="3" required placeholder="Nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan">${esc(pf.address)}</textarea></label>
          <label>Kota / Kabupaten<input name="city" required value="${esc(pf.city)}"></label>
          <label>Kode pos<input name="postal_code" inputmode="numeric" value="${esc(pf.postal_code)}"></label>
          <label class="full">Catatan untuk penjual <small>(opsional)</small><input name="note" maxlength="300" placeholder="Misal: warna cadangan, jam pengiriman"></label>
          <label class="check full"><input type="checkbox" name="save" checked> Simpan alamat ini untuk belanja berikutnya</label>
        </div>
      </section>
      <section class="panel"><h3><span>2</span> Metode pembayaran</h3>
        <div class="pay-options">
          ${mt ? `<label class="pay-option"><input type="radio" name="pay" value="midtrans" checked><div><b>Bayar online</b><small>QRIS, GoPay, ShopeePay, OVO, Virtual Account (BCA, BNI, BRI, Mandiri, dll). Status pesanan otomatis terkonfirmasi.</small></div></label>` : ""}
          <label class="pay-option"><input type="radio" name="pay" value="transfer" ${mt ? "" : "checked"}><div><b>Transfer bank manual</b><small>Transfer ke rekening toko, lalu kirim bukti transfer via WhatsApp. Pesanan diproses setelah dicek admin.</small></div></label>
        </div>
      </section>
    </div>
    <aside class="panel co-summary"><h3>Ringkasan pesanan</h3>
      <div class="co-items">${cart.map(x => `<div class="co-item"><img src="${esc(imgUrl(x.image))}" alt=""><div><b>${esc(x.name)}</b><small>${esc(x.color)} · ${x.qty} × ${rupiah(x.price)}</small></div><span>${rupiah(x.price * x.qty)}</span></div>`).join("")}</div>
      <div class="sum-row"><span>Subtotal</span><b>${rupiah(cartTotal())}</b></div>
      <div class="sum-row"><span>Ongkos kirim</span><b>${shippingFor(cartTotal(), settings) ? rupiah(shippingFor(cartTotal(), settings)) : "GRATIS"}</b></div>
      ${shippingFor(cartTotal(), settings) ? `<small class="muted">Belanja ${rupiah(settings.free_shipping_min - cartTotal())} lagi untuk gratis ongkir.</small>` : ""}
      <div class="sum-row total"><span>Total</span><b>${rupiah(cartTotal() + shippingFor(cartTotal(), settings))}</b></div>
      <button class="btn btn-dark wide" type="submit" id="placeBtn">Buat Pesanan <span>→</span></button>
      <p class="form-msg" id="msg"></p>
    </aside>
  </form>`;
  $("#coForm").onsubmit = placeOrder;
}

async function placeOrder(e) {
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(e.target));
  const btn = $("#placeBtn"), msg = $("#msg");
  btn.disabled = true; msg.className = "form-msg"; msg.textContent = "Membuat pesanan...";
  try {
    const shipping = { recipient_name: fd.recipient_name, phone: fd.phone, address: fd.address, city: fd.city, postal_code: fd.postal_code, note: fd.note };
    if (fd.save) {
      await sb.from("profiles").update({ full_name: profile?.full_name || fd.recipient_name, phone: fd.phone, address: fd.address, city: fd.city, postal_code: fd.postal_code }).eq("id", __user.id);
    }
    const { data, error } = await sb.rpc("create_order", { p_items: cart.map(x => ({ id: x.id, qty: x.qty })), p_shipping: shipping, p_payment_method: fd.pay });
    if (error) throw error;
    cart = []; saveCart();

    if (fd.pay === "midtrans") {
      msg.textContent = "Membuka halaman pembayaran...";
      try {
        const result = await payWithMidtrans(data.id);
        location.href = `account.html?order=${data.id}&pay=${result}`;
      } catch (err) {
        location.href = `account.html?order=${data.id}&pay=error`;
      }
    } else {
      location.href = `account.html?order=${data.id}&new=1`;
    }
  } catch (err) {
    msg.className = "form-msg err"; msg.textContent = friendlyError(err);
    btn.disabled = false;
  }
}

init();

// papilior_id — masuk, daftar, lupa password, atur ulang password
renderShell();
const card = $("#authCard");
const next = (() => { const n = params.get("next") || ""; return /^[a-z-]+\.html(\?[^\s]*)?$/i.test(n) ? n : "account.html"; })();
const here = new URL("login.html", location.href).href;
let mode = params.get("mode") || "login";

function view() {
  const tabs = mode === "login" || mode === "register" ? `<div class="auth-tabs"><button data-mode="login" class="${mode === "login" ? "on" : ""}">Masuk</button><button data-mode="register" class="${mode === "register" ? "on" : ""}">Daftar</button></div>` : "";
  const forms = {
    login: `<h2>Selamat datang <em>kembali</em></h2><p class="muted">Masuk untuk checkout dan memantau pesananmu.</p>
      <form id="f"><label>Email<input type="email" name="email" required autocomplete="email"></label>
      <label>Password<input type="password" name="password" required autocomplete="current-password"></label>
      <button class="btn btn-dark wide" type="submit">Masuk <span>→</span></button>
      <a href="#" class="small-link" data-mode="forgot">Lupa password?</a></form>`,
    register: `<h2>Buat <em>akun baru</em></h2><p class="muted">Daftar sekali, belanja jadi lebih cepat.</p>
      <form id="f"><label>Nama lengkap<input name="full_name" required autocomplete="name"></label>
      <label>No. WhatsApp<input name="phone" type="tel" required placeholder="08xxxxxxxxxx" autocomplete="tel"></label>
      <label>Email<input type="email" name="email" required autocomplete="email"></label>
      <label>Password <small>(minimal 6 karakter)</small><input type="password" name="password" minlength="6" required autocomplete="new-password"></label>
      <button class="btn btn-dark wide" type="submit">Daftar <span>→</span></button></form>`,
    forgot: `<h2>Lupa <em>password?</em></h2><p class="muted">Masukkan email akunmu, kami kirim link untuk membuat password baru.</p>
      <form id="f"><label>Email<input type="email" name="email" required></label>
      <button class="btn btn-dark wide" type="submit">Kirim link</button>
      <a href="#" class="small-link" data-mode="login">← Kembali ke halaman masuk</a></form>`,
    reset: `<h2>Buat <em>password baru</em></h2><p class="muted">Ketik password baru untuk akunmu.</p>
      <form id="f"><label>Password baru<input type="password" name="password" minlength="6" required autocomplete="new-password"></label>
      <button class="btn btn-dark wide" type="submit">Simpan password</button></form>`,
  };
  card.innerHTML = tabs + forms[mode] + `<p class="form-msg" id="msg"></p>`;
  $$("[data-mode]", card).forEach(b => b.onclick = e => { e.preventDefault(); mode = b.dataset.mode; view(); });
  $("#f").onsubmit = submit;
}

async function submit(e) {
  e.preventDefault();
  const fd = Object.fromEntries(new FormData(e.target));
  const btn = $("button[type=submit]", e.target), msg = $("#msg");
  btn.disabled = true; msg.className = "form-msg"; msg.textContent = "Memproses...";
  try {
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email: fd.email.trim(), password: fd.password });
      if (error) throw error;
      location.href = next;
    } else if (mode === "register") {
      const { data, error } = await sb.auth.signUp({
        email: fd.email.trim(), password: fd.password,
        options: { data: { full_name: fd.full_name.trim(), phone: fd.phone.trim() }, emailRedirectTo: here + "?next=" + encodeURIComponent(next) },
      });
      if (error) throw error;
      if (data.session) { location.href = next; return; }
      if (data.user && !data.user.identities?.length) throw new Error("Email ini sudah terdaftar. Silakan masuk.");
      card.innerHTML = `<div class="empty-state"><span class="big-icon">✉</span><h2>Cek email kamu</h2><p>Kami sudah mengirim link konfirmasi ke <b>${esc(fd.email)}</b>. Klik link itu untuk mengaktifkan akun (cek juga folder Spam).</p></div>`;
    } else if (mode === "forgot") {
      const { error } = await sb.auth.resetPasswordForEmail(fd.email.trim(), { redirectTo: here + "?mode=reset" });
      if (error) throw error;
      msg.className = "form-msg ok"; msg.textContent = "Link sudah dikirim. Cek email kamu (termasuk folder Spam).";
    } else if (mode === "reset") {
      const { error } = await sb.auth.updateUser({ password: fd.password });
      if (error) throw error;
      msg.className = "form-msg ok"; msg.textContent = "Password berhasil diganti. Mengalihkan...";
      setTimeout(() => location.href = "account.html", 1200);
    }
  } catch (err) {
    msg.className = "form-msg err"; msg.textContent = friendlyError(err);
  } finally { btn.disabled = false; }
}

(async () => {
  if (configWarning(card)) return;
  sb.auth.onAuthStateChange(evt => { if (evt === "PASSWORD_RECOVERY") { mode = "reset"; view(); } });
  const u = await getUser();
  if (u && mode !== "reset") { location.href = next; return; }
  view();
})();

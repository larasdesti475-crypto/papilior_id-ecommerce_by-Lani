const rupiah = n => new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
let products=[], activeCategory='Semua', searchTerm='', cart=JSON.parse(localStorage.getItem('papiliorIdCart')||'[]');
const grid=document.getElementById('productGrid');
const cartDrawer=document.getElementById('cartDrawer');
const overlay=document.getElementById('overlay');
const quickModal=document.getElementById('quickModal');
function productImage(p){return `assets/products/${p.image_file}`}
async function init(){
 try{const res=await fetch('assets/products.json');products=await res.json();renderProducts();renderCart();}
 catch(e){grid.innerHTML='<div class="no-results">Katalog belum dapat dimuat. Pastikan folder assets ikut di-upload ke GitHub.</div>'}
}
function filteredProducts(){
 let list=products.filter(p=>(activeCategory==='Semua'||p.category===activeCategory)&&(`${p.name} ${p.color} ${p.category}`).toLowerCase().includes(searchTerm.toLowerCase()));
 const sort=document.getElementById('sortSelect').value;
 if(sort==='low')list.sort((a,b)=>a.price-b.price);
 if(sort==='high')list.sort((a,b)=>b.price-a.price);
 if(sort==='name')list.sort((a,b)=>a.name.localeCompare(b.name));
 return list;
}
function renderProducts(){
 const list=filteredProducts();
 document.getElementById('productCount').textContent=`Menampilkan ${list.length} produk`;
 if(!list.length){grid.innerHTML='<div class="no-results">Produk belum ditemukan. Coba kata kunci lain ya.</div>';return}
 grid.innerHTML=list.map(p=>`<article class="product-card" data-id="${p.id}">
 <div class="product-image"><img loading="lazy" src="${productImage(p)}" alt="${p.name}">${p.tag?`<span class="product-tag">${p.tag}</span>`:''}<button class="quick-add" data-add="${p.id}">+ Tambah ke keranjang</button></div>
 <div class="product-info"><span class="product-category">${p.category}</span><h3 class="product-name">${p.name}</h3><div class="product-price">${rupiah(p.price)} ${p.old?`<del>${rupiah(p.old)}</del>`:''}</div><div class="product-color">Warna: ${p.color}</div></div></article>`).join('');
 grid.querySelectorAll('.product-card').forEach(card=>card.addEventListener('click',e=>{if(!e.target.closest('[data-add]'))openQuick(+card.dataset.id)}));
 grid.querySelectorAll('[data-add]').forEach(btn=>btn.addEventListener('click',e=>{e.stopPropagation();addToCart(+btn.dataset.add)}));
}
function addToCart(id){const item=cart.find(x=>x.id===id);if(item)item.qty++;else cart.push({id,qty:1});saveCart();toast('Produk berhasil ditambahkan ke keranjang ♡');}
function saveCart(){localStorage.setItem('papiliorIdCart',JSON.stringify(cart));renderCart();}
function renderCart(){
 document.getElementById('cartCount').textContent=cart.reduce((n,x)=>n+x.qty,0);
 const wrap=document.getElementById('cartItems'),summary=document.getElementById('cartSummary');
 if(!cart.length){wrap.innerHTML='<div class="empty-cart"><span>♡</span><h4>Keranjangmu masih kosong</h4><p>Yuk, temukan kerudung favoritmu.</p><button class="btn btn-dark" id="continueShopping">Mulai Belanja</button></div>';summary.style.display='none';document.getElementById('continueShopping').onclick=closeCart;return}
 summary.style.display='block';
 wrap.innerHTML=cart.map(x=>{const p=products.find(p=>p.id===x.id);return `<div class="cart-row"><img src="${productImage(p)}" alt="${p.name}"><div><h4>${p.name}</h4><small>${p.color}</small><strong>${rupiah(p.price*x.qty)}</strong><div class="qty"><button data-qty="${p.id}" data-change="-1">−</button><span>${x.qty}</span><button data-qty="${p.id}" data-change="1">+</button></div></div><button class="remove-item" data-remove="${p.id}">✕</button></div>`}).join('');
 const total=cart.reduce((n,x)=>n+products.find(p=>p.id===x.id).price*x.qty,0);
 document.getElementById('cartSubtotal').textContent=rupiah(total);
 wrap.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>{const x=cart.find(x=>x.id===+b.dataset.qty);x.qty+=+b.dataset.change;if(x.qty<1)cart=cart.filter(y=>y.id!==x.id);saveCart()});
 wrap.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{cart=cart.filter(x=>x.id!==+b.dataset.remove);saveCart()});
}
function openCart(){cartDrawer.classList.add('open');overlay.classList.add('show')}
function closeCart(){cartDrawer.classList.remove('open');overlay.classList.remove('show')}
function openQuick(id){const p=products.find(x=>x.id===id);document.getElementById('quickContent').innerHTML=`<div class="quick-layout"><img src="${productImage(p)}" alt="${p.name}"><div><p class="eyebrow">${p.category.toUpperCase()}</p><h3>${p.name}</h3><p>Warna ${p.color}, pilihan cantik untuk melengkapi gaya sehari-harimu. Pilih koleksi favoritmu dan tambahkan ke keranjang.</p><div class="quick-price">${rupiah(p.price)} ${p.old?`<del style="color:#aaa;font-size:11px;font-weight:400">${rupiah(p.old)}</del>`:''}</div><button class="btn btn-dark" id="quickAdd">Tambah ke keranjang <span>＋</span></button></div></div>`;quickModal.classList.add('open');document.getElementById('quickAdd').onclick=()=>{addToCart(id);quickModal.classList.remove('open')}}
function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
document.getElementById('filters').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;activeCategory=b.dataset.category;document.querySelectorAll('.filter-chip').forEach(x=>x.classList.toggle('selected',x===b));renderProducts()});
document.getElementById('sortSelect').onchange=renderProducts;
document.getElementById('searchToggle').onclick=()=>{document.getElementById('searchBar').classList.toggle('open');document.getElementById('searchInput').focus()};
document.getElementById('closeSearch').onclick=()=>{document.getElementById('searchBar').classList.remove('open');document.getElementById('searchInput').value='';searchTerm='';renderProducts()};
document.getElementById('searchInput').oninput=e=>{searchTerm=e.target.value;renderProducts();document.getElementById('koleksi').scrollIntoView({behavior:'smooth',block:'start'})};
document.getElementById('cartToggle').onclick=openCart;
document.getElementById('closeCart').onclick=closeCart;
overlay.onclick=closeCart;
document.getElementById('closeModal').onclick=()=>quickModal.classList.remove('open');
document.getElementById('showMore').onclick=()=>{activeCategory='Semua';searchTerm='';document.getElementById('searchInput').value='';document.querySelectorAll('.filter-chip').forEach(x=>x.classList.toggle('selected',x.dataset.category==='Semua'));renderProducts();toast('Semua koleksi ditampilkan')};
document.getElementById('menuToggle').onclick=()=>document.getElementById('mainNav').classList.toggle('open');
document.querySelectorAll('.main-nav a').forEach(a=>a.onclick=()=>document.getElementById('mainNav').classList.remove('open'));
document.getElementById('checkoutBtn').onclick=()=>{
 if(!cart.length)return;
 const lines=cart.map(x=>{const p=products.find(p=>p.id===x.id);return `- ${p.name} (${p.color}) x${x.qty} = ${rupiah(p.price*x.qty)}`});
 const total=cart.reduce((n,x)=>n+products.find(p=>p.id===x.id).price*x.qty,0);
 const message=encodeURIComponent(`Halo papilior_id, saya ingin memesan:\n${lines.join('\n')}\n\nTotal: ${rupiah(total)}\n\nMohon info ketersediaan dan ongkirnya ya.`);
 // Ganti nomor WhatsApp di bawah dengan nomor toko (format internasional tanpa +).
 window.open(`https://wa.me/6281234567890?text=${message}`,'_blank');
};
document.getElementById('newsletterForm').onsubmit=e=>{e.preventDefault();document.getElementById('newsletterMessage').textContent='Terima kasih! Email kamu sudah tercatat pada demo ini ♡';document.getElementById('newsletterEmail').value=''};
init();

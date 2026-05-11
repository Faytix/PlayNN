// 🎮 Stroganov Play N.N. — Shared Frontend JS
const API = 'http://localhost:3000/api';

// ===== UTILS =====
const $ = (sel, ctx = document) => ctx?.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx?.querySelectorAll(sel) || []);

// Format price
const fmt = p => new Intl.NumberFormat('ru-RU').format(p) + ' ₽';

// Toast notifications
function toast(msg, type = 'success') {
  const c = $('#toast-container');
  if (!c) return alert(msg);
  
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <i class="fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'}"></i>
    <div><strong>${type === 'success' ? '✓' : '✕'}</strong> ${msg}</div>
    <button class="toast-close">&times;</button>
  `;
  c.appendChild(el);
  el.querySelector('.toast-close').onclick = () => el.remove();
  setTimeout(() => el.remove(), 4000);
}

// Auth helpers
function getToken() { return localStorage.getItem('token'); }
function getUser() { return JSON.parse(localStorage.getItem('user') || 'null'); }
function setAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  updateAuthUI();
}
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  updateAuthUI();
  toast('Вы вышли из аккаунта');
}

function updateAuthUI() {
  const user = getUser();
  const authLink = $('#auth-link');
  const username = $('#top-username');
  const authBtn = $('#auth-btn');
  
  if (user) {
    if (authLink) {
      authLink.href = user.role === 'admin' ? 'admin.html' : 'cabinet.html';
      authLink.querySelector('#top-username').textContent = user.name?.split(' ')[0] || 'Кабинет';
    }
    if (username) username.textContent = user.name?.split(' ')[0] || 'Кабинет';
    if (authBtn) {
      authBtn.querySelector('.auth-text').textContent = 'Профиль';
      authBtn.onclick = (e) => {
        e.preventDefault();
        window.location.href = user.role === 'admin' ? 'admin.html' : 'cabinet.html';
      };
    }
  } else {
    if (authLink) {
      authLink.href = 'login.html';
      authLink.querySelector('#top-username').textContent = 'Войти';
    }
    if (username) username.textContent = 'Войти';
    if (authBtn) {
      authBtn.querySelector('.auth-text').textContent = 'Войти';
      authBtn.onclick = (e) => {
        e.preventDefault();
        window.location.href = 'login.html';
      };
    }
  }
}

// ===== PRODUCTS =====
const demoProducts = [
  { id: 1, name: 'Spider-Man 2', price: 5490, section: 'ps5', rating: 4.9, stock: 10, badge: 'sale', image: '' },
  { id: 2, name: 'Hogwarts Legacy', price: 4290, section: 'ps5', rating: 4.8, stock: 15, badge: 'new', image: '' },
  { id: 3, name: 'Zelda: TOTK', price: 5499, section: 'switch', rating: 4.9, stock: 8, image: '' },
  { id: 4, name: 'GTA V', price: 1990, section: 'ps4', rating: 4.7, stock: 20, image: '' },
  { id: 5, name: 'FIFA 24', price: 3990, section: 'ps5', rating: 4.5, stock: 12, badge: 'sale', image: '' },
  { id: 6, name: 'Mario Kart 8', price: 4590, section: 'switch', rating: 4.8, stock: 10, image: '' },
  { id: 7, name: 'Halo Infinite', price: 2990, section: 'xbox', rating: 4.6, stock: 15, image: '' },
  { id: 8, name: 'God of War', price: 3490, section: 'ps4', rating: 4.9, stock: 8, image: '' }
];

function renderProducts(products, containerId) {
  const c = $(`#${containerId}`);
  if (!c) return;
  
  if (!products?.length) {
    c.innerHTML = '<p style="text-align:center;color:#8b949e;grid-column:1/-1">Нет товаров</p>';
    return;
  }
  
  c.innerHTML = products.map(p => `
    <article class="product-card" data-id="${p.id}" onclick="viewProduct(${p.id})">
      <div class="product-image">${p.image ? `<img src="${p.image}" alt="${p.name}">` : '🎮'}</div>
      ${p.badge ? `<div class="product-badges"><span class="badge badge-${p.badge}">${p.badge}</span></div>` : ''}
      <div class="product-info">
        <h3 class="product-title">${p.name}</h3>
        <div class="product-meta">
          <span class="product-platform">${p.section.toUpperCase()}</span>
          <span class="product-rating"><i class="fas fa-star"></i> ${p.rating}</span>
        </div>
        <div class="product-price">
          <span class="price-current">${fmt(p.price)}</span>
        </div>
      </div>
      <div class="product-footer">
        <button class="btn-add-cart" ${p.stock<1?'disabled':''} onclick="event.stopPropagation(); addToCart(${p.id})">
          ${p.stock<1?'Нет в наличии':'🛒 В корзину'}
        </button>
      </div>
    </article>
  `).join('');
}

async function loadProducts() {
  try {
    const res = await fetch(`${API}/products`, { cache: 'no-store' });
    if (!res.ok) throw new Error('API error');
    const products = await res.json();
    
    ['preorder','hits','ps5','ps4','xbox','switch','accessories'].forEach(sec => {
      renderProducts(products.filter(p => p.section === sec), `${sec}-grid`);
    });
  } catch (e) {
    console.log('⚠️ Using demo products');
    ['preorder','hits','ps5','ps4','xbox','switch','accessories'].forEach(sec => {
      renderProducts(demoProducts.filter(p => p.section === sec), `${sec}-grid`);
    });
  }
}

async function viewProduct(id) {
  const products = [...demoProducts]; // In real app: fetch from API
  const p = products.find(x => x.id === id);
  if (!p) return;
  
  const modal = document.createElement('div');
  modal.className = 'modal active';
  modal.innerHTML = `
    <div class="modal-content modal-xl">
      <button class="close-modal" onclick="this.closest('.modal').remove()">&times;</button>
      <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:30px;padding:20px">
        <div style="background:#1c2128;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:5rem">
          ${p.image ? `<img src="${p.image}" style="width:100%;border-radius:12px">` : '🎮'}
        </div>
        <div>
          <span style="background:rgba(88,166,255,.15);color:#58a6ff;padding:4px 12px;border-radius:6px;font-weight:600">${p.section.toUpperCase()}</span>
          <h2 style="margin:15px 0;font-size:1.8rem">${p.name}</h2>
          <div style="color:#ffc107;margin-bottom:15px">${'★'.repeat(Math.round(p.rating))} ${p.rating}</div>
          <div style="font-size:1.5rem;font-weight:800;color:#238636;margin-bottom:20px">${fmt(p.price)}</div>
          <p style="color:#8b949e;margin-bottom:25px">${p.description || 'Отличная игра для вашей консоли! Лицензионная версия с полной поддержкой.'}</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="addToCart(${p.id});this.closest('.modal').remove()">🛒 В корзину</button>
            <button class="btn btn-secondary" onclick="toggleWishlist(${p.id});this.classList.toggle('wishlisted')">
              <i class="far fa-heart"></i> В избранное
            </button>
          </div>
          <div style="margin-top:20px;padding-top:20px;border-top:1px solid #30363d;color:#8b949e">
            <div>📦 В наличии: ${p.stock} шт.</div>
            <div>🎁 Бонус за покупку: +${Math.floor(p.price*0.01)} ₽</div>
            <div>🚚 Доставка: от 290 ₽</div>
          </div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.onclick = e => { if (e.target === modal) modal.remove(); };
}

// ===== CART =====
let cart = JSON.parse(localStorage.getItem('cart') || '[]');

function updateCartCount() {
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const el = $('#cart-count');
  if (el) el.textContent = count;
}

function addToCart(id, qty = 1) {
  const existing = cart.find(i => i.id === id);
  if (existing) existing.qty += qty;
  else cart.push({ id, qty });
  
  localStorage.setItem('cart', JSON.stringify(cart));
  updateCartCount();
  toast('Добавлено в корзину');
}

function renderCart() {
  const items = $('#cart-items');
  const footer = $('#cart-footer');
  if (!items) return;
  
  if (!cart.length) {
    items.innerHTML = '<p class="empty-state">Ваша корзина пуста 😔</p>';
    if (footer) footer.innerHTML = '';
    return;
  }
  
  let total = 0;
  items.innerHTML = cart.map(c => {
    const p = demoProducts.find(x => x.id === c.id) || {};
    const subtotal = p.price * c.qty;
    total += subtotal;
    return `
      <div class="cart-item">
        <div class="cart-item-img">🎮</div>
        <div class="cart-item-info">
          <div class="cart-item-title">${p.name}</div>
          <div class="cart-item-meta">${fmt(p.price)} × ${c.qty}</div>
          <div class="cart-item-qty">
            <button class="qty-btn" onclick="updateCartQty(${c.id}, -1)">−</button>
            <span class="qty-val">${c.qty}</span>
            <button class="qty-btn" onclick="updateCartQty(${c.id}, 1)">+</button>
            <button class="cart-item-remove" onclick="removeFromCart(${c.id})"><i class="fas fa-trash"></i></button>
          </div>
        </div>
        <div class="cart-item-price">${fmt(subtotal)}</div>
      </div>
    `;
  }).join('');
  
  if (footer) {
    footer.innerHTML = `
      <div class="cart-summary">
        <span>Итого:</span>
        <strong id="cart-total">${fmt(total)}</strong>
      </div>
      <button class="btn btn-primary" id="checkout-btn" ${!getUser()?'disabled title="Войдите для оформления"':''}>
        Оформить заказ
      </button>
    `;
    $('#checkout-btn')?.addEventListener('click', checkout);
  }
}

function updateCartQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  item.qty = Math.max(1, item.qty + delta);
  localStorage.setItem('cart', JSON.stringify(cart));
  renderCart();
  updateCartCount();
}

function removeFromCart(id) {
  cart = cart.filter(i => i.id !== id);
  localStorage.setItem('cart', JSON.stringify(cart));
  renderCart();
  updateCartCount();
  toast('Удалено из корзины');
}

async function checkout() {
  if (!getUser()) {
    toast('Войдите для оформления заказа');
    window.location.href = 'login.html';
    return;
  }
  
  if (!cart.length) { toast('Корзина пуста'); return; }
  
  const total = cart.reduce((s, c) => {
    const p = demoProducts.find(x => x.id === c.id) || {};
    return s + p.price * c.qty;
  }, 0);
  
  const items = cart.map(c => ({ productId: c.id, quantity: c.qty }));
  
  try {
    const res = await fetch(`${API}/orders`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${getToken()}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ items, total, paymentMethod: 'card' })
    });
    
    if (res.ok) {
      cart = [];
      localStorage.setItem('cart', '[]');
      updateCartCount();
      closeModal('cart-modal');
      toast(`✓ Заказ оформлен! 🎉`);
      setTimeout(() => window.location.href = 'cabinet.html', 1500);
    } else {
      const data = await res.json();
      toast(data.error || 'Ошибка заказа', 'error');
    }
  } catch (err) {
    toast('Ошибка сервера', 'error');
  }
}

// ===== WISHLIST =====
let wishlist = JSON.parse(localStorage.getItem('wishlist') || '[]');

function toggleWishlist(id) {
  const i = wishlist.indexOf(id);
  if (i === -1) wishlist.push(id);
  else wishlist.splice(i, 1);
  localStorage.setItem('wishlist', JSON.stringify(wishlist));
  updateWishlistCount();
  toast(i === -1 ? 'Добавлено в избранное' : 'Удалено из избранного');
}

function updateWishlistCount() {
  const el = $('#wishlist-count');
  if (el) el.textContent = wishlist.length;
}

// ===== SEARCH =====
function initSearch() {
  const input = $('#search-input');
  const dropdown = $('#search-dropdown');
  const clear = $('#search-clear');
  
  if (!input) return;
  
  input.addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    clear?.classList.toggle('hidden', !q);
    
    if (!q) { dropdown.innerHTML = ''; dropdown.style.display = 'none'; return; }
    
    const results = demoProducts.filter(p => p.name.toLowerCase().includes(q)).slice(0, 6);
    
    if (results.length) {
      dropdown.innerHTML = results.map(p => `
        <div class="search-item" onclick="viewProduct(${p.id});dropdown.style.display='none';input.value=''">
          <div class="search-item-info">
            <div class="search-item-title">${p.name}</div>
            <div class="search-item-meta">${p.section.toUpperCase()} • ${fmt(p.price)}</div>
          </div>
        </div>
      `).join('');
      dropdown.style.display = 'block';
    } else {
      dropdown.innerHTML = '<div class="search-item">Ничего не найдено</div>';
      dropdown.style.display = 'block';
    }
  });
  
  clear?.addEventListener('click', () => {
    input.value = '';
    dropdown.innerHTML = '';
    dropdown.style.display = 'none';
    clear.classList.add('hidden');
  });
  
  document.addEventListener('click', e => {
    if (!e.target.closest('.header-search')) dropdown.style.display = 'none';
  });
}

// ===== MODALS =====
function openModal(id) {
  $(`#${id}`)?.classList.add('active');
  document.body.style.overflow = 'hidden';
}
function closeModal(id) {
  $(`#${id}`)?.classList.remove('active');
  document.body.style.overflow = '';
}

// ===== INIT =====
function init() {
  console.log('✅ Stroganov Play initialized');
  
  // Hide preloader
  setTimeout(() => {
    const p = $('#preloader');
    if (p) { p.classList.add('fade-out'); setTimeout(() => p.style.display = 'none', 500); }
  }, 1000);
  
  // Auth UI
  updateAuthUI();
  
  // Products
  loadProducts();
  
  // Cart
  updateCartCount();
  
  // Wishlist
  updateWishlistCount();
  
  // Search
  initSearch();
  
  // Modal close buttons
  $$('.close-modal').forEach(b => b.onclick = () => closeModal(b.closest('.modal').id));
  $$('.modal').forEach(m => m.onclick = e => { if (e.target === m) closeModal(m.id); });
  
  // Auth button
  $('#auth-btn')?.addEventListener('click', e => {
    e.preventDefault();
    const user = getUser();
    if (user) {
      window.location.href = user.role === 'admin' ? 'admin.html' : 'cabinet.html';
    } else {
      window.location.href = 'login.html';
    }
  });
  
  // Cart button
  $('#cart-btn')?.addEventListener('click', () => {
    renderCart();
    openModal('cart-modal');
  });
  
  // Wishlist button
  $('#wishlist-btn')?.addEventListener('click', () => {
    toast('Избранное в личном кабинете');
    const user = getUser();
    if (user) window.location.href = 'cabinet.html';
    else window.location.href = 'login.html';
  });
  
  // Buy form
  $('#buy-form')?.addEventListener('submit', e => {
    e.preventDefault();
    toast('✓ Заявка отправена! Мы свяжемся с вами.');
    e.target.reset();
  });
  
  // Mobile menu
  $('#mobile-menu-btn')?.addEventListener('click', () => $('#main-menu')?.classList.add('active'));
  $('#mobile-menu-close')?.addEventListener('click', () => $('#main-menu')?.classList.remove('active'));
  $$('.menu-link').forEach(l => l.onclick = () => $('#main-menu')?.classList.remove('active'));
  
  console.log('✅ init() complete');
}

// Start
document.addEventListener('DOMContentLoaded', init);

// Export for other pages
if (typeof window !== 'undefined') {
  window.SPNN = { API, getToken, getUser, logout, toast, addToCart, toggleWishlist, viewProduct };
}
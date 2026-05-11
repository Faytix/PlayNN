/* ============================================
   STROGANOV PLAY N.N. — SCRIPT.JS (FULL WORKING)
   API-connected frontend with Auth, Cart, Wishlist, Orders
   ============================================ */

// ===== CONFIG =====
const API_BASE = 'http://localhost:3000/api';
const TOKEN_KEY = 'spnn_token';
const CART_KEY = 'spnn_cart_guest';
const WISHLIST_KEY = 'spnn_wishlist_guest';

// ===== STATE =====
const state = {
  user: null,
  token: localStorage.getItem(TOKEN_KEY),
  cart: [],
  wishlist: [],
  products: [],
  filters: { section: null, priceMin: null, priceMax: null, sort: 'popular', inStock: false },
  searchQuery: ''
};

// ===== DOM CACHE =====
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

const DOM = {
  preloader: $('#preloader'),
  searchInput: $('#search-input'),
  searchClear: $('#search-clear'),
  searchDropdown: $('#search-dropdown'),
  authBtn: $('#auth-btn'),
  authModal: $('#auth-modal'),
  authContent: $('#auth-content'),
  cartBtn: $('#cart-btn'),
  cartModal: $('#cart-modal'),
  wishlistBtn: $('#wishlist-btn'),
  wishlistModal: $('#wishlist-modal'),
  productModal: $('#product-modal'),
  productDetail: $('#product-detail-content'),
  cartCount: $('#cart-count'),
  wishlistCount: $('#wishlist-count'),
  cartItems: $('#cart-items'),
  cartFooter: $('#cart-footer'),
  wishlistItems: $('#wishlist-items'),
  buyForm: $('#buy-form'),
  loginForm: $('#login-form'),
  registerForm: $('#register-form'),
  showRegister: $('#show-register'),
  showLogin: $('#show-login'),
  checkoutBtn: $('#checkout-btn'),
  topUsername: $('#top-username'),
  authText: $('.auth-text'),
  mobileMenuBtn: $('#mobile-menu-btn'),
  mobileMenuClose: $('#mobile-menu-close'),
  mainMenu: $('#main-menu'),
  toastContainer: $('#toast-container'),
  globalLoader: $('#global-loader'),
  priceMin: $('#price-min'),
  priceMax: $('#price-max'),
  sortSelect: $('#sort-select'),
  inStockOnly: $('#in-stock-only'),
  priceApply: $('#price-apply'),
  filterReset: $('#filter-reset')
};

// ===== API CLIENT =====
const api = {
  async _fetch(endpoint, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    if (state.token) headers['Authorization'] = `Bearer ${state.token}`;

    const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        this.logout();
        throw new Error('Сессия истекла. Войдите снова.');
      }
      throw new Error(data.error || 'Ошибка сервера');
    }
    return data;
  },

  // Auth
  async login(email, password) {
    const data = await this._fetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this._setAuth(data.token, data.user);
    return data;
  },

  async register(name, email, password, phone) {
    const data = await this._fetch('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, phone })
    });
    this._setAuth(data.token, data.user);
    return data;
  },

  async getMe() {
    const user = await this._fetch('/auth/me');
    state.user = user;
    return user;
  },

  async updateProfile(data) {
    return this._fetch('/auth/me', { method: 'PUT', body: JSON.stringify(data) });
  },

  _setAuth(token, user) {
    state.token = token;
    state.user = user;
    localStorage.setItem(TOKEN_KEY, token);
    _updateAuthUI();
    _loadUserData();
  },

  logout() {
    state.token = null;
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    _updateAuthUI();
    _loadGuestData();
    toast.success('Вы вышли из аккаунта');
  },

  // Products
  async getProducts(filters = {}) {
    const params = new URLSearchParams();
    if (filters.section) params.append('section', filters.section);
    if (filters.priceMin) params.append('minPrice', filters.priceMin);
    if (filters.priceMax) params.append('maxPrice', filters.priceMax);
    if (filters.inStock) params.append('inStock', 'true');
    if (filters.sort) params.append('sort', filters.sort);
    return this._fetch(`/products?${params}`);
  },

  async getProduct(id) {
    return this._fetch(`/products/${id}`);
  },

  // Wishlist
  async getWishlist() {
    if (!state.token) return _loadGuestWishlist();
    state.wishlist = await this._fetch('/wishlist');
    return state.wishlist;
  },

  async toggleWishlist(productId) {
    if (!state.token) return _toggleGuestWishlist(productId);
    const data = await this._fetch('/wishlist', {
      method: 'POST',
      body: JSON.stringify({ productId })
    });
    await this.getWishlist();
    return data;
  },

  // Cart
  async getCart() {
    if (!state.token) return _loadGuestCart();
    const data = await this._fetch('/cart');
    state.cart = data.items;
    return data;
  },

  async addToCart(productId, quantity = 1) {
    if (!state.token) return _addToGuestCart(productId, quantity);
    await this._fetch('/cart', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity })
    });
    await this.getCart();
    toast.success('Добавлено в корзину');
  },

  async updateCartItem(productId, quantity) {
    if (!state.token) return _updateGuestCartItem(productId, quantity);
    await this._fetch(`/cart/${productId}`, {
      method: 'PUT',
      body: JSON.stringify({ quantity })
    });
    await this.getCart();
  },

  async removeFromCart(productId) {
    if (!state.token) return _removeFromGuestCart(productId);
    await this._fetch(`/cart/${productId}`, { method: 'DELETE' });
    await this.getCart();
    toast.info('Удалено из корзины');
  },

  async clearCart() {
    if (!state.token) return _clearGuestCart();
    await this._fetch('/cart', { method: 'DELETE' });
    await this.getCart();
  },

  // Orders
  async getOrders() {
    return this._fetch('/orders');
  },

  async createOrder({ items, total, deliveryAddress, paymentMethod }) {
    return this._fetch('/orders', {
      method: 'POST',
      body: JSON.stringify({ items, total, deliveryAddress, paymentMethod })
    });
  },

  async cancelOrder(orderId) {
    return this._fetch(`/orders/${orderId}/cancel`, { method: 'POST' });
  },

  // Buy Request
  async sendBuyRequest(data) {
    return this._fetch('/buy-request', {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },

  // Search
  async search(query) {
    const all = await this.getProducts();
    const q = query.toLowerCase();
    return all.filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q)
    );
  }
};

// ===== GUEST DATA (LocalStorage) =====
function _loadGuestCart() {
  state.cart = JSON.parse(localStorage.getItem(CART_KEY)) || [];
  return { items: state.cart, total: _calcGuestCartTotal() };
}
function _saveGuestCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
}
function _calcGuestCartTotal() {
  return state.cart.reduce((sum, item) => {
    const p = state.products.find(x => x.id === item.productId);
    return sum + (p?.price || 0) * item.quantity;
  }, 0);
}
function _addToGuestCart(productId, quantity = 1) {
  const existing = state.cart.find(i => i.productId === productId);
  if (existing) existing.quantity += quantity;
  else state.cart.push({ productId, quantity });
  _saveGuestCart();
  toast.success('Добавлено в корзину');
}
function _updateGuestCartItem(productId, quantity) {
  const item = state.cart.find(i => i.productId === productId);
  if (item) {
    item.quantity = quantity;
    _saveGuestCart();
  }
}
function _removeFromGuestCart(productId) {
  state.cart = state.cart.filter(i => i.productId !== productId);
  _saveGuestCart();
  toast.info('Удалено из корзины');
}
function _clearGuestCart() {
  state.cart = [];
  _saveGuestCart();
}

function _loadGuestWishlist() {
  state.wishlist = JSON.parse(localStorage.getItem(WISHLIST_KEY)) || [];
  return state.wishlist;
}
function _saveGuestWishlist() {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(state.wishlist));
}
function _toggleGuestWishlist(productId) {
  const i = state.wishlist.indexOf(productId);
  if (i === -1) state.wishlist.push(productId);
  else state.wishlist.splice(i, 1);
  _saveGuestWishlist();
  return { inWishlist: i === -1 };
}

function _loadGuestData() {
  _loadGuestCart();
  _loadGuestWishlist();
  _updateCounts();
}

// ===== UI HELPERS =====
function toast(type, title, message) {
  if (!DOM.toastContainer) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <i class="fas ${type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-exclamation-circle' : 'fa-info-circle'}"></i>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      ${message ? `<div class="toast-message">${message}</div>` : ''}
    </div>
    <button class="toast-close">&times;</button>
  `;
  DOM.toastContainer.appendChild(el);
  
  el.querySelector('.toast-close').onclick = () => el.remove();
  setTimeout(() => el.remove(), 5000);
}
toast.success = (msg) => toast('success', 'Готово!', msg);
toast.error = (msg) => toast('error', 'Ошибка', msg);
toast.info = (msg) => toast('info', 'Инфо', msg);

function showLoader() { DOM.globalLoader?.classList.add('active'); }
function hideLoader() { DOM.globalLoader?.classList.remove('active'); }

function closeModal(modal) {
  if (modal) {
    modal.classList.remove('active');
    document.body.classList.remove('modal-open');
  }
}
function openModal(modal) {
  if (modal) {
    modal.classList.add('active');
    document.body.classList.add('modal-open');
  }
}

function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
}

function escapeHTML(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== PRODUCT RENDERING =====
function renderProducts(products, containerId) {
  const container = $(`#${containerId}`);
  if (!container) return;
  
  if (!products.length) {
    container.innerHTML = '<p class="empty-state">Ничего не найдено 😔</p>';
    return;
  }
  
  container.innerHTML = products.map(p => _productCardHTML(p)).join('');
  _attachProductEvents(container);
}

function _productCardHTML(p) {
  const inWishlist = state.wishlist.some(w => 
    typeof w === 'object' ? w.id === p.id : w === p.id
  );
  const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
  
  return `
    <article class="product-card" data-id="${p.id}">
      <div class="product-image">
        <img src="${p.image || 'images/placeholder.jpg'}" alt="${escapeHTML(p.name)}" loading="lazy">
        ${p.badge ? `<span class="badge badge-${p.badge}">${p.badge.toUpperCase()}</span>` : ''}
        ${discount > 0 ? `<span class="badge badge-sale">-${discount}%</span>` : ''}
        <div class="product-actions">
          <button class="product-action-btn btn-quick-view" title="Быстрый просмотр">
            <i class="fas fa-eye"></i>
          </button>
          <button class="product-action-btn btn-wishlist ${inWishlist ? 'wishlisted' : ''}" title="В избранное">
            <i class="${inWishlist ? 'fas' : 'far'} fa-heart"></i>
          </button>
        </div>
      </div>
      <div class="product-info">
        <h3 class="product-title">${escapeHTML(p.name)}</h3>
        <div class="product-meta">
          <span class="product-platform">${p.section?.toUpperCase()}</span>
          <span class="product-rating">
            <i class="fas fa-star"></i> ${p.rating?.toFixed(1) || '4.5'}
          </span>
        </div>
        <div class="product-price">
          <span class="price-current">${formatPrice(p.price)}</span>
          ${p.old_price ? `<span class="price-old">${formatPrice(p.old_price)}</span>` : ''}
          ${discount > 0 ? `<span class="price-discount">-${discount}%</span>` : ''}
        </div>
      </div>
      <div class="product-footer">
        <button class="btn-add-cart" ${p.stock < 1 ? 'disabled' : ''}>
          ${p.stock < 1 ? 'Нет в наличии' : p.stock <= 3 ? 'Осталось мало' : 'В корзину'}
        </button>
        ${p.stock <= 3 && p.stock > 0 ? `<div class="stock-status low-stock">⚡ Быстро заканчивается</div>` : ''}
        ${p.stock < 1 ? `<div class="stock-status out-stock">❌ Нет в наличии</div>` : ''}
      </div>
    </article>
  `;
}

function _attachProductEvents(container) {
  $$('.btn-add-cart', container).forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const card = btn.closest('.product-card');
      const id = +card.dataset.id;
      showLoader();
      try {
        await api.addToCart(id);
        _updateCounts();
      } catch (err) { /* toast already shown */ }
      hideLoader();
    };
  });
  
  $$('.btn-wishlist', container).forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const card = btn.closest('.product-card');
      const id = +card.dataset.id;
      showLoader();
      try {
        const data = await api.toggleWishlist(id);
        btn.classList.toggle('wishlisted', data.inWishlist);
        btn.querySelector('i').className = data.inWishlist ? 'fas fa-heart' : 'far fa-heart';
        _updateCounts();
      } catch (err) { /* toast already shown */ }
      hideLoader();
    };
  });
  
  $$('.btn-quick-view', container).forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const card = btn.closest('.product-card');
      const id = +card.dataset.id;
      _openProductDetail(id);
    };
  });
  
  // Click on card opens detail
  $$('.product-card', container).forEach(card => {
    card.onclick = (e) => {
      if (e.target.closest('button')) return;
      const id = +card.dataset.id;
      _openProductDetail(id);
    };
  });
}

async function _openProductDetail(productId) {
  showLoader();
  try {
    const p = await api.getProduct(productId);
    const inWishlist = state.wishlist.some(w => 
      typeof w === 'object' ? w.id === p.id : w === p.id
    );
    const inCart = state.cart.some(c => c.productId === p.id);
    const discount = p.old_price ? Math.round((1 - p.price / p.old_price) * 100) : 0;
    
    DOM.productDetail.innerHTML = `
      <div class="product-detail">
        <div class="product-detail-img">
          <img src="${p.image || 'images/placeholder.jpg'}" alt="${escapeHTML(p.name)}">
        </div>
        <div class="product-detail-info">
          <span class="product-detail-platform">${p.section?.toUpperCase()}</span>
          <h2>${escapeHTML(p.name)}</h2>
          <div class="product-rating">
            ${'⭐'.repeat(Math.round(p.rating || 4))} 
            <span style="color:var(--text-dim)">(${p.rating?.toFixed(1) || '4.5'})</span>
          </div>
          <div class="product-detail-price">
            <span class="price-current">${formatPrice(p.price)}</span>
            ${p.old_price ? `<span class="price-old">${formatPrice(p.old_price)}</span>` : ''}
            ${discount > 0 ? `<span class="price-discount">-${discount}%</span>` : ''}
          </div>
          <div class="product-detail-stock ${p.stock > 0 ? 'in-stock' : 'out-stock'}">
            ${p.stock > 0 ? `✅ В наличии: ${p.stock} шт.` : '❌ Нет в наличии'}
          </div>
          <p style="color:var(--text-dim);margin:15px 0">${escapeHTML(p.description || 'Описание товара')}</p>
          
          <div class="product-detail-actions">
            <button class="btn btn-primary btn-add-cart-detail" ${p.stock < 1 ? 'disabled' : ''}>
              ${inCart ? '✓ В корзине' : '🛒 В корзину'}
            </button>
            <button class="btn btn-secondary btn-wishlist-detail ${inWishlist ? 'wishlisted' : ''}">
              <i class="${inWishlist ? 'fas' : 'far'} fa-heart"></i>
              ${inWishlist ? 'В избранном' : 'В избранное'}
            </button>
          </div>
          
          ${state.user ? `
            <div class="product-detail-meta">
              <div class="meta-row"><span>Бонусы за покупку:</span><strong>+${Math.floor(p.price * 0.01)} 🎁</strong></div>
              <div class="meta-row"><span>Доставка:</span><strong>от 290 ₽</strong></div>
              <div class="meta-row"><span>Гарантия:</span><strong>14 дней</strong></div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
    
    // Attach detail events
    $('.btn-add-cart-detail').onclick = async () => {
      showLoader();
      try {
        await api.addToCart(p.id);
        _updateCounts();
        $('.btn-add-cart-detail').textContent = '✓ В корзине';
        $('.btn-add-cart-detail').disabled = true;
      } catch (err) {}
      hideLoader();
    };
    
    $('.btn-wishlist-detail').onclick = async () => {
      showLoader();
      try {
        const data = await api.toggleWishlist(p.id);
        const btn = $('.btn-wishlist-detail');
        btn.classList.toggle('wishlisted', data.inWishlist);
        btn.querySelector('i').className = data.inWishlist ? 'fas fa-heart' : 'far fa-heart';
        btn.innerHTML = `<i class="${data.inWishlist ? 'fas' : 'far'} fa-heart"></i> ${data.inWishlist ? 'В избранном' : 'В избранное'}`;
        _updateCounts();
      } catch (err) {}
      hideLoader();
    };
    
    openModal(DOM.productModal);
  } catch (err) {
    toast.error('Не удалось загрузить товар');
  }
  hideLoader();
}

// ===== CART RENDERING =====
function renderCart() {
  if (!state.cart.length) {
    DOM.cartItems.innerHTML = '<p class="empty-state">Ваша корзина пуста 😔<br><a href="#hits" onclick="closeModal(document.getElementById(\'cart-modal\'))">Перейти к покупкам</a></p>';
    DOM.cartFooter.innerHTML = '';
    DOM.checkoutBtn?.setAttribute('disabled', 'true');
    return;
  }
  
  DOM.cartItems.innerHTML = state.cart.map(item => {
    const p = state.products.find(x => x.id === item.productId) || {};
    return `
      <div class="cart-item">
        <img class="cart-item-img" src="${p.image || 'images/placeholder.jpg'}" alt="${escapeHTML(p.name)}">
        <div class="cart-item-info">
          <div class="cart-item-title">${escapeHTML(p.name)}</div>
          <div class="cart-item-meta">${p.section?.toUpperCase()} • ${formatPrice(p.price)}</div>
          <div class="cart-item-qty">
            <button class="qty-btn" data-action="dec" data-id="${p.id}">−</button>
            <span class="qty-val">${item.quantity}</span>
            <button class="qty-btn" data-action="inc" data-id="${p.id}">+</button>
            <button class="cart-item-remove" data-id="${p.id}"><i class="fas fa-trash"></i></button>
          </div>
        </div>
        <div class="cart-item-price">${formatPrice(p.price * item.quantity)}</div>
      </div>
    `;
  }).join('');
  
  const total = state.cart.reduce((sum, item) => {
    const p = state.products.find(x => x.id === item.productId);
    return sum + (p?.price || 0) * item.quantity;
  }, 0);
  
  DOM.cartFooter.innerHTML = `
    <div class="cart-summary">
      <span>Итого:</span>
      <strong id="cart-total">${formatPrice(total)}</strong>
    </div>
    <button class="btn btn-primary" id="checkout-btn" ${!state.user ? 'title="Войдите для оформления"' : ''}>
      Оформить заказ
    </button>
  `;
  
  // Attach cart events
  $$('.qty-btn', DOM.cartItems).forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const id = +btn.dataset.id;
      const action = btn.dataset.action;
      const item = state.cart.find(i => i.productId === id);
      if (!item) return;
      
      const newQty = action === 'inc' ? item.quantity + 1 : Math.max(1, item.quantity - 1);
      showLoader();
      try {
        await api.updateCartItem(id, newQty);
        renderCart();
        _updateCounts();
      } catch (err) {}
      hideLoader();
    };
  });
  
  $$('.cart-item-remove', DOM.cartItems).forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const id = +btn.dataset.id;
      showLoader();
      try {
        await api.removeFromCart(id);
        renderCart();
        _updateCounts();
      } catch (err) {}
      hideLoader();
    };
  });
  
  $('#checkout-btn')?.addEventListener('click', _handleCheckout);
}

async function _handleCheckout() {
  if (!state.user) {
    toast.info('Войдите для оформления заказа');
    openModal(DOM.authModal);
    return;
  }
  
  if (!state.cart.length) {
    toast.error('Корзина пуста');
    return;
  }
  
  showLoader();
  try {
    const total = state.cart.reduce((sum, item) => {
      const p = state.products.find(x => x.id === item.productId);
      return sum + (p?.price || 0) * item.quantity;
    }, 0);
    
    const items = state.cart.map(i => ({
      productId: i.productId,
      quantity: i.quantity
    }));
    
    const result = await api.createOrder({
      items,
      total,
      deliveryAddress: prompt('📍 Введите адрес доставки:') || '',
      paymentMethod: 'card'
    });
    
    closeModal(DOM.cartModal);
    toast.success(`✅ Заказ №${result.orderId} оформлен!` + 
      (result.bonusEarned ? ` +${result.bonusEarned} бонусов 🎁` : ''));
    
    // Refresh cart
    await api.getCart();
    _updateCounts();
    
  } catch (err) {
    toast.error(err.message);
  }
  hideLoader();
}

// ===== WISHLIST RENDERING =====
function renderWishlist() {
  if (!state.wishlist.length) {
    DOM.wishlistItems.innerHTML = '<p class="empty-state">Пока ничего не добавлено ❤️</p>';
    return;
  }
  
  DOM.wishlistItems.innerHTML = state.wishlist.map(p => {
    const prod = typeof p === 'object' ? p : state.products.find(x => x.id === p);
    if (!prod) return '';
    return `
      <div class="cart-item">
        <img class="cart-item-img" src="${prod.image || 'images/placeholder.jpg'}" alt="${escapeHTML(prod.name)}">
        <div class="cart-item-info">
          <div class="cart-item-title">${escapeHTML(prod.name)}</div>
          <div class="cart-item-meta">${prod.section?.toUpperCase()} • ${formatPrice(prod.price)}</div>
        </div>
        <div class="flex-center gap-1">
          <button class="btn-sm btn-outline btn-add-from-wishlist" data-id="${prod.id}">В корзину</button>
          <button class="product-action-btn btn-remove-wishlist" data-id="${prod.id}"><i class="fas fa-times"></i></button>
        </div>
      </div>
    `;
  }).join('');
  
  $$('.btn-add-from-wishlist').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const id = +btn.dataset.id;
      showLoader();
      try {
        await api.addToCart(id);
        _updateCounts();
        toast.success('Добавлено в корзину');
      } catch (err) {}
      hideLoader();
    };
  });
  
  $$('.btn-remove-wishlist').forEach(btn => {
    btn.onclick = async (e) => {
      e.stopPropagation();
      const id = +btn.dataset.id;
      showLoader();
      try {
        await api.toggleWishlist(id);
        await api.getWishlist();
        renderWishlist();
        _updateCounts();
      } catch (err) {}
      hideLoader();
    };
  });
}

// ===== SEARCH =====
async function handleSearch(query) {
  if (!query.trim()) {
    DOM.searchDropdown.innerHTML = '';
    DOM.searchDropdown.style.display = 'none';
    return;
  }
  
  showLoader();
  try {
    const results = await api.search(query);
    if (!results.length) {
      DOM.searchDropdown.innerHTML = '<div class="search-item">Ничего не найдено</div>';
    } else {
      DOM.searchDropdown.innerHTML = results.slice(0, 6).map(p => `
        <div class="search-item" data-id="${p.id}">
          <img class="search-item-img" src="${p.image || 'images/placeholder.jpg'}" alt="">
          <div class="search-item-info">
            <div class="search-item-title">${escapeHTML(p.name)}</div>
            <div class="search-item-meta">${p.section?.toUpperCase()}</div>
          </div>
          <div class="search-item-price">${formatPrice(p.price)}</div>
        </div>
      `).join('');
    }
    DOM.searchDropdown.style.display = 'block';
    
    // Attach click events
    $$('.search-item', DOM.searchDropdown).forEach(item => {
      item.onclick = () => {
        const id = +item.dataset.id;
        DOM.searchInput.value = '';
        DOM.searchDropdown.style.display = 'none';
        _openProductDetail(id);
      };
    });
  } catch (err) {
    DOM.searchDropdown.innerHTML = '<div class="search-item">Ошибка поиска</div>';
  }
  hideLoader();
}

// ===== FILTERS =====
async function applyFilters() {
  showLoader();
  try {
    state.filters.priceMin = DOM.priceMin?.value || null;
    state.filters.priceMax = DOM.priceMax?.value || null;
    state.filters.sort = DOM.sortSelect?.value || 'popular';
    state.filters.inStock = DOM.inStockOnly?.checked || false;
    
    const products = await api.getProducts(state.filters);
    state.products = products;
    
    // Re-render all sections
    const sections = ['preorder', 'hits', 'ps5', 'ps4', 'xbox', 'switch', 'accessories'];
    sections.forEach(sec => {
      const filtered = state.filters.section 
        ? products.filter(p => p.section === state.filters.section)
        : products.filter(p => p.section === sec);
      renderProducts(filtered, `${sec}-grid`);
    });
  } catch (err) {
    toast.error('Ошибка фильтрации');
  }
  hideLoader();
}

function resetFilters() {
  if (DOM.priceMin) DOM.priceMin.value = '';
  if (DOM.priceMax) DOM.priceMax.value = '';
  if (DOM.sortSelect) DOM.sortSelect.value = 'popular';
  if (DOM.inStockOnly) DOM.inStockOnly.checked = false;
  state.filters = { section: null, priceMin: null, priceMax: null, sort: 'popular', inStock: false };
  applyFilters();
}

// ===== AUTH UI =====
function _updateAuthUI() {
  if (state.user) {
    DOM.authBtn?.classList.add('authenticated');
    DOM.authText.textContent = state.user.name?.split(' ')[0] || 'Профиль';
    DOM.topUsername.textContent = state.user.name || 'Кабинет';
    if (DOM.authBtn) DOM.authBtn.title = 'Личный кабинет';
  } else {
    DOM.authBtn?.classList.remove('authenticated');
    DOM.authText.textContent = 'Войти';
    DOM.topUsername.textContent = 'Кабинет';
    if (DOM.authBtn) DOM.authBtn.title = 'Авторизация';
  }
}

async function _loadUserData() {
  if (!state.token) return;
  showLoader();
  try {
    await Promise.all([
      api.getMe().catch(() => {}),
      api.getCart().catch(() => {}),
      api.getWishlist().catch(() => {})
    ]);
    _updateCounts();
    renderCart();
    renderWishlist();
  } catch (err) {
    console.error('Load user data error:', err);
  }
  hideLoader();
}

// ===== COUNTS =====
function _updateCounts() {
  const cartQty = state.cart.reduce((s, i) => s + (i.quantity || i.qty || 1), 0);
  const wishQty = Array.isArray(state.wishlist) ? state.wishlist.length : 0;
  
  if (DOM.cartCount) DOM.cartCount.textContent = cartQty;
  if (DOM.wishlistCount) DOM.wishlistCount.textContent = wishQty;
}

// ===== EVENT INIT =====
function initUIEvents() {
  // Preloader
  if (DOM.preloader) {
    setTimeout(() => {
      DOM.preloader.classList.add('fade-out');
      setTimeout(() => DOM.preloader.style.display = 'none', 400);
    }, 500);
  }
  
  // Search
  let searchTimeout;
  DOM.searchInput?.addEventListener('input', (e) => {
    DOM.searchClear?.classList.toggle('hidden', !e.target.value);
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => handleSearch(e.target.value), 300);
  });
  
  DOM.searchClear?.addEventListener('click', () => {
    DOM.searchInput.value = '';
    DOM.searchClear.classList.add('hidden');
    DOM.searchDropdown.style.display = 'none';
  });
  
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header-search')) {
      DOM.searchDropdown.style.display = 'none';
    }
  });
  
  // Auth modal toggle
  DOM.authBtn?.addEventListener('click', async (e) => {
    e.preventDefault();
    if (state.user) {
      window.location.href = 'cabinet.html';
    } else {
      openModal(DOM.authModal);
      _renderAuthForm('login');
    }
  });
  
  // Auth form switch
  DOM.showRegister?.addEventListener('click', (e) => {
    e.preventDefault();
    _renderAuthForm('register');
  });
  DOM.showLogin?.addEventListener('click', (e) => {
    e.preventDefault();
    _renderAuthForm('login');
  });
  
  // Login
  DOM.loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#login-email')?.value;
    const password = $('#login-password')?.value;
    if (!email || !password) return toast.error('Заполните все поля');
    
    showLoader();
    try {
      await api.login(email, password);
      closeModal(DOM.authModal);
      toast.success(`Добро пожаловать, ${state.user?.name}!`);
      DOM.loginForm.reset();
    } catch (err) {
      // toast already shown
    }
    hideLoader();
  });
  
  // Register
  DOM.registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#reg-name')?.value;
    const email = $('#reg-email')?.value;
    const password = $('#reg-password')?.value;
    const phone = $('#reg-phone')?.value;
    
    if (!name || !email || !password) return toast.error('Заполните обязательные поля');
    
    showLoader();
    try {
      await api.register(name, email, password, phone);
      closeModal(DOM.authModal);
      toast.success('Регистрация успешна!');
      DOM.registerForm.reset();
    } catch (err) {
      // toast already shown
    }
    hideLoader();
  });
  
  // Toggle password visibility
  $$('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = $(`#${btn.dataset.target}`);
      if (target) {
        target.type = target.type === 'password' ? 'text' : 'password';
        btn.textContent = target.type === 'password' ? '👁️' : '🙈';
      }
    });
  });
  
  // Cart modal
  DOM.cartBtn?.addEventListener('click', async () => {
    showLoader();
    try {
      await api.getCart();
      renderCart();
      openModal(DOM.cartModal);
    } catch (err) {}
    hideLoader();
  });
  
  // Wishlist modal
  DOM.wishlistBtn?.addEventListener('click', async () => {
    showLoader();
    try {
      await api.getWishlist();
      renderWishlist();
      openModal(DOM.wishlistModal);
    } catch (err) {}
    hideLoader();
  });
  
  // Close modals
  $$('.close-modal').forEach(btn => {
    btn.addEventListener('click', () => {
      closeModal(btn.closest('.modal'));
    });
  });
  
  // Close on outside click
  [DOM.authModal, DOM.cartModal, DOM.wishlistModal, DOM.productModal].forEach(modal => {
    modal?.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });
  
  // Mobile menu
  DOM.mobileMenuBtn?.addEventListener('click', () => {
    DOM.mainMenu?.classList.add('active');
  });
  DOM.mobileMenuClose?.addEventListener('click', () => {
    DOM.mainMenu?.classList.remove('active');
  });
  
  // Menu links close mobile menu
  $$('.menu-link').forEach(link => {
    link.addEventListener('click', () => {
      DOM.mainMenu?.classList.remove('active');
    });
  });
  
  // Filters
  DOM.priceApply?.addEventListener('click', applyFilters);
  DOM.filterReset?.addEventListener('click', resetFilters);
  DOM.sortSelect?.addEventListener('change', applyFilters);
  
  // Buy form
  DOM.buyForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = {
      name: DOM.buyForm.name?.value,
      phone: DOM.buyForm.phone?.value,
      item: DOM.buyForm.item?.value,
      desiredPrice: DOM.buyForm.price?.value || null,
      message: DOM.buyForm.message?.value || null
    };
    
    showLoader();
    try {
      await api.sendBuyRequest(formData);
      toast.success('Заявка отправена! Мы свяжемся с вами.');
      DOM.buyForm.reset();
    } catch (err) {}
    hideLoader();
  });
  
  // Keyboard navigation
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal.active').forEach(modal => closeModal(modal));
    }
  });
}

// ===== AUTH FORM RENDERER =====
function _renderAuthForm(type) {
  if (type === 'login') {
    $('#login-form')?.classList.remove('hidden');
    $('#register-form')?.classList.add('hidden');
    $('#register-switch')?.classList.remove('hidden');
    $('#auth-title').textContent = 'Вход в аккаунт';
  } else {
    $('#login-form')?.classList.add('hidden');
    $('#register-form')?.classList.remove('hidden');
    $('#register-switch')?.classList.add('hidden');
    $('#auth-title').textContent = 'Регистрация';
  }
}

// ===== INITIAL LOAD =====
async function init() {
  showLoader();
  try {
    // Load products first
    state.products = await api.getProducts();
    
    // Render all sections
    const sections = ['preorder', 'hits', 'ps5', 'ps4', 'xbox', 'switch', 'accessories'];
    sections.forEach(sec => {
      const filtered = state.products.filter(p => p.section === sec);
      renderProducts(filtered, `${sec}-grid`);
    });
    
    // Load user data if authenticated
    if (state.token) {
      await _loadUserData();
    } else {
      _loadGuestData();
    }
    
    // Update UI
    _updateAuthUI();
    _updateCounts();
    
  } catch (err) {
    console.error('Init error:', err);
    toast.error('Не удалось загрузить данные');
  }
  hideLoader();
}

// ===== START =====
document.addEventListener('DOMContentLoaded', () => {
  initUIEvents();
  init();
});

// ===== EXPORTS FOR CABINET PAGE =====
if (typeof window !== 'undefined') {
  window.SPNN = { api, state, toast, closeModal, openModal };
}
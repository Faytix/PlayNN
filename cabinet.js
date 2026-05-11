/* ============================================
   STROGANOV PLAY N.N. — CABINET.JS (FULL WORKING)
   Личный кабинет: профиль, заказы, избранное, бонусы
   Подключено к API: http://localhost:3000/api
   ============================================ */

// ===== CONFIG =====
const API_BASE = 'http://localhost:3000/api';
const TOKEN_KEY = 'spnn_token';

// ===== STATE =====
const state = {
  token: localStorage.getItem(TOKEN_KEY),
  user: null,
  orders: [],
  wishlist: [],
  bonuses: 0
};

// ===== DOM CACHE =====
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

const DOM = {
  // Blocks
  authBlock: $('#auth-block'),
  registerBlock: $('#register-block'),
  dashboardBlock: $('#dashboard-block'),
  
  // Auth forms
  loginForm: $('#login-form'),
  registerForm: $('#register-form'),
  
  // Profile
  userName: $('.user-name'),
  userEmail: $('.user-email'),
  userRole: $('.user-role'),
  userBonus: $('.bonus-amount'),
  
  // Lists
  ordersList: $('.orders-list'),
  wishlistList: $('.wishlist-list'),
  
  // UI
  globalLoader: $('#global-loader'),
  toastContainer: $('#toast-container'),
  logoutBtn: $('#logout-btn'),
  
  // Navigation
  navLinks: $$('[data-section]'),
  sections: $$('.content-section')
};

// ===== API CLIENT =====
const api = {
  async request(endpoint, options = {}) {
    // Show loader
    if (DOM.globalLoader) DOM.globalLoader.style.display = 'flex';
    
    try {
      const headers = {
        'Content-Type': 'application/json',
        ...(state.token && { Authorization: `Bearer ${state.token}` }),
        ...options.headers
      };
      
      const res = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers
      });
      
      const data = await res.json().catch(() => ({}));
      
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          this.logout();
          throw new Error('Сессия истекла');
        }
        throw new Error(data.error || data.message || 'Ошибка API');
      }
      
      return data;
    } catch (err) {
      console.error(`API ${endpoint}:`, err);
      toast.error(err.message);
      throw err;
    } finally {
      // Hide loader
      if (DOM.globalLoader) DOM.globalLoader.style.display = 'none';
    }
  },
  
  // Auth
  async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN_KEY, data.token);
    return data;
  },
  
  async register(name, email, password, phone) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password, phone })
    });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN_KEY, data.token);
    return data;
  },
  
  async getMe() {
    const user = await this.request('/auth/me');
    state.user = user;
    return user;
  },
  
  async updateProfile(data) {
    return this.request('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  },
  
  logout() {
    state.token = null;
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    showBlock('auth-block');
    toast.success('Вы вышли из аккаунта');
  },
  
  // Orders
  async getOrders() {
    const orders = await this.request('/orders');
    state.orders = orders;
    return orders;
  },
  
  async cancelOrder(orderId) {
    return this.request(`/orders/${orderId}/cancel`, { method: 'POST' });
  },
  
  // Wishlist
  async getWishlist() {
    const items = await this.request('/wishlist');
    state.wishlist = items;
    return items;
  },
  
  async removeFromWishlist(productId) {
    return this.request(`/wishlist/${productId}`, { method: 'DELETE' });
  },
  
  // Bonuses (using user.bonus from /me endpoint)
  getBonuses() {
    return state.user?.bonus || 0;
  }
};

// ===== TOAST NOTIFICATIONS =====
function toast(type, message) {
  if (!DOM.toastContainer) {
    alert(`${type === 'error' ? '❌' : '✅'} ${message}`);
    return;
  }
  
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i>
    <span>${escapeHTML(message)}</span>
    <button class="toast-close">&times;</button>
  `;
  
  DOM.toastContainer.appendChild(el);
  
  // Auto remove
  const remove = () => {
    el.style.opacity = '0';
    el.style.transform = 'translateX(30px)';
    setTimeout(() => el.remove(), 300);
  };
  
  el.querySelector('.toast-close').onclick = remove;
  setTimeout(remove, 4000);
}
toast.success = (msg) => toast('success', msg);
toast.error = (msg) => toast('error', msg);

// ===== UI HELPERS =====
function showBlock(blockId) {
  // Hide all blocks
  ['auth-block', 'register-block', 'dashboard-block'].forEach(id => {
    const el = $(`#${id}`);
    if (el) el.style.display = 'none';
  });
  
  // Show target
  const target = $(`#${blockId}`);
  if (target) {
    target.style.display = 'block';
    // Add fade animation
    target.style.animation = 'fadeIn 0.3s ease';
  }
}

function showSection(sectionId) {
  DOM.sections.forEach(s => s.classList.remove('active'));
  const section = $(`#${sectionId}`);
  if (section) section.classList.add('active');
  
  // Update nav active state
  DOM.navLinks.forEach(link => {
    link.classList.toggle('active', link.dataset.section === sectionId);
  });
}

function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU').format(price) + ' ₽';
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('ru-RU', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  });
}

function getStatusBadge(status) {
  const map = {
    pending: { text: 'Новый', class: 'status-pending' },
    processing: { text: 'В обработке', class: 'status-processing' },
    shipped: { text: 'Отправлен', class: 'status-shipped' },
    delivered: { text: 'Доставлен', class: 'status-delivered' },
    cancelled: { text: 'Отменён', class: 'status-cancelled' }
  };
  const s = map[status] || { text: status, class: '' };
  return `<span class="order-status ${s.class}">${s.text}</span>`;
}

function escapeHTML(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== AUTH =====
async function initAuth() {
  if (!state.token) {
    showBlock('auth-block');
    return;
  }
  
  try {
    await api.getMe();
    await loadDashboard();
  } catch (err) {
    api.logout();
  }
}

function initAuthForms() {
  // Login form
  DOM.loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#login-email')?.value;
    const password = $('#login-password')?.value;
    
    if (!email || !password) {
      toast.error('Заполните email и пароль');
      return;
    }
    
    try {
      await api.login(email, password);
      toast.success(`Добро пожаловать, ${state.user?.name}!`);
      DOM.loginForm.reset();
    } catch (err) {
      // toast already shown by api
    }
  });
  
  // Register form
  DOM.registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#reg-name')?.value;
    const email = $('#reg-email')?.value;
    const password = $('#reg-password')?.value;
    const phone = $('#reg-phone')?.value;
    
    if (!name || !email || !password) {
      toast.error('Заполните обязательные поля');
      return;
    }
    
    try {
      await api.register(name, email, password, phone);
      toast.success('Регистрация успешна!');
      DOM.registerForm.reset();
    } catch (err) {
      // toast already shown
    }
  });
  
  // Toggle password visibility
  $$('.toggle-password').forEach(btn => {
    btn?.addEventListener('click', () => {
      const target = $(`#${btn.dataset.target}`);
      if (target) {
        target.type = target.type === 'password' ? 'text' : 'password';
        btn.textContent = target.type === 'password' ? '👁️' : '🙈';
      }
    });
  });
  
  // Switch between login/register
  $('#show-register')?.addEventListener('click', (e) => {
    e.preventDefault();
    showBlock('register-block');
  });
  
  $('#show-login')?.addEventListener('click', (e) => {
    e.preventDefault();
    showBlock('auth-block');
  });
  
  // Logout
  DOM.logoutBtn?.addEventListener('click', () => {
    if (confirm('Выйти из аккаунта?')) {
      api.logout();
    }
  });
}

// ===== DASHBOARD =====
async function loadDashboard() {
  showBlock('dashboard-block');
  renderProfile();
  
  // Load all data in parallel
  await Promise.all([
    loadOrders().catch(err => console.error('Orders:', err)),
    loadWishlist().catch(err => console.error('Wishlist:', err))
  ]);
  
  renderBonuses();
}

function renderProfile() {
  if (!state.user) return;
  
  if (DOM.userName) DOM.userName.textContent = state.user.name || 'Пользователь';
  if (DOM.userEmail) DOM.userEmail.textContent = state.user.email;
  if (DOM.userRole) {
    DOM.userRole.textContent = state.user.role === 'admin' ? 'Администратор' : 'Покупатель';
    DOM.userRole.className = `user-role ${state.user.role}`;
  }
  
  // Profile form prefill
  const nameInput = $('#profile-name');
  const phoneInput = $('#profile-phone');
  if (nameInput) nameInput.value = state.user.name || '';
  if (phoneInput) phoneInput.value = state.user.phone || '';
}

function renderBonuses() {
  const bonus = api.getBonuses();
  if (DOM.userBonus) {
    DOM.userBonus.textContent = bonus;
  }
  // Also update bonus rubles equivalent
  const bonusRub = $('#bonus-rubles');
  if (bonusRub) bonusRub.textContent = bonus;
}

// Profile update form
function initProfileForm() {
  $('#profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const data = {
      name: $('#profile-name')?.value,
      phone: $('#profile-phone')?.value,
      password: $('#profile-password')?.value || undefined
    };
    
    try {
      await api.updateProfile(data);
      await api.getMe(); // Refresh user data
      renderProfile();
      renderBonuses();
      toast.success('Профиль обновлён');
      
      // Clear password field
      if ($('#profile-password')) $('#profile-password').value = '';
    } catch (err) {
      // toast already shown
    }
  });
}

// ===== ORDERS =====
async function loadOrders() {
  if (!DOM.ordersList) return;
  
  try {
    const orders = await api.getOrders();
    
    if (!orders.length) {
      DOM.ordersList.innerHTML = '<p class="empty-state">У вас пока нет заказов 🛒<br><a href="index.html">Перейти к покупкам</a></p>';
      return;
    }
    
    DOM.ordersList.innerHTML = orders.map(order => {
      const itemsPreview = order.items?.slice(0, 2).map(i => `
        <div class="order-item-mini">
          <img src="${i.image || 'images/placeholder.jpg'}" alt="${escapeHTML(i.name)}">
          <span>${escapeHTML(i.name)} × ${i.quantity}</span>
        </div>
      `).join('') || '';
      
      const moreCount = (order.items?.length || 0) - 2;
      
      return `
        <div class="order-card fade-in" data-order-id="${order.id}">
          <div class="order-header">
            <div>
              <strong>Заказ №${order.id}</strong>
              <div class="order-date">${formatDate(order.created_at)}</div>
            </div>
            ${getStatusBadge(order.status)}
          </div>
          
          <div class="order-items-preview">
            ${itemsPreview}
            ${moreCount > 0 ? `<div class="order-more">+ ещё ${moreCount} тов.</div>` : ''}
          </div>
          
          <div class="order-footer">
            <div class="order-total">💰 ${formatPrice(order.total)}</div>
            ${order.status === 'pending' ? `
              <button class="btn-sm btn-outline cancel-order" data-order-id="${order.id}">
                ✕ Отменить
              </button>
            ` : ''}
            <button class="btn-sm btn-primary view-order" data-order-id="${order.id}">
              📋 Детали
            </button>
          </div>
        </div>
      `;
    }).join('');
    
    // Attach order events
    $$('.cancel-order').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = btn.dataset.orderId;
        if (confirm('Отменить этот заказ?')) {
          try {
            await api.cancelOrder(id);
            toast.success('Заказ отменён');
            await loadOrders();
          } catch (err) {}
        }
      };
    });
    
    $$('.view-order').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const id = btn.dataset.orderId;
        showOrderDetail(id);
      };
    });
    
  } catch (err) {
    DOM.ordersList.innerHTML = '<p class="error">Не удалось загрузить заказы</p>';
  }
}

function showOrderDetail(orderId) {
  const order = state.orders.find(o => o.id == orderId);
  if (!order) return;
  
  // Create modal or alert with details
  const items = order.items?.map(i => `
    <div style="display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--border-color)">
      <img src="${i.image || 'images/placeholder.jpg'}" style="width:60px;height:60px;border-radius:8px;object-fit:cover">
      <div style="flex:1">
        <div style="font-weight:600">${escapeHTML(i.name)}</div>
        <div style="color:var(--text-dim);font-size:.9rem">
          ×${i.quantity} • ${formatPrice(i.price)} • ${formatPrice(i.price * i.quantity)}
        </div>
      </div>
    </div>
  `).join('') || '<p>Нет товаров</p>';
  
  const modal = document.createElement('div');
  modal.className = 'modal active';
  modal.innerHTML = `
    <div class="modal-content modal-lg">
      <button class="close-modal">&times;</button>
      <div class="modal-header">
        <h3>Заказ №${order.id}</h3>
        ${getStatusBadge(order.status)}
      </div>
      <div class="modal-body">
        <p style="color:var(--text-dim);margin-bottom:20px">
          📅 ${formatDate(order.created_at)} • 
          💳 ${order.payment_method || 'Карта'} • 
          📍 ${order.delivery_address || 'Адрес не указан'}
        </p>
        <h4 style="margin-bottom:15px">Товары:</h4>
        ${items}
        <div style="margin-top:20px;padding-top:15px;border-top:2px solid var(--border-color);text-align:right">
          <strong style="font-size:1.3rem">Итого: ${formatPrice(order.total)}</strong>
        </div>
      </div>
      <div class="modal-footer">
        ${order.status === 'pending' ? `
          <button class="btn-sm btn-outline" id="modal-cancel-order">Отменить заказ</button>
        ` : ''}
        <button class="btn-sm btn-primary close-modal-btn">Закрыть</button>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  document.body.classList.add('modal-open');
  
  // Close handlers
  const close = () => {
    modal.remove();
    document.body.classList.remove('modal-open');
  };
  
  modal.querySelector('.close-modal').onclick = close;
  modal.querySelector('.close-modal-btn')?.onclick = close;
  modal.onclick = (e) => { if (e.target === modal) close(); };
  
  // Cancel order from modal
  modal.querySelector('#modal-cancel-order')?.addEventListener('click', async () => {
    if (confirm('Отменить заказ №' + order.id + '?')) {
      try {
        await api.cancelOrder(order.id);
        toast.success('Заказ отменён');
        close();
        await loadOrders();
      } catch (err) {}
    }
  });
}

// ===== WISHLIST =====
async function loadWishlist() {
  if (!DOM.wishlistList) return;
  
  try {
    const items = await api.getWishlist();
    
    if (!items.length) {
      DOM.wishlistList.innerHTML = '<p class="empty-state">Ваше избранное пусто ❤️</p>';
      return;
    }
    
    DOM.wishlistList.innerHTML = items.map(p => `
      <div class="wishlist-card fade-in">
        <img class="wishlist-img" src="${p.image || 'images/placeholder.jpg'}" alt="${escapeHTML(p.name)}">
        <div class="wishlist-info">
          <h4>${escapeHTML(p.name)}</h4>
          <div class="wishlist-meta">
            <span class="platform-badge">${p.section?.toUpperCase()}</span>
            <span class="rating"><i class="fas fa-star"></i> ${p.rating?.toFixed(1) || '4.5'}</span>
          </div>
          <div class="price">${formatPrice(p.price)}</div>
        </div>
        <div class="wishlist-actions">
          <button class="btn-sm btn-primary add-from-wishlist" data-product-id="${p.id}">
            В корзину
          </button>
          <button class="btn-sm btn-outline remove-wishlist" data-product-id="${p.id}">
            ✕
          </button>
        </div>
      </div>
    `).join('');
    
    // Attach events
    $$('.add-from-wishlist').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = btn.dataset.productId;
        try {
          // Use main script's addToCart if available, else direct API
          if (window.SPNN?.api) {
            await window.SPNN.api.addToCart(id);
          } else {
            await api.request('/cart', {
              method: 'POST',
              body: JSON.stringify({ productId: +id, quantity: 1 })
            });
          }
          toast.success('Добавлено в корзину');
        } catch (err) {}
      };
    });
    
    $$('.remove-wishlist').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const id = btn.dataset.productId;
        try {
          await api.removeFromWishlist(id);
          await loadWishlist();
          toast.info('Удалено из избранного');
        } catch (err) {}
      };
    });
    
  } catch (err) {
    DOM.wishlistList.innerHTML = '<p class="error">Не удалось загрузить избранное</p>';
  }
}

// ===== NAVIGATION =====
function initNavigation() {
  DOM.navLinks.forEach(link => {
    link?.addEventListener('click', (e) => {
      e.preventDefault();
      const sectionId = link.dataset.section;
      showSection(sectionId);
      
      // Load specific content if needed
      if (sectionId === 'wishlist') loadWishlist();
      if (sectionId === 'orders') loadOrders();
    });
  });
}

// ===== ANIMATIONS & STYLES =====
function injectStyles() {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .fade-in { animation: fadeIn 0.3s ease forwards; }
    
    .toast {
      position: fixed; bottom: 20px; right: 20px;
      background: var(--bg-card, #161b22);
      border-left: 4px solid var(--accent-green, #238636);
      padding: 12px 20px; border-radius: 8px;
      display: flex; align-items: center; gap: 10px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.4);
      z-index: 9999; min-width: 250px;
      transition: all 0.3s ease;
    }
    .toast.error { border-color: var(--accent-red, #f85149); }
    .toast i { font-size: 1.2rem; }
    .toast-close {
      margin-left: auto; background: none; border: none;
      color: var(--text-dim, #8b949e); cursor: pointer;
      font-size: 1.2rem; padding: 4px; border-radius: 4px;
    }
    .toast-close:hover { background: var(--bg-card-hover, #1c2128); color: var(--text-main, #f0f6fc); }
    
    .order-status {
      padding: 4px 12px; border-radius: 20px;
      font-size: 0.85rem; font-weight: 600;
    }
    .status-pending { background: rgba(255,171,0,0.15); color: #ffab00; }
    .status-processing { background: rgba(88,166,255,0.15); color: #58a6ff; }
    .status-shipped { background: rgba(35,134,54,0.15); color: #238636; }
    .status-delivered { background: rgba(35,134,54,0.15); color: #238636; }
    .status-cancelled { background: rgba(248,81,73,0.15); color: #f85149; }
    
    .empty-state, .error {
      text-align: center; padding: 40px 20px;
      color: var(--text-dim, #8b949e);
    }
    .error { color: var(--accent-red, #f85149); }
    
    .platform-badge {
      padding: 2px 8px; background: rgba(88,166,255,0.15);
      color: var(--accent-blue, #58a6ff); border-radius: 4px;
      font-size: 0.75rem; font-weight: 600;
    }
    
    body.modal-open { overflow: hidden; }
    .modal { display: none; }
    .modal.active { display: flex; }
  `;
  document.head.appendChild(style);
}

// ===== INIT =====
async function init() {
  // Inject styles
  injectStyles();
  
  // Init forms and navigation
  initAuthForms();
  initNavigation();
  initProfileForm();
  
  // Check auth and load
  await initAuth();
  
  // Close modals on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      $$('.modal.active').forEach(m => m.remove());
      document.body.classList.remove('modal-open');
    }
  });
  
  console.log('🎮 Cabinet loaded');
}

// ===== START =====
document.addEventListener('DOMContentLoaded', init);

// ===== EXPORTS FOR OTHER PAGES =====
if (typeof window !== 'undefined') {
  window.CabinetAPI = api;
  window.CabinetState = state;
}
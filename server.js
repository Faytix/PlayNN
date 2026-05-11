// 🎮 STROGANOV PLAY N.N. — SERVER.JS (FULL + PAYMENT)
// Dependencies: express, sqlite3, cors, bcryptjs, jsonwebtoken, dotenv

require('dotenv').config();
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'stroganov_secret_2024';

// ===== MIDDLEWARE =====
app.use(cors({
  origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'file://', 'null'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static files
app.use('/images', express.static(path.join(__dirname, 'images')));
app.use('/css', express.static(path.join(__dirname, 'css')));
app.use('/js', express.static(path.join(__dirname, 'js')));
app.use(express.static(__dirname));

// ===== DATABASE =====
const dbPath = path.join(__dirname, 'stroganov.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('❌ DB connection error:', err.message);
  else console.log('✅ Connected to stroganov.db');
});

// Promise wrappers
const dbGet = (sql, params = []) => new Promise((resolve, reject) => {
  db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
});
const dbAll = (sql, params = []) => new Promise((resolve, reject) => {
  db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
});
const dbRun = (sql, params = []) => new Promise((resolve, reject) => {
  db.run(sql, params, function(err) {
    err ? reject(err) : resolve({ lastID: this.lastID, changes: this.changes });
  });
});

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    phone TEXT,
    role TEXT DEFAULT 'user' CHECK(role IN ('user', 'admin')),
    bonus INTEGER DEFAULT 200,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price INTEGER NOT NULL,
    old_price INTEGER,
    description TEXT,
    image TEXT,
    section TEXT NOT NULL,
    badge TEXT,
    rating REAL DEFAULT 4.5,
    stock INTEGER DEFAULT 10,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS cart (
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1 CHECK(quantity > 0),
    added_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS wishlist (
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    added_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    total INTEGER NOT NULL,
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending','processing','shipped','delivered','cancelled')),
    delivery_address TEXT,
    payment_method TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS buy_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    item TEXT NOT NULL,
    desired_price INTEGER,
    message TEXT,
    status TEXT DEFAULT 'new',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  // 🔥 ТАБЛИЦА ДЛЯ ЛОГОВ ПЛАТЕЖЕЙ
  db.run(`CREATE TABLE IF NOT EXISTS payment_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    amount INTEGER NOT NULL,
    method TEXT NOT NULL,
    transaction_id TEXT UNIQUE,
    status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);

  // Indexes
  db.run(`CREATE INDEX IF NOT EXISTS idx_products_section ON products(section)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_cart_user ON cart(user_id)`);
});

// ===== AUTH MIDDLEWARE =====
const auth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Требуется авторизация' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Неверный токен' });
  }
};

// ===== ADMIN CHECK MIDDLEWARE =====
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Доступ только для администраторов' });
  }
  next();
};

// ===== ROUTES =====

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ===== ADMIN: STATS =====
app.get('/api/admin/stats', auth, adminOnly, async (req, res) => {
  try {
    const [users, products, orders] = await Promise.all([
      dbGet('SELECT COUNT(*) as count FROM users'),
      dbGet('SELECT COUNT(*) as count FROM products'),
      dbGet('SELECT COUNT(*) as count, COALESCE(SUM(total), 0) as revenue FROM orders WHERE status != "cancelled"')
    ]);
    
    res.json({
      users: users?.count || 0,
      products: products?.count || 0,
      orders: orders?.count || 0,
      revenue: orders?.revenue || 0
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Ошибка загрузки статистики' });
  }
});

// ===== ADMIN: PRODUCTS =====
app.get('/api/products', async (req, res) => {
  try {
    const { section, minPrice, maxPrice, inStock, sort } = req.query;
    let sql = 'SELECT * FROM products WHERE 1=1';
    const params = [];
    
    if (section) { sql += ' AND section = ?'; params.push(section); }
    if (minPrice) { sql += ' AND price >= ?'; params.push(parseInt(minPrice)); }
    if (maxPrice) { sql += ' AND price <= ?'; params.push(parseInt(maxPrice)); }
    if (inStock === 'true') { sql += ' AND stock > 0'; }
    
    const sortMap = {
      'popular': 'rating DESC, stock DESC',
      'price-asc': 'price ASC',
      'price-desc': 'price DESC',
      'newest': 'created_at DESC',
      'rating': 'rating DESC'
    };
    sql += ` ORDER BY ${sortMap[sort] || sortMap.popular}`;
    
    const products = await dbAll(sql, params);
    res.json(products);
  } catch (err) {
    console.error('Get products error:', err);
    res.status(500).json({ error: 'Ошибка при получении товаров' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = await dbGet('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!product) return res.status(404).json({ error: 'Товар не найден' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// 🔥 ADMIN: CREATE PRODUCT
app.post('/api/admin/products', auth, adminOnly, async (req, res) => {
  try {
    const { name, price, section, stock, badge, rating, description, image, old_price } = req.body;
    
    if (!name || !price || !section) {
      return res.status(400).json({ error: 'Заполните обязательные поля: название, цена, категория' });
    }
    
    const result = await dbRun(
      `INSERT INTO products (name, price, old_price, description, image, section, badge, rating, stock) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(),
        parseInt(price),
        old_price ? parseInt(old_price) : null,
        description?.trim() || '',
        image?.trim() || null,
        section,
        badge || null,
        parseFloat(rating) || 4.5,
        parseInt(stock) || 0
      ]
    );
    
    res.status(201).json({ message: '✅ Товар успешно добавлен', id: result.lastID });
  } catch (err) {
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Ошибка сервера: ' + err.message });
  }
});

// 🔥 ADMIN: UPDATE PRODUCT
app.put('/api/admin/products/:id', auth, adminOnly, async (req, res) => {
  try {
    const { name, price, section, stock, badge, rating, description, image, old_price } = req.body;
    
    await dbRun(
      `UPDATE products SET 
         name = ?, price = ?, old_price = ?, description = ?, image = ?, 
         section = ?, badge = ?, rating = ?, stock = ? 
       WHERE id = ?`,
      [
        name?.trim(),
        price ? parseInt(price) : null,
        old_price ? parseInt(old_price) : null,
        description?.trim() || '',
        image?.trim() || null,
        section,
        badge || null,
        rating ? parseFloat(rating) : null,
        stock ? parseInt(stock) : null,
        req.params.id
      ]
    );
    
    res.json({ message: '✅ Товар обновлён' });
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// 🔥 ADMIN: DELETE PRODUCT
app.delete('/api/admin/products/:id', auth, adminOnly, async (req, res) => {
  try {
    await dbRun('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: '🗑️ Товар удалён' });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== ADMIN: USERS =====
app.get('/api/admin/users', auth, adminOnly, async (req, res) => {
  try {
    const users = await dbAll('SELECT id, name, email, role, bonus, phone, created_at FROM users ORDER BY id DESC');
    res.json(users);
  } catch (err) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== ADMIN: ORDERS =====
app.get('/api/admin/orders', auth, adminOnly, async (req, res) => {
  try {
    const orders = await dbAll(`SELECT o.*, u.name as user_name, u.email as user_email FROM orders o LEFT JOIN users u ON o.user_id = u.id ORDER BY o.created_at DESC`);
    for (const order of orders) {
      order.items = await dbAll('SELECT oi.*, p.name, p.image FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE order_id = ?', [order.id]);
    }
    res.json(orders);
  } catch (err) {
    console.error('Get admin orders error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== ADMIN: BUY REQUESTS =====
app.get('/api/admin/buy-requests', auth, adminOnly, async (req, res) => {
  try {
    const requests = await dbAll('SELECT * FROM buy_requests ORDER BY created_at DESC');
    res.json(requests);
  } catch (err) {
    console.error('Get requests error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

app.put('/api/admin/buy-requests/:id/status', auth, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    await dbRun('UPDATE buy_requests SET status = ? WHERE id = ?', [status, req.params.id]);
    res.json({ message: 'Статус обновлён' });
  } catch (err) {
    console.error('Update request error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== AUTH: REGISTER =====
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'Заполните все обязательные поля' });
    if (password.length < 6) return res.status(400).json({ error: 'Пароль должен содержать минимум 6 символов' });
    
    const existing = await dbGet('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) return res.status(409).json({ error: 'Пользователь с таким email уже существует' });
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await dbRun('INSERT INTO users (name, email, password, phone) VALUES (?, ?, ?, ?)', [name.trim(), email.toLowerCase().trim(), hashedPassword, phone?.trim() || null]);
    
    const user = await dbGet('SELECT id, name, email, role, bonus, phone, created_at FROM users WHERE id = ?', [result.lastID]);
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    
    res.status(201).json({ token, user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== AUTH: LOGIN =====
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Введите email и пароль' });
    
    const user = await dbGet('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()]);
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Неверный email или пароль' });
    }
    
    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    const { password: _, ...safeUser } = user;
    res.json({ token, user: safeUser });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== AUTH: GET ME =====
app.get('/api/auth/me', auth, async (req, res) => {
  try {
    const user = await dbGet('SELECT id, name, email, phone, role, bonus, created_at FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'Пользователь не найден' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// ===== AUTH: UPDATE PROFILE =====
app.put('/api/auth/me', auth, async (req, res) => {
  try {
    const { name, phone, password } = req.body;
    const updates = [], params = [];
    
    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (phone) { updates.push('phone = ?'); params.push(phone.trim()); }
    if (password && password.length >= 6) {
      updates.push('password = ?');
      params.push(await bcrypt.hash(password, 10));
    }
    
    if (req.body.role && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Изменение роли запрещено' });
    }
    
    if (updates.length > 0) {
      params.push(req.user.id);
      await dbRun(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params);
    }
    res.json({ message: 'Профиль обновлён' });
  } catch (err) {
    res.status(500).json({ error: 'Ошибка при обновлении' });
  }
});

// ===== WISHLIST =====
app.get('/api/wishlist', auth, async (req, res) => {
  try {
    const items = await dbAll(`SELECT p.*, w.added_at FROM wishlist w JOIN products p ON p.id = w.product_id WHERE w.user_id = ? ORDER BY w.added_at DESC`, [req.user.id]);
    res.json(items);
  } catch (err) { res.status(500).json({ error: 'Ошибка при получении избранного' }); }
});

app.post('/api/wishlist', auth, async (req, res) => {
  try {
    const { productId } = req.body;
    if (!productId) return res.status(400).json({ error: 'product_id обязателен' });
    const product = await dbGet('SELECT id FROM products WHERE id = ?', [productId]);
    if (!product) return res.status(404).json({ error: 'Товар не найден' });
    
    const existing = await dbGet('SELECT * FROM wishlist WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
    if (existing) {
      await dbRun('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
      res.json({ inWishlist: false, message: 'Удалено из избранного' });
    } else {
      await dbRun('INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)', [req.user.id, productId]);
      res.json({ inWishlist: true, message: 'Добавлено в избранное' });
    }
  } catch (err) { res.status(500).json({ error: 'Ошибка операции' }); }
});

app.delete('/api/wishlist/:productId', auth, async (req, res) => {
  try {
    await dbRun('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?', [req.user.id, req.params.productId]);
    res.json({ message: 'Удалено' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при удалении' }); }
});

// ===== CART =====
app.get('/api/cart', auth, async (req, res) => {
  try {
    const items = await dbAll(`SELECT p.*, c.quantity, (p.price * c.quantity) as subtotal FROM cart c JOIN products p ON p.id = c.product_id WHERE c.user_id = ? ORDER BY c.added_at DESC`, [req.user.id]);
    const total = items.reduce((sum, item) => sum + item.subtotal, 0);
    res.json({ items, total });
  } catch (err) { res.status(500).json({ error: 'Ошибка при получении корзины' }); }
});

app.post('/api/cart', auth, async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    if (!productId || quantity < 1) return res.status(400).json({ error: 'Некорректные данные' });
    
    const product = await dbGet('SELECT id, stock, price FROM products WHERE id = ?', [productId]);
    if (!product) return res.status(404).json({ error: 'Товар не найден' });
    if (product.stock < quantity) return res.status(400).json({ error: 'Недостаточно товара' });
    
    const existing = await dbGet('SELECT quantity FROM cart WHERE user_id = ? AND product_id = ?', [req.user.id, productId]);
    if (existing) {
      await dbRun('UPDATE cart SET quantity = quantity + ?, added_at = CURRENT_TIMESTAMP WHERE user_id = ? AND product_id = ?', [quantity, req.user.id, productId]);
    } else {
      await dbRun('INSERT INTO cart (user_id, product_id, quantity) VALUES (?, ?, ?)', [req.user.id, productId, quantity]);
    }
    res.json({ message: 'Добавлено в корзину' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при добавлении в корзину' }); }
});

app.put('/api/cart/:productId', auth, async (req, res) => {
  try {
    const { quantity } = req.body;
    if (quantity < 1) return res.status(400).json({ error: 'Количество должно быть больше 0' });
    await dbRun('UPDATE cart SET quantity = ? WHERE user_id = ? AND product_id = ?', [quantity, req.user.id, req.params.productId]);
    res.json({ message: 'Количество обновлено' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при обновлении' }); }
});

app.delete('/api/cart/:productId', auth, async (req, res) => {
  try {
    await dbRun('DELETE FROM cart WHERE user_id = ? AND product_id = ?', [req.user.id, req.params.productId]);
    res.json({ message: 'Удалено из корзины' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при удалении' }); }
});

app.delete('/api/cart', auth, async (req, res) => {
  try {
    await dbRun('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    res.json({ message: 'Корзина очищена' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при очистке' }); }
});

// ===== ORDERS =====
app.post('/api/orders', auth, async (req, res) => {
  try {
    const { items, total, deliveryAddress, paymentMethod } = req.body;
    if (!items?.length || !total) return res.status(400).json({ error: 'Некорректные данные заказа' });
    
    const orderResult = await dbRun('INSERT INTO orders (user_id, total, delivery_address, payment_method) VALUES (?, ?, ?, ?)', [req.user.id, total, deliveryAddress || null, paymentMethod || 'card']);
    const orderId = orderResult.lastID;
    
    for (const item of items) {
      const product = await dbGet('SELECT id, stock, price FROM products WHERE id = ?', [item.productId]);
      if (!product || product.stock < item.quantity) throw new Error(`Товар ${item.productId} недоступен`);
      await dbRun('INSERT INTO order_items (order_id, product_id, quantity, price) VALUES (?, ?, ?, ?)', [orderId, item.productId, item.quantity, product.price]);
      await dbRun('UPDATE products SET stock = stock - ? WHERE id = ?', [item.quantity, item.productId]);
    }
    
    await dbRun('DELETE FROM cart WHERE user_id = ?', [req.user.id]);
    const bonus = Math.floor(total * 0.01);
    await dbRun('UPDATE users SET bonus = bonus + ? WHERE id = ?', [bonus, req.user.id]);
    
    res.status(201).json({ message: 'Заказ оформлен', orderId, bonusEarned: bonus });
  } catch (err) {
    console.error('Create order error:', err);
    res.status(500).json({ error: err.message || 'Ошибка при оформлении заказа' });
  }
});

app.get('/api/orders', auth, async (req, res) => {
  try {
    const orders = await dbAll('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    for (const order of orders) {
      order.items = await dbAll('SELECT oi.*, p.name, p.image FROM order_items oi JOIN products p ON p.id = oi.product_id WHERE order_id = ?', [order.id]);
    }
    res.json(orders);
  } catch (err) { res.status(500).json({ error: 'Ошибка при получении заказов' }); }
});

app.post('/api/orders/:id/cancel', auth, async (req, res) => {
  try {
    const order = await dbGet('SELECT * FROM orders WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (!order) return res.status(404).json({ error: 'Заказ не найден' });
    if (order.status !== 'pending') return res.status(400).json({ error: 'Можно отменить только новые заказы' });
    
    const items = await dbAll('SELECT * FROM order_items WHERE order_id = ?', [req.params.id]);
    for (const item of items) {
      await dbRun('UPDATE products SET stock = stock + ? WHERE id = ?', [item.quantity, item.product_id]);
    }
    await dbRun('UPDATE orders SET status = ? WHERE id = ?', ['cancelled', req.params.id]);
    res.json({ message: 'Заказ отменён' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при отмене заказа' }); }
});

// ===== BUY REQUEST =====
app.post('/api/buy-request', async (req, res) => {
  try {
    const { name, phone, item, desiredPrice, message } = req.body;
    if (!name || !phone || !item) return res.status(400).json({ error: 'Заполните обязательные поля' });
    await dbRun('INSERT INTO buy_requests (name, phone, item, desired_price, message) VALUES (?, ?, ?, ?, ?)', [name.trim(), phone.trim(), item.trim(), desiredPrice || null, message?.trim() || '']);
    res.status(201).json({ message: 'Заявка отправлена! Мы свяжемся с вами.' });
  } catch (err) { res.status(500).json({ error: 'Ошибка при отправке заявки' }); }
});

// 🔥 ===== PAYMENT: CREATE PAYMENT SESSION =====
app.post('/api/payment/create', auth, async (req, res) => {
  try {
    const { orderId, amount, method, cardData, cryptoAddress } = req.body;
    
    if (!orderId || !amount || !method) {
      return res.status(400).json({ error: 'Некорректные данные платежа' });
    }
    
    // Проверка заказа
    const order = await dbGet('SELECT * FROM orders WHERE id = ? AND user_id = ?', [orderId, req.user.id]);
    if (!order) return res.status(404).json({ error: 'Заказ не найден' });
    if (order.status !== 'pending') return res.status(400).json({ error: 'Заказ уже оплачен или отменён' });
    
    // 🔥 ДЕМО-РЕЖИМ: имитация успешной оплаты
    let paymentResult = {
      success: true,
      transactionId: `TXN_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      merchantName: 'Stroganov Play N.N.',
      amount: amount,
      method: method,
      timestamp: new Date().toISOString()
    };
    
    // 🔥 Для КАРТЫ: валидация (демо)
    if (method === 'card' && cardData) {
      if (!cardData.number || !cardData.expiry || !cardData.cvv) {
        return res.status(400).json({ error: 'Заполните данные карты' });
      }
      paymentResult.cardLast4 = cardData.number.slice(-4);
    }
    
    // 🔥 Для СБП: генерация ссылки (демо)
    if (method === 'sbp') {
      paymentResult.sbpLink = `https://sbp.stroganov-play.ru/pay/${paymentResult.transactionId}`;
      paymentResult.qrCode = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(paymentResult.sbpLink)}`;
    }
    
    // 🔥 Для КРИПТЫ: генерация адреса (демо)
    if (method === 'crypto') {
      paymentResult.cryptoAddress = cryptoAddress || 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh';
      paymentResult.cryptoAmount = (amount / 3500000).toFixed(6);
      paymentResult.cryptoNetwork = 'BTC';
    }
    
    // Обновляем статус заказа
    await dbRun('UPDATE orders SET status = ?, payment_method = ? WHERE id = ?', ['processing', method, orderId]);
    
    // Начисляем бонусы
    const bonus = Math.floor(amount * 0.01);
    await dbRun('UPDATE users SET bonus = bonus + ? WHERE id = ?', [bonus, req.user.id]);
    
    // Логируем платёж
    await dbRun(
      `INSERT INTO payment_logs (order_id, user_id, amount, method, transaction_id, status) VALUES (?, ?, ?, ?, ?, ?)`,
      [orderId, req.user.id, amount, method, paymentResult.transactionId, 'success']
    );
    
    res.json({ message: '✅ Оплата успешно проведена', payment: paymentResult, bonusEarned: bonus });
    
  } catch (err) {
    console.error('Payment error:', err);
    res.status(500).json({ error: 'Ошибка при обработке платежа: ' + err.message });
  }
});

// 🔥 ===== PAYMENT: GET PAYMENT STATUS =====
app.get('/api/payment/:transactionId', async (req, res) => {
  try {
    res.json({
      status: 'success',
      transactionId: req.params.transactionId,
      merchantName: 'Stroganov Play N.N.',
      message: 'Платёж подтверждён'
    });
  } catch (err) {
    res.status(500).json({ error: 'Ошибка проверки платежа' });
  }
});

// ===== FALLBACK =====
app.get('*', (req, res) => {
  const indexPath = path.join(__dirname, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).json({ error: 'Страница не найдена' });
  }
});

// ===== ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

// ===== START SERVER =====
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔════════════════════════════════════╗
║  🎮 STROGANOV PLAY N.N. API        ║
║  📍 http://localhost:${PORT}            ║
║  🗄️  Database: ${dbPath}   ║
╚════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  db.close(() => {
    console.log('✅ Database closed');
    process.exit(0);
  });
});
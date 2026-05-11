// fix-db.js — создаёт таблицы, если их нет
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('stroganov.db');

const tables = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, email TEXT UNIQUE, password TEXT,
    role TEXT DEFAULT 'user', bonus INTEGER DEFAULT 200, phone TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, price INTEGER, description TEXT,
    image TEXT, section TEXT, badge TEXT, rating REAL DEFAULT 4.5, stock INTEGER DEFAULT 10
  )`,
  `CREATE TABLE IF NOT EXISTS cart (
    user_id INTEGER, product_id INTEGER, quantity INTEGER DEFAULT 1,
    PRIMARY KEY (user_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS wishlist (
    user_id INTEGER, product_id INTEGER,
    PRIMARY KEY (user_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER, total INTEGER, status TEXT DEFAULT 'pending',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    order_id INTEGER, product_id INTEGER, quantity INTEGER, price INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS buy_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT, phone TEXT, item TEXT, message TEXT
  )`
];

let done = 0;
tables.forEach(sql => {
  db.run(sql, (err) => {
    if (err) console.error('❌ Error:', err.message);
    else console.log('✅ Table created');
    done++;
    if (done === tables.length) {
      console.log('🎉 All tables ready');
      db.close();
    }
  });
});
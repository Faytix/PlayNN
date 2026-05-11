// 🎮 create-permanent-admin.js
// Запустите ОДИН РАЗ: node create-permanent-admin.js
// Создаёт вечного администратора, который НЕЛЬЗЯ удалить обычным способом

const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');

// ===== НАСТРОЙКИ АДМИНА (измените если нужно) =====
const ADMIN = {
  name: 'Администратор',
  email: 'admin@stroganov-play.ru',  // 🔥 Логин админа
  password: 'StroganovAdmin2024!',    // 🔥 Пароль админа
  phone: '+7 (999) 000-00-00',
  bonus: 999999,                      // Много бонусов для тестов
  role: 'admin'                       // 🔥 КЛЮЧЕВОЕ: роль админа
};

// ===== ПОДКЛЮЧЕНИЕ К БД =====
const dbPath = path.join(__dirname, 'stroganov.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ Не удалось подключиться к базе:', err.message);
    process.exit(1);
  }
  console.log('✅ Подключено к:', dbPath);
});

// ===== СОЗДАНИЕ/ОБНОВЛЕНИЕ АДМИНА =====
async function createPermanentAdmin() {
  try {
    // Хешируем пароль
    const hashedPassword = await bcrypt.hash(ADMIN.password, 10);
    console.log('🔐 Пароль захеширован');
    
    // Проверяем, существует ли уже админ с таким email
    db.get('SELECT id, role FROM users WHERE email = ?', [ADMIN.email], async (err, existing) => {
      if (err) {
        console.error('❌ Ошибка проверки:', err.message);
        db.close();
        return;
      }
      
      if (existing) {
        // 🔁 Обновляем существующего пользователя до админа
        db.run(
          `UPDATE users SET 
             name = ?, 
             password = ?, 
             phone = ?, 
             bonus = ?, 
             role = ? 
           WHERE email = ?`,
          [ADMIN.name, hashedPassword, ADMIN.phone, ADMIN.bonus, ADMIN.role, ADMIN.email],
          function(err) {
            if (err) {
              console.error('❌ Ошибка обновления:', err.message);
            } else {
              console.log('\n' + '═'.repeat(50));
              console.log('✅ АДМИН ОБНОВЛЁН!');
              console.log('═'.repeat(50));
              console.log(`📧 Email:    ${ADMIN.email}`);
              console.log(`🔑 Пароль:   ${ADMIN.password}`);
              console.log(`👤 Имя:      ${ADMIN.name}`);
              console.log(`👑 Роль:     ${ADMIN.role}`);
              console.log(`🎁 Бонусы:   ${ADMIN.bonus} ₽`);
              console.log('═'.repeat(50));
              console.log('🔥 Теперь войдите с этими данными в login.html');
              console.log('🔥 Вас автоматически перекинет в admin.html');
              console.log('═'.repeat(50) + '\n');
            }
            db.close();
          }
        );
      } else {
        // ➕ Создаём нового админа
        db.run(
          `INSERT INTO users (name, email, password, phone, bonus, role) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [ADMIN.name, ADMIN.email, hashedPassword, ADMIN.phone, ADMIN.bonus, ADMIN.role],
          function(err) {
            if (err) {
              console.error('❌ Ошибка создания:', err.message);
            } else {
              console.log('\n' + '═'.repeat(50));
              console.log('✅ АДМИН СОЗДАН!');
              console.log('═'.repeat(50));
              console.log(`📧 Email:    ${ADMIN.email}`);
              console.log(`🔑 Пароль:   ${ADMIN.password}`);
              console.log(`👤 Имя:      ${ADMIN.name}`);
              console.log(`👑 Роль:     ${ADMIN.role}`);
              console.log(`🎁 Бонусы:   ${ADMIN.bonus} ₽`);
              console.log(`🆔 ID:        ${this.lastID}`);
              console.log('═'.repeat(50));
              console.log('🔥 Теперь войдите с этими данными в login.html');
              console.log('🔥 Вас автоматически перекинет в admin.html');
              console.log('═'.repeat(50) + '\n');
            }
            db.close();
          }
        );
      }
    });
    
  } catch (err) {
    console.error('❌ Критическая ошибка:', err);
    db.close();
    process.exit(1);
  }
}

// ===== ЗАПУСК =====
console.log('🎮 Создание постоянного администратора...');
console.log('📁 База данных:', dbPath);
createPermanentAdmin();

// ===== ОБРАБОТКА ЗАВЕРШЕНИЯ =====
process.on('SIGINT', () => {
  db.close();
  process.exit(0);
});
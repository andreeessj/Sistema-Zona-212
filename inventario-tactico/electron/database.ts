import Database from 'better-sqlite3';
import path from 'path';
import { app } from 'electron';

const dbPath = app.isPackaged
  ? path.join(app.getPath('userData'), 'inventory.db')
  : path.join(process.cwd(), 'inventory.db');

const db = new Database(dbPath, { verbose: console.log });
db.pragma('journal_mode = WAL');

export function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, requires_size INTEGER DEFAULT 0, size_type TEXT DEFAULT 'ropa');
    CREATE TABLE IF NOT EXISTS colors (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS sizes (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, type TEXT DEFAULT 'ropa');
    
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL, description TEXT,
      category_id INTEGER, category_name TEXT, 
      size TEXT DEFAULT 'N/A', color TEXT DEFAULT 'Unico',
      stock INTEGER DEFAULT 0,
      purchase_price_usd REAL DEFAULT 0, sale_price_usd REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER, product_name TEXT,
      quantity INTEGER, total_price REAL,
      channel TEXT, channel_detail TEXT,
      date DATETIME
    );
  `);
  
  // --- PRECARGA MASIVA DE DATOS (Solo si no hay categorías) ---
  const count = db.prepare('SELECT COUNT(*) as c FROM categories').get() as any;
  if (count.c === 0) {
     console.log('Precargando datos iniciales...');
     
     // 1. Categorías del Excel
     const cats = [
       {n: 'Cuchillería', r:0, t:'ropa'}, {n: 'Luminaria', r:0, t:'ropa'}, 
       {n: 'Pantalones', r:1, t:'pantalon'}, {n: 'Franelas', r:1, t:'ropa'}, 
       {n: 'Parches', r:0, t:'ropa'}, {n: 'Correas Tácticas', r:0, t:'ropa'}, 
       {n: 'Varios', r:0, t:'ropa'}, {n: 'Balaclavas', r:0, t:'ropa'}, 
       {n: 'Guantes', r:1, t:'ropa'}, {n: 'Sombreros', r:0, t:'ropa'}, 
       {n: 'Chaquetas', r:1, t:'ropa'}, {n: 'Morrales', r:0, t:'ropa'}
     ];
     const insertCat = db.prepare('INSERT OR IGNORE INTO categories (name, requires_size, size_type) VALUES (@n, @r, @t)');
     cats.forEach(c => insertCat.run(c));

     // 2. Colores del Excel
     const colors = ['Negro', 'Kaki', 'Verde', 'Multicam', 'Multicam Oscuro', 'Coyote', 'Gris', 'Azul', 'Rojo', 'Blanco', 'Camuflaje', 'Boa Negro', 'Boa Marrón'];
     const insertCol = db.prepare('INSERT OR IGNORE INTO colors (name) VALUES (?)');
     colors.forEach(c => insertCol.run(c));

     // 3. Tallas del Excel
     const sizes = [
       {n:'S', t:'ropa'}, {n:'M', t:'ropa'}, {n:'L', t:'ropa'}, {n:'XL', t:'ropa'}, {n:'XXL', t:'ropa'}, {n:'3XL', t:'ropa'},
       {n:'30', t:'pantalon'}, {n:'32', t:'pantalon'}, {n:'34', t:'pantalon'}, {n:'36', t:'pantalon'}, {n:'38', t:'pantalon'}, 
       {n:'30/30', t:'pantalon'}, {n:'32/30', t:'pantalon'}, {n:'34/32', t:'pantalon'}, {n:'36/32', t:'pantalon'}, {n:'38/32', t:'pantalon'}
     ];
     const insertSize = db.prepare('INSERT OR IGNORE INTO sizes (name, type) VALUES (@n, @t)');
     sizes.forEach(s => insertSize.run(s));
  }
}

// --- PRODUCTOS ---
export function getProducts() { return db.prepare('SELECT * FROM products ORDER BY created_at DESC').all(); }

export function createProduct(p: any) {
  if (p.stock < 0 || p.purchasePrice < 0 || p.salePrice < 0) throw new Error("Valores negativos no permitidos");
  return db.prepare(`INSERT INTO products (name, description, category_id, category_name, size, color, stock, purchase_price_usd, sale_price_usd) VALUES (@name, @description, @categoryId, @categoryName, @size, @color, @stock, @purchasePrice, @salePrice)`).run(p);
}

export function updateProduct(p: any) {
  if (p.stock < 0 || p.purchasePrice < 0 || p.salePrice < 0) throw new Error("Valores negativos no permitidos");
  return db.prepare(`UPDATE products SET name=@name, description=@description, category_id=@categoryId, category_name=@categoryName, size=@size, color=@color, stock=@stock, purchase_price_usd=@purchasePrice, sale_price_usd=@salePrice WHERE id=@id`).run(p);
}

export function deleteProduct(id: number) { return db.prepare('DELETE FROM products WHERE id = ?').run(id); }

// --- VENTAS ---
export function createSale(data: any) {
  return db.transaction(() => {
    const product = db.prepare('SELECT stock FROM products WHERE id = ?').get(data.productId) as any;
    if (!product) throw new Error('Producto no encontrado');
    if (data.quantity <= 0) throw new Error('Cantidad inválida');
    if (product.stock < data.quantity) throw new Error('Stock insuficiente');

    db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?').run(data.quantity, data.productId);
    db.prepare(`INSERT INTO sales (product_id, product_name, quantity, total_price, channel, channel_detail, date) VALUES (@productId, @productName, @quantity, @totalPrice, @channel, @channelDetail, @date)`).run(data);
  })();
}

export function getSalesHistory() { return db.prepare('SELECT * FROM sales ORDER BY date DESC').all(); }

// --- NUEVA: ESTADÍSTICAS ---
export function getTopSellingProducts(monthStr: string) {
  return db.prepare(`SELECT product_name, SUM(quantity) as total_qty, SUM(total_price) as total_money FROM sales WHERE strftime('%Y-%m', date) = ? GROUP BY product_name ORDER BY total_qty DESC LIMIT 5`).all(monthStr);
}

export function getSalesByChannel(monthStr: string) {
  return db.prepare(`
    SELECT channel, count(*) as count, SUM(total_price) as total 
    FROM sales 
    WHERE strftime('%Y-%m', date) = ? 
    GROUP BY channel 
    ORDER BY total DESC
  `).all(monthStr);
}

// --- AUXILIARES ---
export function getCategories() { return db.prepare('SELECT * FROM categories ORDER BY name ASC').all(); }
export function createCategory(c: any) { return db.prepare('INSERT INTO categories (name, requires_size, size_type) VALUES (?, ?, ?)').run(c.name, c.requiresSize ? 1 : 0, c.sizeType); }
export function deleteCategory(id: number) { return db.prepare('DELETE FROM categories WHERE id = ?').run(id); }
export function getColors() { return db.prepare('SELECT * FROM colors ORDER BY name ASC').all(); }
export function createColor(n: string) { return db.prepare('INSERT INTO colors (name) VALUES (?)').run(n); }
export function deleteColor(id: number) { return db.prepare('DELETE FROM colors WHERE id = ?').run(id); }
export function getSizes() { return db.prepare('SELECT * FROM sizes ORDER BY id ASC').all(); }
export function createSize(s: any) { return db.prepare('INSERT INTO sizes (name, type) VALUES (?, ?)').run(s.name, s.type); }
export function deleteSize(id: number) { return db.prepare('DELETE FROM sizes WHERE id = ?').run(id); }
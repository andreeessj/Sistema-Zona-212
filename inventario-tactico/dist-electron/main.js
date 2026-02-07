import { app, ipcMain, Menu, BrowserWindow } from "electron";
import path$1 from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import path from "path";
const dbPath = app.isPackaged ? path.join(app.getPath("userData"), "inventory.db") : path.join(process.cwd(), "inventory.db");
const db = new Database(dbPath, { verbose: console.log });
db.pragma("journal_mode = WAL");
function initDB() {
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
  const count = db.prepare("SELECT COUNT(*) as c FROM categories").get();
  if (count.c === 0) {
    console.log("Precargando datos iniciales...");
    const cats = [
      { n: "Cuchillería", r: 0, t: "ropa" },
      { n: "Luminaria", r: 0, t: "ropa" },
      { n: "Pantalones", r: 1, t: "pantalon" },
      { n: "Franelas", r: 1, t: "ropa" },
      { n: "Parches", r: 0, t: "ropa" },
      { n: "Correas Tácticas", r: 0, t: "ropa" },
      { n: "Varios", r: 0, t: "ropa" },
      { n: "Balaclavas", r: 0, t: "ropa" },
      { n: "Guantes", r: 1, t: "ropa" },
      { n: "Sombreros", r: 0, t: "ropa" },
      { n: "Chaquetas", r: 1, t: "ropa" },
      { n: "Morrales", r: 0, t: "ropa" }
    ];
    const insertCat = db.prepare("INSERT OR IGNORE INTO categories (name, requires_size, size_type) VALUES (@n, @r, @t)");
    cats.forEach((c) => insertCat.run(c));
    const colors = ["Negro", "Kaki", "Verde", "Multicam", "Multicam Oscuro", "Coyote", "Gris", "Azul", "Rojo", "Blanco", "Camuflaje", "Boa Negro", "Boa Marrón"];
    const insertCol = db.prepare("INSERT OR IGNORE INTO colors (name) VALUES (?)");
    colors.forEach((c) => insertCol.run(c));
    const sizes = [
      { n: "S", t: "ropa" },
      { n: "M", t: "ropa" },
      { n: "L", t: "ropa" },
      { n: "XL", t: "ropa" },
      { n: "XXL", t: "ropa" },
      { n: "3XL", t: "ropa" },
      { n: "30", t: "pantalon" },
      { n: "32", t: "pantalon" },
      { n: "34", t: "pantalon" },
      { n: "36", t: "pantalon" },
      { n: "38", t: "pantalon" },
      { n: "30/30", t: "pantalon" },
      { n: "32/30", t: "pantalon" },
      { n: "34/32", t: "pantalon" },
      { n: "36/32", t: "pantalon" },
      { n: "38/32", t: "pantalon" }
    ];
    const insertSize = db.prepare("INSERT OR IGNORE INTO sizes (name, type) VALUES (@n, @t)");
    sizes.forEach((s) => insertSize.run(s));
  }
}
function getProducts() {
  return db.prepare("SELECT * FROM products ORDER BY created_at DESC").all();
}
function createProduct(p) {
  if (p.stock < 0 || p.purchasePrice < 0 || p.salePrice < 0) throw new Error("Valores negativos no permitidos");
  return db.prepare(`INSERT INTO products (name, description, category_id, category_name, size, color, stock, purchase_price_usd, sale_price_usd) VALUES (@name, @description, @categoryId, @categoryName, @size, @color, @stock, @purchasePrice, @salePrice)`).run(p);
}
function updateProduct(p) {
  if (p.stock < 0 || p.purchasePrice < 0 || p.salePrice < 0) throw new Error("Valores negativos no permitidos");
  return db.prepare(`UPDATE products SET name=@name, description=@description, category_id=@categoryId, category_name=@categoryName, size=@size, color=@color, stock=@stock, purchase_price_usd=@purchasePrice, sale_price_usd=@salePrice WHERE id=@id`).run(p);
}
function deleteProduct(id) {
  return db.prepare("DELETE FROM products WHERE id = ?").run(id);
}
function createSale(data) {
  return db.transaction(() => {
    const product = db.prepare("SELECT stock FROM products WHERE id = ?").get(data.productId);
    if (!product) throw new Error("Producto no encontrado");
    if (data.quantity <= 0) throw new Error("Cantidad inválida");
    if (product.stock < data.quantity) throw new Error("Stock insuficiente");
    db.prepare("UPDATE products SET stock = stock - ? WHERE id = ?").run(data.quantity, data.productId);
    db.prepare(`INSERT INTO sales (product_id, product_name, quantity, total_price, channel, channel_detail, date) VALUES (@productId, @productName, @quantity, @totalPrice, @channel, @channelDetail, @date)`).run(data);
  })();
}
function getSalesHistory() {
  return db.prepare("SELECT * FROM sales ORDER BY date DESC").all();
}
function getTopSellingProducts(monthStr) {
  return db.prepare(`SELECT product_name, SUM(quantity) as total_qty, SUM(total_price) as total_money FROM sales WHERE strftime('%Y-%m', date) = ? GROUP BY product_name ORDER BY total_qty DESC LIMIT 5`).all(monthStr);
}
function getSalesByChannel(monthStr) {
  return db.prepare(`
    SELECT channel, count(*) as count, SUM(total_price) as total 
    FROM sales 
    WHERE strftime('%Y-%m', date) = ? 
    GROUP BY channel 
    ORDER BY total DESC
  `).all(monthStr);
}
function getCategories() {
  return db.prepare("SELECT * FROM categories ORDER BY name ASC").all();
}
function createCategory(c) {
  return db.prepare("INSERT INTO categories (name, requires_size, size_type) VALUES (?, ?, ?)").run(c.name, c.requiresSize ? 1 : 0, c.sizeType);
}
function deleteCategory(id) {
  return db.prepare("DELETE FROM categories WHERE id = ?").run(id);
}
function getColors() {
  return db.prepare("SELECT * FROM colors ORDER BY name ASC").all();
}
function createColor(n) {
  return db.prepare("INSERT INTO colors (name) VALUES (?)").run(n);
}
function deleteColor(id) {
  return db.prepare("DELETE FROM colors WHERE id = ?").run(id);
}
function getSizes() {
  return db.prepare("SELECT * FROM sizes ORDER BY id ASC").all();
}
function createSize(s) {
  return db.prepare("INSERT INTO sizes (name, type) VALUES (?, ?)").run(s.name, s.type);
}
function deleteSize(id) {
  return db.prepare("DELETE FROM sizes WHERE id = ?").run(id);
}
const __filename$1 = fileURLToPath(import.meta.url);
const __dirname$1 = path$1.dirname(__filename$1);
const DIST = path$1.join(__dirname$1, "../dist");
const VITE_PUBLIC = app.isPackaged ? DIST : path$1.join(DIST, "../public");
let win;
const VITE_DEV_SERVER_URL = process.env["VITE_DEV_SERVER_URL"];
function createWindow() {
  Menu.setApplicationMenu(null);
  win = new BrowserWindow({
    icon: path$1.join(VITE_PUBLIC, "electron-vite.svg"),
    width: 1400,
    height: 900,
    show: false,
    // No la mostramos hasta que esté lista para maximizarse
    webPreferences: {
      preload: path$1.join(__dirname$1, "preload.mjs"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.maximize();
  win.show();
  if (VITE_DEV_SERVER_URL) win.loadURL(VITE_DEV_SERVER_URL);
  else win.loadFile(path$1.join(DIST, "index.html"));
}
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.whenReady().then(() => {
  initDB();
  ipcMain.handle("get-products", () => getProducts());
  ipcMain.handle("create-product", (e, p) => createProduct(p));
  ipcMain.handle("update-product", (e, p) => updateProduct(p));
  ipcMain.handle("delete-product", (e, id) => deleteProduct(id));
  ipcMain.handle("create-sale", (e, d) => createSale(d));
  ipcMain.handle("get-sales-history", () => getSalesHistory());
  ipcMain.handle("get-top-selling", (e, month) => getTopSellingProducts(month));
  ipcMain.handle("get-sales-by-channel", (e, month) => getSalesByChannel(month));
  ipcMain.handle("get-categories", () => getCategories());
  ipcMain.handle("create-category", (e, c) => createCategory(c));
  ipcMain.handle("delete-category", (e, id) => deleteCategory(id));
  ipcMain.handle("get-colors", () => getColors());
  ipcMain.handle("create-color", (e, n) => createColor(n));
  ipcMain.handle("delete-color", (e, id) => deleteColor(id));
  ipcMain.handle("get-sizes", () => getSizes());
  ipcMain.handle("create-size", (e, s) => createSize(s));
  ipcMain.handle("delete-size", (e, id) => deleteSize(id));
  createWindow();
});

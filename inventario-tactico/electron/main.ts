import { app, BrowserWindow, ipcMain, Menu } from 'electron' // 1. Añadimos Menu aquí
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as db from './database';

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DIST = path.join(__dirname, '../dist')
const VITE_PUBLIC = app.isPackaged ? DIST : path.join(DIST, '../public')

let win: BrowserWindow | null
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']

function createWindow() {
  // 2. Quitamos el menú superior de toda la aplicación
  Menu.setApplicationMenu(null);

  win = new BrowserWindow({
    icon: path.join(VITE_PUBLIC, 'electron-vite.svg'),
    width: 1400, 
    height: 900,
    show: false, // No la mostramos hasta que esté lista para maximizarse
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true, 
      nodeIntegration: false,
    },
  })

  // 3. Forzamos el maximizado antes de mostrarla
  win.maximize();
  win.show();

  if (VITE_DEV_SERVER_URL) win.loadURL(VITE_DEV_SERVER_URL)
  else win.loadFile(path.join(DIST, 'index.html'))
}

// ... resto de tus IPC handlers se mantienen exactamente igual ...

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
app.whenReady().then(() => {
  db.initDB();

  // Productos
  ipcMain.handle('get-products', () => db.getProducts());
  ipcMain.handle('create-product', (e, p) => db.createProduct(p));
  ipcMain.handle('update-product', (e, p) => db.updateProduct(p));
  ipcMain.handle('delete-product', (e, id) => db.deleteProduct(id));

  // Ventas
  ipcMain.handle('create-sale', (e, d) => db.createSale(d));
  ipcMain.handle('get-sales-history', () => db.getSalesHistory());
  
  // Estadísticas
  ipcMain.handle('get-top-selling', (e, month) => db.getTopSellingProducts(month));
  ipcMain.handle('get-sales-by-channel', (e, month) => db.getSalesByChannel(month));

  // Config
  ipcMain.handle('get-categories', () => db.getCategories());
  ipcMain.handle('create-category', (e, c) => db.createCategory(c));
  ipcMain.handle('delete-category', (e, id) => db.deleteCategory(id));
  ipcMain.handle('get-colors', () => db.getColors());
  ipcMain.handle('create-color', (e, n) => db.createColor(n));
  ipcMain.handle('delete-color', (e, id) => db.deleteColor(id));
  ipcMain.handle('get-sizes', () => db.getSizes());
  ipcMain.handle('create-size', (e, s) => db.createSize(s));
  ipcMain.handle('delete-size', (e, id) => db.deleteSize(id));

  createWindow();
})
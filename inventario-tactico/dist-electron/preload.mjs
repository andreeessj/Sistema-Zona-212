"use strict";
const electron = require("electron");
electron.contextBridge.exposeInMainWorld("api", {
  getProducts: () => electron.ipcRenderer.invoke("get-products"),
  createProduct: (p) => electron.ipcRenderer.invoke("create-product", p),
  updateProduct: (p) => electron.ipcRenderer.invoke("update-product", p),
  deleteProduct: (id) => electron.ipcRenderer.invoke("delete-product", id),
  createSale: (data) => electron.ipcRenderer.invoke("create-sale", data),
  getSalesHistory: () => electron.ipcRenderer.invoke("get-sales-history"),
  // Estadísticas
  getTopSelling: (month) => electron.ipcRenderer.invoke("get-top-selling", month),
  getSalesByChannel: (month) => electron.ipcRenderer.invoke("get-sales-by-channel", month),
  getCategories: () => electron.ipcRenderer.invoke("get-categories"),
  createCategory: (c) => electron.ipcRenderer.invoke("create-category", c),
  deleteCategory: (id) => electron.ipcRenderer.invoke("delete-category", id),
  getColors: () => electron.ipcRenderer.invoke("get-colors"),
  createColor: (n) => electron.ipcRenderer.invoke("create-color", n),
  deleteColor: (id) => electron.ipcRenderer.invoke("delete-color", id),
  getSizes: () => electron.ipcRenderer.invoke("get-sizes"),
  createSize: (s) => electron.ipcRenderer.invoke("create-size", s),
  deleteSize: (id) => electron.ipcRenderer.invoke("delete-size", id)
});

import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('api', {
  getProducts: () => ipcRenderer.invoke('get-products'),
  createProduct: (p: any) => ipcRenderer.invoke('create-product', p),
  updateProduct: (p: any) => ipcRenderer.invoke('update-product', p),
  deleteProduct: (id: number) => ipcRenderer.invoke('delete-product', id),
  
  createSale: (data: any) => ipcRenderer.invoke('create-sale', data),
  getSalesHistory: () => ipcRenderer.invoke('get-sales-history'),
  
  // Estadísticas
  getTopSelling: (month: string) => ipcRenderer.invoke('get-top-selling', month),
  getSalesByChannel: (month: string) => ipcRenderer.invoke('get-sales-by-channel', month),

  getCategories: () => ipcRenderer.invoke('get-categories'),
  createCategory: (c: any) => ipcRenderer.invoke('create-category', c),
  deleteCategory: (id: number) => ipcRenderer.invoke('delete-category', id),

  getColors: () => ipcRenderer.invoke('get-colors'),
  createColor: (n: string) => ipcRenderer.invoke('create-color', n),
  deleteColor: (id: number) => ipcRenderer.invoke('delete-color', id),

  getSizes: () => ipcRenderer.invoke('get-sizes'),
  createSize: (s: any) => ipcRenderer.invoke('create-size', s),
  deleteSize: (id: number) => ipcRenderer.invoke('delete-size', id),
})
import { useState, useEffect } from 'react'

// --- ESTILOS & TEMA ---
const THEME = {
  bg: '#f0f2f5',
  primary: '#4f46e5', // Índigo moderno
  primaryHover: '#4338ca',
  secondary: '#64748b',
  success: '#10b981',
  danger: '#ef4444',
  text: '#1f2937',
  textSoft: '#6b7280',
  white: '#ffffff',
  border: '#e5e7eb',
  shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
}

// Inyectamos CSS global para hovers, scrollbars y resets
const GLOBAL_STYLES = `
  <style>
    body { margin: 0; font-family: 'Inter', system-ui, -apple-system, sans-serif; background: ${THEME.bg}; color: ${THEME.text}; }
    * { box-sizing: border-box; outline: none; }
    
    /* Scrollbar moderna */
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
    ::-webkit-scrollbar-thumb:hover { background: #94a3b8; }

    /* Inputs y Selects */
    input, select {
      transition: all 0.2s;
      border: 1px solid ${THEME.border};
      font-size: 14px;
    }
    input:focus, select:focus {
      border-color: ${THEME.primary};
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.1);
    }

    /* Botones */
    .btn { transition: transform 0.1s, opacity 0.2s; cursor: pointer; font-weight: 600; border: none; }
    .btn:active { transform: scale(0.98); }
    .btn:hover { opacity: 0.9; }

    /* Animaciones */
    .fade-in { animation: fadeIn 0.3s ease-in-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
    
    .card-hover:hover { transform: translateY(-2px); box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1); }
  </style>
`

function App() {
  const [view, setView] = useState<'inventory' | 'sales' | 'history' | 'config'>('inventory')
  
  // DATOS
  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [colors, setColors] = useState<any[]>([])
  const [sizes, setSizes] = useState<any[]>([])

  // VENTAS & STATS
  const [saleSearch, setSaleSearch] = useState('')
  const [cartItem, setCartItem] = useState<any>(null)
  const [topProducts, setTopProducts] = useState<any[]>([]) 
  const [channelStats, setChannelStats] = useState<any[]>([]) 

  const [saleForm, setSaleForm] = useState({
    qty: '', 
    date: new Date().toISOString().split('T')[0],
    channel: 'Tienda Física',
    channelDetail: ''
  })

  // INVENTARIO
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState({
    name: '', description: '', categoryId: '', categoryName: '',
    size: '', color: '', stock: '', purchasePrice: '', salePrice: ''      
  })

  // CONFIG
  const [newCat, setNewCat] = useState({ name: '', reqSize: false, sizeType: 'ropa' })
  const [newColor, setNewColor] = useState('')

  useEffect(() => { loadAllData(); }, [])
  useEffect(() => { if (view === 'sales') loadStats(); }, [view])

  const loadAllData = async () => {
    try {
      const [p, cat, col, siz] = await Promise.all([
        (window as any).api.getProducts(), (window as any).api.getCategories(),
        (window as any).api.getColors(), (window as any).api.getSizes()
      ])
      setProducts(p); setCategories(cat); setColors(col); setSizes(siz);
    } catch (e) { console.error(e) }
  }

  const loadStats = async () => {
    const currentMonth = new Date().toISOString().substring(0, 7)
    const tops = await (window as any).api.getTopSelling(currentMonth)
    const channels = await (window as any).api.getSalesByChannel(currentMonth)
    setTopProducts(tops)
    setChannelStats(channels)
  }

  // --- LÓGICA DE NEGOCIO (Idéntica a la anterior) ---
  const handleSaleSubmit = async (e: any) => {
    e.preventDefault()
    if (!cartItem) return
    const qty = parseInt(saleForm.qty)
    if (isNaN(qty) || qty <= 0) return alert('❌ Cantidad inválida')
    if (qty > cartItem.stock) return alert(`❌ Stock insuficiente (Máx: ${cartItem.stock})`)
    const today = new Date().toISOString().split('T')[0]
    if (saleForm.date > today) return alert('❌ No puedes registrar ventas futuras.')
    
    const totalUSD = qty * cartItem.sale_price_usd
    const finalChannel = saleForm.channel === 'Otro' ? saleForm.channelDetail : saleForm.channel

    if (confirm(`CONFIRMAR VENTA\n\nProducto: ${cartItem.name}\nTotal: $${totalUSD.toFixed(2)}\n\n¿Proceder?`)) {
      try {
        await (window as any).api.createSale({
          productId: cartItem.id, productName: cartItem.name, quantity: qty,
          totalPrice: totalUSD, channel: finalChannel, channelDetail: saleForm.channelDetail, date: saleForm.date
        })
        alert('✅ Venta registrada.')
        setCartItem(null); setSaleForm({ ...saleForm, qty: '', channelDetail: '' }); setSaleSearch(''); loadAllData(); loadStats();
      } catch (err) { alert('Error: ' + err) }
    }
  }

  const handleProductSubmit = async (e: any) => {
    e.preventDefault()
    const stock = Number(form.stock); const pPrice = Number(form.purchasePrice); const sPrice = Number(form.salePrice);
    if (stock < 0 || pPrice < 0 || sPrice < 0) return alert('❌ No se permiten valores negativos')
    const cat = categories.find(c => c.id == form.categoryId)
    const reqSize = cat ? cat.requires_size === 1 : false
    if (reqSize && !form.size) return alert('❌ Categoría requiere talla')

    const payload = { ...form, stock, purchasePrice: pPrice, salePrice: sPrice, categoryName: cat ? cat.name : 'Varios', size: reqSize ? form.size : 'N/A' }
    try {
      if (editingId) await (window as any).api.updateProduct({ ...payload, id: editingId })
      else await (window as any).api.createProduct(payload)
      alert(editingId ? '✅ Actualizado' : '✅ Creado'); handleCancelEdit(); loadAllData()
    } catch (err) { alert('Error guardando producto') }
  }

  const handleEdit = (p: any) => {
    setEditingId(p.id)
    setForm({ name: p.name, description: p.description||'', categoryId: p.category_id, categoryName: p.category_name, size: p.size, color: p.color, stock: String(p.stock), purchasePrice: String(p.purchase_price_usd), salePrice: String(p.sale_price_usd) })
    setView('inventory'); window.scrollTo(0,0)
  }
  const handleCancelEdit = () => { setEditingId(null); setForm({ name:'', description:'', categoryId: categories[0]?.id||'', categoryName:'', size:'', color: colors[0]?.name||'', stock:'', purchasePrice:'', salePrice:'' }) }
  const handleDelete = async (id:number) => { if(confirm('¿Eliminar?')) { await (window as any).api.deleteProduct(id); loadAllData() } }
  const handleFormChange = (e: any) => { const { name, value } = e.target; setForm(prev => ({ ...prev, [name]: value })) }

  // Helpers
  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(saleSearch.toLowerCase()))
  const currentCatObj = categories.find(c => c.id == form.categoryId)
  const showSize = currentCatObj ? currentCatObj.requires_size === 1 : false
  const targetSizeType = currentCatObj ? currentCatObj.size_type : 'ropa'
  const availableSizes = sizes.filter(s => s.type === targetSizeType)
  
  // Estilos Auxiliares
  const cardStyle = { background: THEME.white, borderRadius: '12px', boxShadow: THEME.shadow, padding: '24px', border: `1px solid ${THEME.border}` }
  const inputStyle = { width: '100%', padding: '10px 12px', borderRadius: '8px', border: `1px solid ${THEME.border}`, outline: 'none', background: '#f9fafb' }
  const labelStyle = { display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: '600', color: THEME.textSoft }

  return (
    <>
      <div dangerouslySetInnerHTML={{ __html: GLOBAL_STYLES }} />
      
      <div style={{ maxWidth: '1280px', margin: '0 auto', minHeight: '100vh', padding: '20px' }}>
        
        {/* HEADER MODERNO */}
        <header style={{ ...cardStyle, padding: '15px 30px', marginBottom: '25px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'linear-gradient(to right, #ffffff, #f9fafb)', gap: '40px'}}>
          <div>
            <h1 style={{ margin: 0, fontSize: '24px', fontWeight: '800', color: THEME.text, letterSpacing: '-0.5px' }}>
              ZONA <span style={{ color: THEME.primary }}>212</span>
            </h1>
            <span style={{ fontSize: '12px', color: THEME.success, background: '#ecfdf5', padding: '2px 8px', borderRadius: '10px', fontWeight: '600' }}>v8.2 Stable</span>
          </div>

          <nav style={{ background: '#eef2ff', padding: '7px', borderRadius: '12px', display: 'flex', gap: '5px' }}>
            {[
              { id: 'sales', icon: '🛍️', label: 'Ventas' },
              { id: 'history', icon: '📅', label: 'Historial' },
              { id: 'inventory', icon: '📦', label: 'Inventario' },
              { id: 'config', icon: '⚙️', label: 'Config' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setView(tab.id as any)}
                className="btn"
                style={{
                  padding: '8px 20px',
                  borderRadius: '8px',
                  background: view === tab.id ? THEME.white : 'transparent',
                  color: view === tab.id ? THEME.primary : THEME.textSoft,
                  boxShadow: view === tab.id ? '0 2px 5px rgba(0,0,0,0.05)' : 'none',
                  fontSize: '14px'
                }}
              >
                <span style={{ marginRight: '6px' }}>{tab.icon}</span>{tab.label}
              </button>
            ))}
          </nav>
        </header>

        {/* --- VISTA VENTAS --- */}
        {view === 'sales' && (
          <div className="fade-in" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr 0.8fr', gap: '20px', height: 'calc(100vh - 140px)' }}>
            
            {/* 1. Catálogo */}
            <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', padding: '0' }}>
              <div style={{ padding: '20px', borderBottom: `1px solid ${THEME.border}` }}>
                <h3 style={{ margin: '0 0 10px 0', color: THEME.textSoft, fontSize: '14px', textTransform: 'uppercase' }}>🔎 Buscar Producto</h3>
                <input 
                  placeholder="Escribe el nombre del producto..." 
                  value={saleSearch} 
                  onChange={e => setSaleSearch(e.target.value)} 
                  style={{ ...inputStyle, fontSize: '16px', padding: '12px' }} 
                  autoFocus
                />
              </div>
              <div style={{ flex: 1, overflowY: 'auto', padding: '10px' }}>
                {filteredProducts.map(p => (
                  <div key={p.id} onClick={() => { setCartItem(p); setSaleForm({...saleForm, qty:'1'}) }} 
                       className="card-hover"
                       style={{ 
                         padding: '15px', marginBottom: '10px', borderRadius: '10px', cursor: 'pointer', transition: 'all 0.2s',
                         background: cartItem?.id === p.id ? '#eff6ff' : 'white', 
                         border: cartItem?.id === p.id ? `2px solid ${THEME.primary}` : `1px solid ${THEME.border}`,
                         display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                       }}>
                    <div>
                      <div style={{ fontWeight: '700', fontSize: '15px', color: THEME.text }}>{p.name}</div>
                      <div style={{ fontSize: '12px', color: THEME.textSoft, marginTop: '4px' }}>
                        <span style={{ background: '#f3f4f6', padding: '2px 6px', borderRadius: '4px', marginRight: '5px' }}>{p.category_name}</span>
                        {p.size !== 'N/A' && <span style={{ marginRight: '5px' }}>📏 {p.size}</span>}
                        <span>🎨 {p.color}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: THEME.primary, fontWeight: '800', fontSize: '16px' }}>${p.sale_price_usd}</div>
                      <div style={{ fontSize: '11px', fontWeight: '600', color: p.stock > 5 ? THEME.success : THEME.danger }}>
                        {p.stock} unid.
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2. Formulario de Venta */}
            <div style={{ ...cardStyle, height: 'fit-content' }}>
              <h3 style={{ marginTop: 0, color: THEME.text, borderBottom: `2px solid ${THEME.primary}`, paddingBottom: '10px', display: 'inline-block' }}>🛒 Facturación</h3>
              
              {cartItem ? (
                <form onSubmit={handleSaleSubmit} className="fade-in">
                  <div style={{ background: '#f8fafc', padding: '15px', borderRadius: '10px', marginBottom: '20px', border: `1px solid ${THEME.border}`, textAlign: 'center' }}>
                    <div style={{ fontSize: '13px', color: THEME.textSoft, marginBottom: '5px' }}>Producto Seleccionado</div>
                    <div style={{ fontSize: '18px', fontWeight: '800', color: THEME.text }}>{cartItem.name}</div>
                    <div style={{ fontSize: '24px', fontWeight: '900', color: THEME.primary, marginTop: '5px' }}>${cartItem.sale_price_usd}</div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginBottom: '15px' }}>
                     <div>
                       <label style={labelStyle}>Cantidad</label>
                       <input type="number" value={saleForm.qty} onChange={e => setSaleForm({...saleForm, qty:e.target.value})} style={{...inputStyle, fontSize: '18px', fontWeight: 'bold', textAlign: 'center'}} />
                     </div>
                     <div>
                       <label style={labelStyle}>Fecha</label>
                       <input type="date" value={saleForm.date} max={new Date().toISOString().split('T')[0]} onChange={e => setSaleForm({...saleForm, date:e.target.value})} style={inputStyle} />
                     </div>
                  </div>

                  <div style={{ marginBottom: '15px' }}>
                     <label style={labelStyle}>Canal de Venta</label>
                     <select value={saleForm.channel} onChange={e => setSaleForm({...saleForm, channel:e.target.value})} style={inputStyle}>
                       {['Tienda Física', 'Instagram', 'Facebook', 'MercadoLibre', 'WhatsApp', 'Otro'].map(c => <option key={c}>{c}</option>)}
                     </select>
                  </div>

                  {saleForm.channel === 'Otro' && (
                    <div style={{ marginBottom: '15px' }} className="fade-in">
                       <label style={labelStyle}>Especifique</label>
                       <input placeholder="Ej. Referido..." value={saleForm.channelDetail} onChange={e => setSaleForm({...saleForm, channelDetail:e.target.value})} style={inputStyle} />
                    </div>
                  )}

                  <button type="submit" className="btn" style={{ width: '100%', padding: '16px', background: THEME.success, color: 'white', borderRadius: '8px', fontSize: '16px', marginTop: '10px', boxShadow: '0 4px 6px rgba(16, 185, 129, 0.3)' }}>
                    ✅ CONFIRMAR VENTA
                  </button>
                </form>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: THEME.textSoft }}>
                  <div style={{ fontSize: '40px', marginBottom: '10px', opacity: 0.5 }}>👈</div>
                  Selecciona un producto del catálogo para comenzar.
                </div>
              )}
            </div>

            {/* 3. Estadísticas Rápidas */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ ...cardStyle, padding: '20px' }}>
                <h4 style={{ margin: '0 0 15px 0', color: THEME.textSoft, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px' }}>🏆 Top Productos (Mes)</h4>
                {topProducts.length === 0 ? <p style={{fontSize:'13px', color: THEME.textSoft}}>Sin datos recientes.</p> : (
                  <ul style={{ padding: 0, margin: 0, listStyle: 'none' }}>
                    {topProducts.map((p, idx) => (
                      <li key={idx} style={{ marginBottom: '10px', fontSize: '13px', display: 'flex', justifyContent: 'space-between', borderBottom: '1px dashed #eee', paddingBottom: '5px' }}>
                        <span style={{ fontWeight: '600', color: THEME.text }}>{idx + 1}. {p.product_name}</span>
                        <span style={{ background: '#e0e7ff', color: THEME.primary, padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold' }}>{p.total_qty} un</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div style={{ ...cardStyle, padding: '20px' }}>
                <h4 style={{ margin: '0 0 15px 0', color: THEME.textSoft, fontSize: '12px', textTransform: 'uppercase', letterSpacing: '1px' }}>📊 Canales (Mes)</h4>
                {channelStats.length === 0 ? <p style={{fontSize:'13px', color: THEME.textSoft}}>Sin datos.</p> : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {channelStats.map((c, idx) => (
                      <div key={idx} style={{ fontSize: '12px' }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontWeight: '600' }}>
                            <span>{c.channel}</span> <span>${c.total.toFixed(2)}</span>
                         </div>
                         <div style={{ background: '#f3f4f6', height: '6px', borderRadius: '3px', width: '100%', overflow: 'hidden' }}>
                           <div style={{ background: idx === 0 ? THEME.primary : THEME.secondary, height: '100%', borderRadius: '3px', width: `${(c.total / channelStats[0].total) * 100}%` }}></div>
                         </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* --- VISTA INVENTARIO --- */}
        {view === 'inventory' && (
          <div className="fade-in">
             <div style={{ ...cardStyle, marginBottom: '25px', background: editingId ? '#fffbeb' : THEME.white, border: editingId ? '2px solid #fcd34d' : cardStyle.border }}>
              <h3 style={{ margin: '0 0 20px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                {editingId ? '✏️ Editando Producto' : '✨ Nuevo Producto'}
              </h3>
              <form onSubmit={handleProductSubmit}>
                 <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '20px', marginBottom: '15px' }}>
                    <div><label style={labelStyle}>Nombre del Producto</label><input name="name" value={form.name} onChange={handleFormChange} style={inputStyle} required placeholder="Ej. Franela Básica..."/></div>
                    <div><label style={labelStyle}>Categoría</label><select name="categoryId" value={form.categoryId} onChange={handleFormChange} style={inputStyle}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                    <div><label style={labelStyle}>Stock Inicial</label><input type="number" name="stock" value={form.stock} onChange={handleFormChange} style={inputStyle} placeholder="0"/></div>
                 </div>
                 <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: '20px', marginBottom: '15px' }}>
                    {showSize ? <div><label style={labelStyle}>Talla ({targetSizeType})</label><select name="size" value={form.size} onChange={handleFormChange} style={inputStyle}><option value="">- Seleccionar -</option>{availableSizes.map(s=><option key={s.id} value={s.name}>{s.name}</option>)}</select></div> : <div><label style={labelStyle}>Talla</label><input disabled value="N/A" style={{...inputStyle, background: '#f3f4f6', color: '#999'}}/></div>}
                    <div><label style={labelStyle}>Color</label><select name="color" value={form.color} onChange={handleFormChange} style={inputStyle}>{colors.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
                    <div><label style={labelStyle}>Descripción (Opcional)</label><input name="description" value={form.description} onChange={handleFormChange} style={inputStyle} placeholder="Detalles extra..."/></div>
                 </div>
                 <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: '20px' }}>
                    <div><label style={labelStyle}>Costo ($)</label><input type="number" step="0.01" name="purchasePrice" value={form.purchasePrice} onChange={handleFormChange} style={inputStyle} placeholder="0.00"/></div>
                    <div><label style={labelStyle}>Venta ($)</label><input type="number" step="0.01" name="salePrice" value={form.salePrice} onChange={handleFormChange} style={inputStyle} placeholder="0.00"/></div>
                    <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
                      <button className="btn" style={{ flex: 1, padding: '12px', background: THEME.primary, color: 'white', borderRadius: '8px', boxShadow: '0 4px 6px rgba(79, 70, 229, 0.3)' }}>{editingId?'GUARDAR CAMBIOS':'CREAR PRODUCTO'}</button>
                      {editingId && <button type="button" onClick={handleCancelEdit} className="btn" style={{ background: THEME.secondary, color: 'white', padding: '12px 20px', borderRadius: '8px' }}>Cancelar</button>}
                    </div>
                 </div>
              </form>
             </div>

             <div style={{ ...cardStyle, padding: 0, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '14px' }}>
                <thead style={{ background: '#f8fafc', borderBottom: `2px solid ${THEME.border}`, color: THEME.textSoft }}>
                  <tr>
                    <th style={{ padding: '15px', textAlign: 'left' }}>Producto / Detalles</th>
                    <th style={{ padding: '15px', textAlign: 'center' }}>Stock</th>
                    <th style={{ padding: '15px', textAlign: 'right' }}>Precio</th>
                    <th style={{ padding: '15px', textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p, i) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9', background: i % 2 === 0 ? 'white' : '#fafafa' }}>
                      <td style={{ padding: '15px' }}>
                        <div style={{ fontWeight: '700', color: THEME.text }}>{p.name}</div>
                        <div style={{ fontSize: '12px', color: THEME.textSoft, marginTop: '4px' }}>
                          <span style={{background:'#e0e7ff', color: THEME.primary, padding:'2px 6px', borderRadius:'4px', marginRight:'6px'}}>{p.category_name}</span>
                          {p.size !== 'N/A' && <span style={{ marginRight: '6px' }}>{p.size}</span>}
                          <span>{p.color}</span>
                        </div>
                      </td>
                      <td style={{ padding: '15px', textAlign: 'center' }}>
                          <span style={{ fontWeight: '700', color: p.stock < 5 ? THEME.danger : THEME.text, background: p.stock < 5 ? '#fef2f2' : 'transparent', padding: '4px 10px', borderRadius: '20px' }}>
                            {p.stock}
                          </span>
                      </td>
                      <td style={{ padding: '15px', textAlign: 'right', fontWeight: '700', color: THEME.success }}>${p.sale_price_usd}</td>
                      <td style={{ padding: '15px', textAlign: 'right' }}>
                        <button onClick={() => handleEdit(p)} className="btn" style={{ marginRight: '8px', background: '#eff6ff', color: THEME.primary, padding: '6px 10px', borderRadius: '6px' }}>✏️</button>
                        <button onClick={() => handleDelete(p.id)} className="btn" style={{ background: '#fef2f2', color: THEME.danger, padding: '6px 10px', borderRadius: '6px' }}>🗑️</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
             </div>
          </div>
        )}

        {/* --- VISTA HISTORIAL --- */}
        {view === 'history' && (
          <div className="fade-in">
             <SalesHistoryView />
          </div>
        )}

        {/* --- CONFIG --- */}
        {view === 'config' && (
          <div className="fade-in" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '25px' }}>
             
             {/* CATEGORÍAS */}
             <div style={cardStyle}>
               <h3 style={{ borderBottom: `2px solid ${THEME.primary}`, paddingBottom: '10px', marginTop: 0, color: THEME.primary }}>📂 Categorías</h3>
               <form onSubmit={e=>{e.preventDefault(); (window as any).api.createCategory(newCat).then(()=> { loadAllData(); setNewCat({...newCat, name:''}) })}} style={{marginBottom:'20px', background:'#f8fafc', padding:'15px', borderRadius:'8px', border:`1px solid ${THEME.border}`}}>
                 <label style={labelStyle}>Nombre Nueva Categoría</label>
                 <input value={newCat.name} onChange={e=>setNewCat({...newCat,name:e.target.value})} style={inputStyle} placeholder="Ej. Pantalones" required/>
                 <div style={{ margin: '15px 0', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '14px' }}>
                   <input type="checkbox" checked={newCat.reqSize} onChange={e=>setNewCat({...newCat,reqSize:e.target.checked})} id="chkSize" style={{width:'auto'}}/> 
                   <label htmlFor="chkSize" style={{cursor:'pointer'}}>¿Requiere Talla?</label>
                 </div>
                 {newCat.reqSize && (
                   <div className="fade-in">
                     <label style={labelStyle}>Tipo de Talla</label>
                     <select value={newCat.sizeType} onChange={e=>setNewCat({...newCat,sizeType:e.target.value})} style={{...inputStyle, marginBottom:'10px'}}>
                       <option value="ropa">Ropa (S, M, L...)</option>
                       <option value="pantalon">Pantalón (30/32...)</option>
                       <option value="capacidad">Capacidad (Litros)</option>
                     </select>
                   </div>
                 )}
                 <button className="btn" style={{width:'100%', background: THEME.primary, color:'white', padding:'10px', borderRadius:'6px', marginTop:'5px'}}>+ Agregar Categoría</button>
               </form>
               <ul style={{ listStyle: 'none', padding: 0, maxHeight: '300px', overflowY: 'auto' }}>
                 {categories.map(c=><li key={c.id} style={{display:'flex', justifyContent:'space-between', padding:'10px', borderBottom:`1px solid ${THEME.border}`, alignItems:'center'}}>
                   <span style={{fontWeight:'500'}}>{c.name} <small style={{color:THEME.textSoft, marginLeft:'5px'}}>({c.requires_size ? 'Con Talla' : 'Simple'})</small></span>
                   <button onClick={()=>(window as any).api.deleteCategory(c.id).then(loadAllData)} className="btn" style={{color:THEME.danger, background:'#fef2f2', width:'24px', height:'24px', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center'}}>×</button>
                 </li>)}
               </ul>
             </div>
             
             {/* COLORES */}
             <div style={cardStyle}>
               <h3 style={{ borderBottom: `2px solid ${THEME.success}`, paddingBottom: '10px', marginTop: 0, color: THEME.success }}>🎨 Colores</h3>
               <form onSubmit={e=>{e.preventDefault();(window as any).api.createColor(newColor).then(loadAllData);setNewColor('')}} style={{marginBottom:'20px', display:'flex', gap:'8px'}}>
                 <input value={newColor} onChange={e=>setNewColor(e.target.value)} style={inputStyle} placeholder="Nuevo Color..."/>
                 <button className="btn" style={{background: THEME.success, color:'white', padding:'0 20px', borderRadius:'8px'}}>Agregar</button>
               </form>
               <div style={{display:'flex', flexWrap:'wrap', gap:'8px'}}>
                 {colors.map(c=>(
                   <span key={c.id} style={{background:'white', border:`1px solid ${THEME.border}`, padding:'6px 12px', borderRadius:'20px', fontSize:'13px', display:'flex', alignItems:'center', gap:'6px', boxShadow:'0 1px 2px rgba(0,0,0,0.05)'}}>
                     <div style={{width:'10px', height:'10px', borderRadius:'50%', background: THEME.text}}></div>
                     {c.name}
                     <button onClick={()=>(window as any).api.deleteColor(c.id).then(loadAllData)} className="btn" style={{color:THEME.textSoft, marginLeft:'2px'}}>×</button>
                   </span>
                 ))}
               </div>
             </div>
          </div>
        )}
      </div>
    </>
  )
}

// --- HISTORIAL (Visualmente Mejorado) ---
function SalesHistoryView() {
  const [history, setHistory] = useState<any[]>([])
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => { 
    (window as any).api.getSalesHistory()
      .then((data: any) => {
        if (Array.isArray(data)) {
          const safeData = data.map((item: any) => ({
            id: item?.id || Math.random(),
            date: (item?.date && typeof item.date === 'string') ? item.date : '2020-01-01',
            product_name: item?.product_name || 'Desconocido',
            channel: item?.channel || 'General',
            channel_detail: item?.channel_detail || '',
            quantity: Number(item?.quantity) || 0,
            total_price: Number(item?.total_price) || 0
          }));
          setHistory(safeData)
        } else { setHistory([]) }
      })
      .catch((err: any) => setErrorMsg("Error BD"))
  }, [])

  if (errorMsg) return <div style={{padding:'20px', color: THEME.danger, background: '#fef2f2', borderRadius:'8px'}}>⚠️ {errorMsg}</div>
  
  const grouped = history.reduce((acc: any, sale: any) => {
    try {
      const m = sale.date.length >= 7 ? sale.date.substring(0, 7) : 'Sin Fecha';
      if (!acc[m]) acc[m] = []
      acc[m].push(sale)
    } catch (e) {}
    return acc
  }, {})

  const sortedMonths = Object.keys(grouped).sort().reverse()

  if (history.length === 0) return <div style={{padding:'60px', textAlign:'center', color: THEME.textSoft, background:'white', borderRadius:'12px', border:`1px solid ${THEME.border}`}}>📭 Historial de ventas vacío</div>

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
      {sortedMonths.map(month => {
        let monthTitle = month;
        try { if(month !== 'Sin Fecha') monthTitle = new Date(`${month}-02`).toLocaleDateString('es-ES', {month:'long', year:'numeric'}).toUpperCase(); } catch(e){}

        const monthTotal = grouped[month].reduce((sum:number, s:any)=>sum + s.total_price, 0);

        return (
          <div key={month} style={{ background: THEME.white, borderRadius: '12px', boxShadow: THEME.shadow, border: `1px solid ${THEME.border}`, overflow: 'hidden' }}>
             <div style={{ background: THEME.text, color: 'white', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '15px', letterSpacing: '1px' }}>{monthTitle}</h3>
                <span style={{ background: 'rgba(255,255,255,0.2)', padding: '2px 10px', borderRadius: '4px', fontSize: '13px' }}>Total: ${monthTotal.toFixed(2)}</span>
             </div>
             <table style={{width:'100%', borderCollapse:'collapse'}}>
               <thead style={{background:'#f8fafc', fontSize:'13px', color: THEME.textSoft}}>
                 <tr>
                   <th style={{padding:'12px 20px', textAlign:'left'}}>Día</th>
                   <th style={{padding:'12px', textAlign:'left'}}>Producto</th>
                   <th style={{padding:'12px'}}>Canal</th>
                   <th style={{padding:'12px', textAlign:'center'}}>Cant.</th>
                   <th style={{padding:'12px 20px', textAlign:'right'}}>Total $</th>
                 </tr>
               </thead>
               <tbody style={{ fontSize: '14px' }}>
                 {grouped[month].map((h:any, idx:number) => (
                   <tr key={h.id} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 0 ? 'white' : '#fafafa' }}>
                     <td style={{padding:'12px 20px', color: THEME.textSoft}}>{h.date.substring(8)}</td>
                     <td style={{padding:'12px', fontWeight: '600'}}>{h.product_name}</td>
                     <td style={{padding:'12px', textAlign:'center'}}>
                        <span style={{background: '#eff6ff', color: THEME.primary, padding:'3px 8px', borderRadius:'12px', fontSize:'11px', fontWeight: '600'}}>
                          {h.channel === 'Otro' ? h.channel_detail : h.channel}
                        </span>
                     </td>
                     <td style={{padding:'12px', textAlign:'center', color: THEME.textSoft}}>{h.quantity}</td>
                     <td style={{padding:'12px 20px', textAlign:'right', fontWeight:'700', color: THEME.success}}>${h.total_price.toFixed(2)}</td>
                   </tr>
                 ))}
               </tbody>
             </table>
          </div>
        )
      })}
    </div>
  )
}

export default App
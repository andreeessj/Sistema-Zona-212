import { useState, useEffect } from 'react'

function App() {
  const [view, setView] = useState<'inventory' | 'sales' | 'history' | 'config'>('inventory')
  
  // DATOS
  const [products, setProducts] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])
  const [colors, setColors] = useState<any[]>([])
  const [sizes, setSizes] = useState<any[]>([])

  // VENTAS & ESTADÍSTICAS
  const [saleSearch, setSaleSearch] = useState('')
  const [cartItem, setCartItem] = useState<any>(null)
  
  // Stats States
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
    size: '', color: '', 
    stock: '', 
    purchasePrice: '', salePrice: ''      
  })

  // CONFIG AUX
  const [newCat, setNewCat] = useState({ name: '', reqSize: false, sizeType: 'ropa' })
  const [newColor, setNewColor] = useState('')

  // --- INIT ---
  useEffect(() => { 
    loadAllData();
  }, [])

  useEffect(() => { if (view === 'sales') loadStats(); }, [view])

  const loadAllData = async () => {
    try {
      const [p, cat, col, siz] = await Promise.all([
        (window as any).api.getProducts(),
        (window as any).api.getCategories(),
        (window as any).api.getColors(),
        (window as any).api.getSizes()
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

  // ==================== LÓGICA VENTAS ====================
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

  // ==================== LÓGICA INVENTARIO ====================
  const handleProductSubmit = async (e: any) => {
    e.preventDefault()
    const stock = Number(form.stock); const pPrice = Number(form.purchasePrice); const sPrice = Number(form.salePrice);
    if (stock < 0 || pPrice < 0 || sPrice < 0) return alert('❌ No se permiten valores negativos')

    const cat = categories.find(c => c.id == form.categoryId)
    const reqSize = cat ? cat.requires_size === 1 : false
    if (reqSize && !form.size) return alert('❌ Categoría requiere talla')

    const payload = {
      ...form, stock, purchasePrice: pPrice, salePrice: sPrice,
      categoryName: cat ? cat.name : 'Varios', size: reqSize ? form.size : 'N/A'
    }

    try {
      if (editingId) await (window as any).api.updateProduct({ ...payload, id: editingId })
      else await (window as any).api.createProduct(payload)
      alert(editingId ? '✅ Actualizado' : '✅ Creado'); handleCancelEdit(); loadAllData()
    } catch (err) { alert('Error guardando producto') }
  }

  const handleEdit = (p: any) => {
    setEditingId(p.id)
    setForm({
      name: p.name, description: p.description||'', categoryId: p.category_id, categoryName: p.category_name,
      size: p.size, color: p.color, stock: String(p.stock), purchasePrice: String(p.purchase_price_usd), salePrice: String(p.sale_price_usd)
    })
    setView('inventory'); window.scrollTo(0,0)
  }
  const handleCancelEdit = () => {
    setEditingId(null)
    setForm({ name:'', description:'', categoryId: categories[0]?.id||'', categoryName:'', size:'', color: colors[0]?.name||'', stock:'', purchasePrice:'', salePrice:'' })
  }
  const handleDelete = async (id:number) => { if(confirm('¿Eliminar?')) { await (window as any).api.deleteProduct(id); loadAllData() } }
  const handleFormChange = (e: any) => { const { name, value } = e.target; setForm(prev => ({ ...prev, [name]: value })) }

  // Variables Render
  const filteredProducts = products.filter(p => p.name.toLowerCase().includes(saleSearch.toLowerCase()))
  const currentCatObj = categories.find(c => c.id == form.categoryId)
  const showSize = currentCatObj ? currentCatObj.requires_size === 1 : false
  const targetSizeType = currentCatObj ? currentCatObj.size_type : 'ropa'
  const availableSizes = sizes.filter(s => s.type === targetSizeType)
  
  const btnTab = (active: boolean) => ({ padding: '10px 15px', cursor: 'pointer', border: 'none', background: active ? '#343a40' : '#e9ecef', color: active ? 'white' : 'black', fontWeight: 'bold' as 'bold', marginRight: '5px', borderRadius: '5px 5px 0 0' })
  const inputStyle = { width: '100%', padding: '8px', border: '1px solid #ccc', borderRadius: '4px' }

  return (
    <div style={{ padding: '20px', fontFamily: 'Segoe UI, sans-serif', maxWidth: '1250px', margin: '0 auto', background: '#f4f6f9', minHeight: '100vh' }}>
      
      {/* HEADER LIMPIO (SIN BCV) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '15px 20px', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.05)', marginBottom: '20px' }}>
        <h1 style={{ margin: 0, color:'#343a40' }}>Zona 212 <span style={{fontSize:'14px', color:'#999', fontWeight:'normal'}}>v8.1 Final</span></h1>
        
        <div>
           <button onClick={() => setView('sales')} style={{...btnTab(view === 'sales'), background: view==='sales'?'#28a745':'#e9ecef'}}>💰 Ventas</button>
           <button onClick={() => setView('history')} style={btnTab(view === 'history')}>📅 Historial</button>
           <button onClick={() => setView('inventory')} style={btnTab(view === 'inventory')}>📦 Inventario</button>
           <button onClick={() => setView('config')} style={btnTab(view === 'config')}>⚙️ Config</button>
        </div>
      </div>

      {/* --- VISTA VENTAS --- */}
      {view === 'sales' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 0.8fr', gap: '20px' }}>
          
          {/* 1. Buscador */}
          <div style={{background:'white', padding:'15px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)'}}>
            <h3>🔍 Buscar</h3>
            <input placeholder="Nombre..." value={saleSearch} onChange={e => setSaleSearch(e.target.value)} style={{...inputStyle, marginBottom:'10px'}} />
            <div style={{ height:'500px', overflowY:'auto', borderTop:'1px solid #eee' }}>
              {filteredProducts.map(p => (
                <div key={p.id} onClick={() => { setCartItem(p); setSaleForm({...saleForm, qty:'1'}) }} 
                     style={{ padding:'10px', borderBottom:'1px solid #eee', cursor:'pointer', background: cartItem?.id === p.id ? '#d1e7dd' : 'white', display:'flex', justifyContent:'space-between' }}>
                  <div><div style={{fontWeight:'bold'}}>{p.name}</div><div style={{fontSize:'12px', color:'#666'}}>{p.size} | {p.color}</div></div>
                  <div style={{textAlign:'right'}}><div style={{color:'#28a745', fontWeight:'bold'}}>${p.sale_price_usd}</div><div style={{fontSize:'11px', color: p.stock>0?'#666':'red'}}>Stock: {p.stock}</div></div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Formulario */}
          <div style={{ background:'white', padding:'20px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)', height:'fit-content' }}>
            <h3>🛒 Procesar Venta</h3>
            {cartItem ? (
              <form onSubmit={handleSaleSubmit}>
                <div style={{ background:'#f8f9fa', padding:'10px', borderRadius:'5px', marginBottom:'15px', border:'1px solid #eee' }}>
                  <h3 style={{margin:'0 0 5px 0'}}>{cartItem.name}</h3>
                  <div style={{fontSize:'18px', color:'#28a745', fontWeight:'bold'}}>${cartItem.sale_price_usd}</div>
                </div>
                <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px', marginBottom:'10px'}}>
                   <div><label>Cantidad</label><input type="number" value={saleForm.qty} onChange={e => setSaleForm({...saleForm, qty:e.target.value})} style={inputStyle} autoFocus /></div>
                   <div><label>Fecha</label><input type="date" value={saleForm.date} max={new Date().toISOString().split('T')[0]} onChange={e => setSaleForm({...saleForm, date:e.target.value})} style={inputStyle} /></div>
                </div>
                <div style={{marginBottom:'10px'}}>
                   <label>Canal</label>
                   <select value={saleForm.channel} onChange={e => setSaleForm({...saleForm, channel:e.target.value})} style={inputStyle}>
                     <option>Tienda Física</option><option>Instagram</option><option>Facebook</option><option>MercadoLibre</option><option>WhatsApp</option><option>Otro</option>
                   </select>
                </div>
                {saleForm.channel === 'Otro' && <input placeholder="Detalle..." value={saleForm.channelDetail} onChange={e => setSaleForm({...saleForm, channelDetail:e.target.value})} style={{...inputStyle, marginBottom:'10px'}} />}
                <button type="submit" style={{ width:'100%', padding:'15px', background:'#28a745', color:'white', border:'none', fontSize:'16px', fontWeight:'bold', marginTop:'15px', cursor:'pointer', borderRadius:'5px' }}>CONFIRMAR</button>
              </form>
            ) : <div style={{textAlign:'center', color:'#999', marginTop:'50px'}}>Selecciona un producto</div>}
          </div>

          {/* 3. Stats */}
          <div style={{ display:'flex', flexDirection:'column', gap:'20px' }}>
            {/* Top Productos */}
            <div style={{ background:'white', padding:'15px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)' }}>
              <h3 style={{marginTop:0}}>🏆 Top Mes</h3>
              {topProducts.length === 0 ? <p style={{color:'#999', fontSize:'13px'}}>Sin ventas</p> : (
                <ul style={{paddingLeft:'20px', margin:0, fontSize:'13px'}}>
                  {topProducts.map((p, idx) => (
                    <li key={idx} style={{marginBottom:'5px'}}><strong>{p.product_name}</strong> ({p.total_qty} un)</li>
                  ))}
                </ul>
              )}
            </div>

            {/* Top Canales */}
            <div style={{ background:'white', padding:'15px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)' }}>
              <h3 style={{marginTop:0}}>📱 Canales Mes</h3>
              {channelStats.length === 0 ? <p style={{color:'#999', fontSize:'13px'}}>Sin datos</p> : (
                <div style={{display:'flex', flexDirection:'column', gap:'8px'}}>
                  {channelStats.map((c, idx) => (
                    <div key={idx} style={{fontSize:'13px'}}>
                       <div style={{display:'flex', justifyContent:'space-between', marginBottom:'2px'}}>
                          <span>{c.channel}</span><strong>${c.total.toFixed(2)}</strong>
                       </div>
                       <div style={{background:'#e9ecef', height:'6px', borderRadius:'3px', width:'100%'}}>
                         <div style={{background:'#007bff', height:'100%', borderRadius:'3px', width: `${(c.total / channelStats[0].total) * 100}%`}}></div>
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
        <div style={{background:'white', padding:'20px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)'}}>
           <div style={{ background: editingId ? '#fff3cd' : '#f8f9fa', padding: '20px', borderRadius: '8px', marginBottom: '20px', border:'1px solid #eee' }}>
            <h3 style={{margin:'0 0 15px 0'}}>{editingId ? '✏️ Editar Producto' : '➕ Nuevo Producto'}</h3>
            <form onSubmit={handleProductSubmit}>
               <div style={{display:'grid', gridTemplateColumns:'2fr 1fr 1fr', gap:'15px', marginBottom:'10px'}}>
                  <div><label>Nombre</label><input name="name" value={form.name} onChange={handleFormChange} style={inputStyle} required/></div>
                  <div><label>Categoría</label><select name="categoryId" value={form.categoryId} onChange={handleFormChange} style={inputStyle}>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
                  <div><label>Stock</label><input type="number" name="stock" value={form.stock} onChange={handleFormChange} style={{...inputStyle, background:'white'}} placeholder="0"/></div>
               </div>
               <div style={{display:'grid', gridTemplateColumns:'1fr 1fr 2fr', gap:'15px', marginBottom:'10px'}}>
                  {showSize ? <div><label>Talla ({targetSizeType})</label><select name="size" value={form.size} onChange={handleFormChange} style={inputStyle}><option value="">-</option>{availableSizes.map(s=><option key={s.id} value={s.name}>{s.name}</option>)}</select></div> : <div><label>Talla</label><div style={{color:'#999', padding:'8px'}}>N/A</div></div>}
                  <div><label>Color</label><select name="color" value={form.color} onChange={handleFormChange} style={inputStyle}>{colors.map(c=><option key={c.id} value={c.name}>{c.name}</option>)}</select></div>
                  <div><label>Descripción</label><input name="description" value={form.description} onChange={handleFormChange} style={inputStyle}/></div>
               </div>
               <div style={{display:'grid', gridTemplateColumns:'1fr 1fr 2fr', gap:'15px'}}>
                  <div><label>Costo ($)</label><input type="number" step="0.01" name="purchasePrice" value={form.purchasePrice} onChange={handleFormChange} style={inputStyle}/></div>
                  <div><label>Venta ($)</label><input type="number" step="0.01" name="salePrice" value={form.salePrice} onChange={handleFormChange} style={inputStyle}/></div>
                  <div style={{display:'flex', gap:'10px', alignItems:'end'}}>
                    <button style={{flex:1, padding:'10px', background:'#007bff', color:'white', border:'none', cursor:'pointer', borderRadius:'4px'}}>{editingId?'GUARDAR CAMBIOS':'CREAR PRODUCTO'}</button>
                    {editingId && <button type="button" onClick={handleCancelEdit} style={{background:'#6c757d', color:'white', border:'none', padding:'0 15px', cursor:'pointer', borderRadius:'4px'}}>Cancelar</button>}
                  </div>
               </div>
            </form>
           </div>

           <table style={{ width: '100%', borderCollapse: 'collapse', fontSize:'14px' }}>
            <thead style={{background:'#343a40', color:'white'}}><tr><th style={{padding:'12px'}}>Producto</th><th style={{padding:'12px', textAlign:'center'}}>Stock</th><th style={{padding:'12px'}}>Precio USD</th><th style={{padding:'12px', textAlign:'right'}}>Acciones</th></tr></thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id} style={{borderBottom:'1px solid #eee'}}>
                  <td style={{padding:'12px'}}><strong>{p.name}</strong><br/><span style={{color:'#666', fontSize:'12px'}}>{p.category_name} | {p.size} | {p.color}</span></td>
                  <td style={{padding:'12px', textAlign:'center'}}>
                      <span style={{fontWeight:'bold', color:p.stock<5?'red':'black'}}>{p.stock}</span>
                  </td>
                  <td style={{padding:'12px', color:'#28a745', fontWeight:'bold'}}>${p.sale_price_usd}</td>
                  <td style={{padding:'12px', textAlign:'right'}}>
                    <button onClick={() => handleEdit(p)} style={{marginRight:'10px', background:'none', border:'none', cursor:'pointer', fontSize:'16px'}}>✏️</button>
                    <button onClick={() => handleDelete(p.id)} style={{background:'none', border:'none', cursor:'pointer', color:'red', fontSize:'16px'}}>🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
           </table>
        </div>
      )}

      {/* --- VISTA HISTORIAL (BLINDADA) --- */}
      {view === 'history' && <SalesHistoryView />}

      {/* --- CONFIG --- */}
      {view === 'config' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
           
           {/* CATEGORÍAS */}
           <div style={{background:'white', padding:'20px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)'}}>
             <h3 style={{borderBottom:'2px solid #007bff', paddingBottom:'10px', marginTop:0}}>📂 Categorías</h3>
             <form onSubmit={e=>{e.preventDefault(); (window as any).api.createCategory(newCat).then(()=> { loadAllData(); setNewCat({...newCat, name:''}) })}} style={{marginBottom:'15px', background:'#f8f9fa', padding:'10px', borderRadius:'5px'}}>
               <input value={newCat.name} onChange={e=>setNewCat({...newCat,name:e.target.value})} style={inputStyle} placeholder="Nueva Categoría" required/>
               <div style={{margin:'10px 0', display:'flex', alignItems:'center', gap:'10px'}}>
                 <input type="checkbox" checked={newCat.reqSize} onChange={e=>setNewCat({...newCat,reqSize:e.target.checked})}/> <label>Usa Talla?</label>
               </div>
               {newCat.reqSize && (
                 <select value={newCat.sizeType} onChange={e=>setNewCat({...newCat,sizeType:e.target.value})} style={{...inputStyle, marginBottom:'10px'}}>
                   <option value="ropa">Ropa (S, M, L...)</option>
                   <option value="pantalon">Pantalón (30/32...)</option>
                   <option value="capacidad">Capacidad (Litros)</option>
                 </select>
               )}
               <button style={{width:'100%', background:'#007bff', color:'white', border:'none', padding:'8px', borderRadius:'4px', cursor:'pointer'}}>Agregar Categoría</button>
             </form>
             <ul style={{listStyle:'none', padding:0, maxHeight:'300px', overflowY:'auto'}}>
               {categories.map(c=><li key={c.id} style={{display:'flex', justifyContent:'space-between', padding:'8px', borderBottom:'1px solid #eee'}}>
                 <span>{c.name} <small style={{color:'#999'}}>({c.requires_size ? 'Talla' : 'Simple'})</small></span>
                 <button onClick={()=>(window as any).api.deleteCategory(c.id).then(loadAllData)} style={{color:'red', border:'none', background:'none', cursor:'pointer'}}>✖</button>
               </li>)}
             </ul>
           </div>
           
           {/* COLORES */}
           <div style={{background:'white', padding:'20px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)'}}>
             <h3 style={{borderBottom:'2px solid #28a745', paddingBottom:'10px', marginTop:0}}>🎨 Colores</h3>
             <form onSubmit={e=>{e.preventDefault();(window as any).api.createColor(newColor).then(loadAllData);setNewColor('')}} style={{marginBottom:'15px', display:'flex', gap:'5px'}}>
               <input value={newColor} onChange={e=>setNewColor(e.target.value)} style={inputStyle} placeholder="Nuevo Color"/>
               <button style={{background:'#28a745', color:'white', border:'none', padding:'0 15px', borderRadius:'4px', cursor:'pointer'}}>+</button>
             </form>
             <div style={{display:'flex', flexWrap:'wrap', gap:'5px'}}>
               {colors.map(c=>(
                 <span key={c.id} style={{background:'#e9ecef', padding:'5px 10px', borderRadius:'15px', fontSize:'14px', display:'flex', alignItems:'center', gap:'5px'}}>
                   {c.name}
                   <button onClick={()=>(window as any).api.deleteColor(c.id).then(loadAllData)} style={{border:'none', background:'none', color:'#999', cursor:'pointer', fontSize:'10px'}}>✖</button>
                 </span>
               ))}
             </div>
           </div>
        </div>
      )}
    </div>
  )
}

// Historial BLINDADO (Sin errores de pantalla blanca)
function SalesHistoryView() {
  const [history, setHistory] = useState<any[]>([])
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => { 
    (window as any).api.getSalesHistory()
      .then((data: any) => {
        if (Array.isArray(data)) {
          // Sanitizar datos para evitar crashes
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

  if (errorMsg) return <div style={{padding:'20px', color:'red'}}>⚠️ {errorMsg}</div>
  
  const grouped = history.reduce((acc: any, sale: any) => {
    try {
      const m = sale.date.length >= 7 ? sale.date.substring(0, 7) : 'Sin Fecha';
      if (!acc[m]) acc[m] = []
      acc[m].push(sale)
    } catch (e) {}
    return acc
  }, {})

  const sortedMonths = Object.keys(grouped).sort().reverse()

  if (history.length === 0) return <div style={{padding:'40px', textAlign:'center', color:'#999'}}>📭 Historial Vacío</div>

  return (
    <div style={{background:'white', padding:'20px', borderRadius:'8px', boxShadow:'0 1px 3px rgba(0,0,0,0.1)'}}>
      {sortedMonths.map(month => {
        let monthTitle = month;
        try { if(month !== 'Sin Fecha') monthTitle = new Date(`${month}-02`).toLocaleDateString('es-ES', {month:'long', year:'numeric'}).toUpperCase(); } catch(e){}

        return (
          <div key={month} style={{marginBottom:'30px'}}>
             <h3 style={{background:'#343a40', color:'white', padding:'10px', margin:0, borderRadius:'5px 5px 0 0'}}>{monthTitle}</h3>
             <table style={{width:'100%', borderCollapse:'collapse'}}>
               <thead style={{background:'#f1f3f5', fontSize:'14px'}}>
                 <tr>
                   <th style={{padding:'10px', textAlign:'left'}}>Fecha</th>
                   <th style={{padding:'10px', textAlign:'left'}}>Producto</th>
                   <th style={{padding:'10px'}}>Canal</th>
                   <th style={{padding:'10px'}}>Cant.</th>
                   <th style={{padding:'10px', textAlign:'right'}}>Total $</th>
                 </tr>
               </thead>
               <tbody>
                 {grouped[month].map((h:any) => (
                   <tr key={h.id} style={{borderBottom:'1px solid #eee'}}>
                     <td style={{padding:'10px'}}>{h.date}</td>
                     <td style={{padding:'10px'}}>{h.product_name}</td>
                     <td style={{padding:'10px', textAlign:'center'}}>
                        <span style={{background:'#eee', padding:'2px 8px', borderRadius:'10px', fontSize:'12px'}}>
                          {h.channel === 'Otro' ? h.channel_detail : h.channel}
                        </span>
                     </td>
                     <td style={{padding:'10px', textAlign:'center'}}>{h.quantity}</td>
                     <td style={{padding:'10px', textAlign:'right', fontWeight:'bold'}}>${h.total_price.toFixed(2)}</td>
                   </tr>
                 ))}
                 <tr style={{background:'#fff3cd', fontWeight:'bold'}}>
                   <td colSpan={4} style={{padding:'10px', textAlign:'right'}}>TOTAL MES:</td>
                   <td style={{padding:'10px', textAlign:'right'}}>
                      ${grouped[month].reduce((sum:number, s:any)=>sum + s.total_price, 0).toFixed(2)}
                   </td>
                 </tr>
               </tbody>
             </table>
          </div>
        )
      })}
    </div>
  )
}

export default App
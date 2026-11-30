// app.js V30 - ARQUITETURA EFICIENTE - NÃO TEM PRODUTO, NÃO TEM ENDEREÇO AQUI
// Só lê produtos_precos.json e monta a tela

let TABELA = null;
const App = {
  DB: [], MERCADOS: [], CATEGORIAS: [],
  lista: {}, checked: {}, filtroCategoria: null, userLoc: null, distancias: {},
  norm(s){ return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim() },
  calcDist(lat1,lon1,lat2,lon2){ let R=6371; let dLat=(lat2-lat1)*Math.PI/180; let dLon=(lon2-lon1)*Math.PI/180; let a=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)*Math.sin(dLon/2); return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)) },
  async init(){
    // ÚNICO LUGAR QUE LÊ DADOS - TABELA ÚNICA
    const res = await fetch('./produtos_precos.json');
    TABELA = await res.json();
    this.MERCADOS = TABELA.colunas_mercados;
    this.DB = TABELA.linhas_produtos.map(p => ({...p, busca: (p.principal+" "+p.variacao+" "+p.embalagem+" "+p.marca+" "+p.descricao+" "+p.categoria).toLowerCase(), precos: p.precos_por_mercado }));
    // Categorias só nome, sem Cat., sem qtd - como você pediu - pega das linhas
    this.CATEGORIAS = [...new Set(this.DB.map(p=>p.categoria))];
    this.render();
    setTimeout(()=>this.pedirLocalizacao(), 800);
  },
  pedirLocalizacao(){
    const el = document.getElementById('locStatus');
    if(!navigator.geolocation){ el.innerText='Sem GPS - mostrando todos'; return }
    navigator.geolocation.getCurrentPosition(pos=>{
      this.userLoc={lat:pos.coords.latitude, lon:pos.coords.longitude};
      el.innerHTML='✅ Você está em <b>'+pos.coords.latitude.toFixed(4)+', '+pos.coords.longitude.toFixed(4)+'</b> - mercados ordenados por distância';
      this.MERCADOS.forEach(m=>{ this.distancias[m.id]=this.calcDist(this.userLoc.lat,this.userLoc.lon,m.lat,m.lon) });
      let ordenado=[...this.MERCADOS].sort((a,b)=>this.distancias[a.id]-this.distancias[b.id]);
      document.getElementById('locDist').innerText='Mais perto: '+ordenado[0].nome+' '+ordenado[0].bairro+' a '+this.distancias[ordenado[0].id].toFixed(1)+'km';
      this.render();
    },()=>{ el.innerText='Você bloqueou a localização - mostrando todos sem distância.' });
  },
  setCategoria(cat){ this.filtroCategoria=cat; document.getElementById('busca').value=''; this.render(); },
  renderCats(){
    document.getElementById('cats').innerHTML='<button onclick="App.filtroCategoria=null;App.render()" class="catBtn '+(this.filtroCategoria===null?'active':'')+'">Todos</button>'+this.CATEGORIAS.map(c=>`<button onclick="App.setCategoria('${c}')" class="catBtn ${this.filtroCategoria===c?'active':''}">${c}</button>`).join('');
  },
  getMercadosVisiveis(){
    let soPerto=document.getElementById('soPerto')?.checked;
    if(!this.userLoc || !soPerto) return this.MERCADOS;
    return this.MERCADOS.filter(m=>this.distancias[m.id]<=8);
  },
  render(){
    if(!this.DB.length) return;
    this.renderCats();
    let qRaw=document.getElementById('busca').value;
    let termos=this.norm(qRaw).split(/\s+/).filter(t=>t.length>0);
    let mercadosVisiveis=this.getMercadosVisiveis();
    let idsVisiveis=new Set(mercadosVisiveis.map(m=>m.id));
    let filtrados=this.DB.filter(p=>{
      if(this.filtroCategoria && p.categoria!==this.filtroCategoria) return false;
      if(!termos.length) return true;
      let texto=this.norm(p.busca);
      return termos.every(t=>texto.includes(t));
    });
    document.getElementById('refineInfo').innerText=`${filtrados.length} produtos • ${this.filtroCategoria?'Categoria: '+this.filtroCategoria+' • ':''}Busca: "${qRaw}" • ${this.userLoc?'Localização ATIVA':'Localização DESATIVADA'}`;
    document.getElementById('grid').innerHTML=filtrados.map(p=>{
      let precosFiltrados=Object.entries(p.precos).filter(([mid])=>idsVisiveis.has(mid));
      if(!precosFiltrados.length) return '';
      let vals=precosFiltrados.map(([,v])=>v); let menor=Math.min(...vals); let maior=Math.max(...vals);
      let menorMid=precosFiltrados.find(([,v])=>v===menor)[0];
      let menorMerc=this.MERCADOS.find(m=>m.id===menorMid);
      let distTxt=this.userLoc?` • <span class="distBadge">📍 ${this.distancias[menorMid].toFixed(1)}km de você</span>`:'';
      let qtd=this.lista[p.id]||0;
      let marcaTxt=p.marca && p.marca.trim()!==''?p.marca:'Marca Própria';
      let pesoTxt=p.embalagem && p.embalagem.trim()!==''?p.embalagem:'Peso não informado';
      return `<div class="card"><div class="cardImg">${p.emoji}</div><div class="cardBody">
      <h3 style="margin:0;font-size:13px;line-height:1.3">${p.descricao}</h3>
      <div style="margin-top:8px;line-height:1.6"><span class="tag cat">${p.categoria}</span><br><span class="tag marca">🏷️ MARCA: ${marcaTxt}</span><br><span class="tag peso">⚖️ PESO/EMBALAGEM: ${pesoTxt}</span><br><span class="tag">Variação: ${p.variacao}</span></div>
      <div style="font-size:11px;color:#666;margin-top:6px">📍 Menor em: ${menorMerc.nome} - ${menorMerc.bairro}${distTxt}<br>🏪 ${menorMerc.endereco_completo}</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><div style="padding:10px;border-radius:10px;text-align:center;background:#e8f5e9;border:2px solid #0a6b3a"><b>R$ ${menor.toFixed(2)}</b><br><span style="font-size:11px">MENOR</span></div><div style="padding:10px;border-radius:10px;text-align:center;background:#fff3e0;border:2px solid #ff9800"><b>R$ ${maior.toFixed(2)}</b><br><span style="font-size:11px">MAIOR</span></div></div>
      <div style="margin-top:8px;background:#e8f5e9;border-radius:8px;padding:6px;text-align:center;font-size:12px;color:#0a6b3a;font-weight:700">💰 Economiza R$ ${(maior-menor).toFixed(2)}</div>
      <div style="display:flex;gap:6px;margin-top:10px"><button onclick="App.changeQty('${p.id}',-1)" style="width:40px;height:40px;border-radius:10px;border:1px solid #ddd;background:#fff;font-size:20px">−</button><input value="${qtd}" readonly style="flex:1;text-align:center;border:none;background:#f0f0f0;border-radius:10px;font-weight:800"><button onclick="App.changeQty('${p.id}',1)" style="width:40px;height:40px;border-radius:10px;border:none;background:#0a6b3a;color:#fff;font-size:20px">+</button></div><button class="btnAdd" onclick="App.toggle('${p.id}')">${qtd>0?'✓ Na lista':' + Adicionar'}</button></div></div>`
    }).join('')||'<div style="grid-column:1/-1;text-align:center;padding:40px;background:#fff;border-radius:16px">Nada para "'+qRaw+'"</div>';
    this.updateFab();
  },
  changeQty(id,d){ let c=this.lista[id]||0; let n=c+d; if(n<=0) delete this.lista[id]; else this.lista[id]=n; this.render(); if(document.getElementById('sheet').classList.contains('open')) this.verLista(); },
  toggle(id){ if(this.lista[id]) delete this.lista[id]; else this.lista[id]=1; this.render(); },
  updateFab(){ let total=Object.values(this.lista).reduce((a,b)=>a+b,0); document.getElementById('cnt').innerText=total; document.getElementById('fab').style.display=total>0?'block':'none'; },
  calcularNListas(){
    let porMercado={}; let totalN=0; let mercadosVisiveis=this.getMercadosVisiveis();
    Object.entries(this.lista).forEach(([id,qtd])=>{
      let p=this.DB.find(x=>x.id===id);
      let melhorId=null, melhorPreco=Infinity;
      Object.entries(p.precos).forEach(([mid,preco])=>{ if(mercadosVisiveis.find(m=>m.id===mid) && preco<melhorPreco){ melhorPreco=preco; melhorId=mid } });
      if(!melhorId) melhorId=Object.keys(p.precos)[0]; melhorPreco=p.precos[melhorId];
      let merc=this.MERCADOS.find(m=>m.id===melhorId);
      if(!porMercado[merc.id]) porMercado[merc.id]={merc, itens:[], total:0};
      porMercado[merc.id].itens.push({p,qtd,preco:melhorPreco}); porMercado[merc.id].total+=melhorPreco*qtd; totalN+=melhorPreco*qtd;
    });
    let totais=mercadosVisiveis.map(m=>{ let tot=0; Object.entries(this.lista).forEach(([id,qtd])=>{ let p=this.DB.find(x=>x.id===id); tot+=(p.precos[m.id]||0)*qtd }); return {merc:m,total:tot} }).sort((a,b)=>a.total-b.total);
    return {porMercado,totalN, melhorUnico:totais[0]};
  },
  verLista(){
    document.getElementById('sheet').classList.add('open');
    let res=this.calcularNListas();
    document.getElementById('resumoEconomia').innerHTML=`💡 <b>N Listas é mais barato:</b> N Listas R$ ${res.totalN.toFixed(2)} vs Melhor único (${res.melhorUnico?.merc.nome} - ${res.melhorUnico?.merc.bairro}) R$ ${res.melhorUnico?.total.toFixed(2)} • <b>Economiza R$ ${(res.melhorUnico.total-res.totalN).toFixed(2)}</b>`;
    document.getElementById('nListas').innerHTML=Object.values(res.porMercado).sort((a,b)=>{ if(!this.userLoc) return 0; return this.distancias[a.merc.id]-this.distancias[b.merc.id] }).map(g=>`
      <div class="nLista"><h4 style="margin:0 0 4px 0">🏪 ${g.merc.nome} - ${g.merc.bairro} • R$ ${g.total.toFixed(2)} ${this.userLoc?` • 📍 ${this.distancias[g.merc.id].toFixed(1)}km`:''}</h4><div style="font-size:11px;color:#666;margin-bottom:8px">📍 ${g.merc.endereco_completo}</div>
      ${g.itens.map(it=>{ let key=g.merc.id+'|'+it.p.id; let chk=this.checked[key]; return `<div class="checkItem ${chk?'checked':''}" onclick="App.toggleCheck('${g.merc.id}','${it.p.id}')"><div class="checkBox">${chk?'✓':''}</div><div style="flex:1"><b>${it.p.descricao}</b><br><span style="font-size:12px;color:#666">🏷️ ${it.p.marca} • ⚖️ ${it.p.embalagem} • ${it.p.categoria}</span></div><div style="text-align:right"><b>R$ ${(it.preco*it.qtd).toFixed(2)}</b><br><span style="font-size:11px">${it.qtd}x R$ ${it.preco.toFixed(2)}</span></div></div>` }).join('')}</div>`).join('')||'Lista vazia';
  },
  toggleCheck(mercId, prodId){ let key=mercId+'|'+prodId; this.checked[key]=!this.checked[key]; this.verLista(); },
  gerarTextoWhats(){
    let res=this.calcularNListas(); let txt="🛒 LISTAS CURITIBA - ALFA V30 - CLIQUE ECONOMIA 27/11/2026\n\n";
    Object.values(res.porMercado).forEach(g=>{ txt+=`🏪 ${g.merc.nome} - ${g.merc.bairro} - R$ ${g.total.toFixed(2)} ${this.userLoc?`(${this.distancias[g.merc.id].toFixed(1)}km)`:''}\n📍 ${g.merc.endereco_completo}\n`; g.itens.forEach(it=>{ let key=g.merc.id+'|'+it.p.id; let tic=this.checked[key]?'✅':'⬜'; txt+=`${tic} ${it.qtd}x ${it.p.descricao} | MARCA: ${it.p.marca} | PESO: ${it.p.embalagem} - R$ ${it.preco.toFixed(2)}\n` }); txt+=`\n` });
    txt+=`💰 TOTAL N LISTAS: R$ ${res.totalN.toFixed(2)}\nFonte: Prefeitura Curitiba - Clique Economia`;
    return txt;
  },
  enviarWhats(){ window.open('https://wa.me/?text='+encodeURIComponent(this.gerarTextoWhats()),'_blank'); },
  copiar(){ navigator.clipboard.writeText(this.gerarTextoWhats()).then(()=>alert('Copiado!')); },
  limpar(){ this.lista={}; this.checked={}; this.render(); this.verLista(); }
};
App.init();
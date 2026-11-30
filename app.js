let TABELA=null;
const App={DB:[],MERCADOS:[],CATEGORIAS:[],lista:{},checked:{},filtroCategoria:null,userLoc:null,distancias:{},
norm(s){return (s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim()},
calcDist(lat1,lon1,lat2,lon2){let R=6371;let dLat=(lat2-lat1)*Math.PI/180;let dLon=(lon2-lon1)*Math.PI/180;let a=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLon/2)*Math.sin(dLon/2);return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a))},
parseBairro(end){let p=end.split(' - ');return p.length>=3?p[p.length-2].trim():'Curitiba'},
parseDesc(desc){
  let clean=desc.trim().replace(/\s+/g,' ');
  let parts=clean.split('-').map(s=>s.trim()).filter(s=>s!=='');
  let principal_full, marca, embalagem;
  if(parts.length>=3){principal_full=parts[0];marca=parts[1];embalagem=parts[parts.length-1];if(parts.length>3)marca=parts.slice(1,-1).join(' - ');}
  else if(parts.length===2){principal_full=parts[0];embalagem=parts[1];marca='( + ) BARATO';}
  else{principal_full=clean;marca='( + ) BARATO';embalagem='';}
  let w=principal_full.split(' ');
  let principal, variacao;
  if(w.length>=3&&w[1].toUpperCase()==='DE'){principal=w.slice(0,3).join(' ');variacao=w.slice(3).join(' ');}
  else if(w.length>=2){principal=w[0];variacao=w.slice(1).join(' ');}
  else{principal=principal_full;variacao='';}
  marca=marca.replace('( + )','').replace('+','').trim();if(marca===''||marca.toLowerCase()==='barato')marca='( + ) BARATO';
  return {principal:principal.toUpperCase(),variacao:variacao.toUpperCase(),marca:marca.toUpperCase(),embalagem:embalagem.toUpperCase(),descricao:clean.toUpperCase()};
},
emojiFor(principal,categoria){
  let p=principal.toUpperCase();
  if(p.includes('ARROZ'))return '🍚';if(p.includes('FEIJAO')||p.includes('FEIJÃO'))return '🫘';if(p.includes('FUBA'))return '🌽';if(p.includes('FARINHA'))return '🌾';if(p.includes('ACUCAR')||p.includes('AÇUCAR'))return '🍬';if(p.includes('CAFE')||p.includes('CAFÉ'))return '☕';if(p.includes('LEITE'))return '🥛';if(p.includes('CARNE')||p.includes('BACON'))return '🥩';if(p.includes('PAO')||p.includes('PÃO'))return '🍞';if(p.includes('REFRIGERANTE'))return '🥤';
  if(categoria==='Carnes')return '🥩';if(categoria==='Hortifruti')return '🥦';if(categoria==='Padaria')return '🍞';if(categoria==='Bebidas')return '🥤';if(categoria==='Higiene')return '🧴';if(categoria==='Limpeza')return '🧹';if(categoria==='Laticinios')return '🧀';if(categoria==='Congelados')return '🧊';return '🛒';
},
catName(c){return {'0':'Outros','1':'Mercearia','2':'Laticinios','3':'Congelados','4':'Padaria','5':'Carnes','6':'Higiene','7':'Limpeza','8':'Hortifruti','9':'Bebidas'}[c]||'Mercearia'},
async init(){
  // TENTA JSON PRIMEIRO, SE NÃO TIVER CAI PRO CSV
  try{
    let rj=await fetch('./produtos_precos.json');
    if(rj.ok){let j=await rj.json();if(j.total_produtos>100){this.usarJSON(j);return;}}
  }catch(e){}
  // LÊ CSV DIRETO - V30 TABELA UNICA NA MEMORIA
  let res=await fetch('./dados.csv');
  let txt=await res.text();
  // remove BOM e quebra
  let linhas=txt.split(/\r?\n/);
  let header=linhas[0].split(';');
  let mercadosMap={};
  let prodMap={};
  let coords={'Pilarzinho':[-25.3855,-49.2850],'Novo Mundo':[-25.48,-49.295],'Bigorrilho':[-25.4245,-49.305],'Alto Boqueirão':[-25.52,-49.25],'Sítio Cercado':[-25.55,-49.26],'Cidade Industrial':[-25.48,-49.33],'Capão da Imbuia':[-25.43,-49.21],'Bairro Alto':[-25.39,-49.22],'Tarumã':[-25.43,-49.20],'Jardim das Américas':[-25.45,-49.23],'Curitiba':[-25.4284,-49.2733]};
  for(let i=1;i<linhas.length;i++){
    if(!linhas[i].trim())continue;
    let c=linhas[i].split(';');
    if(c.length<8)continue;
    let id_empresa=(c[1]||'').trim();let rede=(c[2]||'').trim();let endereco=(c[3]||'').trim();let catCod=(c[4]||'').trim();let id_prod=(c[5]||'').trim();let descricao=(c[6]||'').trim();let preco=parseFloat((c[7]||'0').replace(',','.'))||0;
    if(!descricao||preco<=0)continue;
    let midBase=rede.toLowerCase().replace(/ /g,'_').replace(/ã/g,'a').replace(/é/g,'e').replace(/ç/g,'c');
    let mid=id_empresa?midBase+'_'+id_empresa:midBase+'_'+endereco.length+'_'+i%100;
    if(!mercadosMap[mid]){
      let bairro=this.parseBairro(endereco);
      let cc=coords[bairro]||coords['Curitiba'];
      let off=(mid.length%10)*0.002;
      mercadosMap[mid]={id:mid,nome:rede,endereco_completo:endereco,bairro:bairro,lat:cc[0]+off,lon:cc[1]+off*0.5};
    }
    let key=descricao.toUpperCase().replace(/\s+/g,' ').trim();
    if(!prodMap[key]){
      let pd=this.parseDesc(descricao);
      let categoria=this.catName(catCod);
      prodMap[key]={id:id_prod,principal:pd.principal,variacao:pd.variacao,embalagem:pd.embalagem,marca:pd.marca,descricao:pd.descricao,categoria:categoria,emoji:this.emojiFor(pd.principal,categoria),precos:{},busca:(pd.principal+' '+pd.variacao+' '+pd.embalagem+' '+pd.marca+' '+pd.descricao+' '+categoria).toLowerCase()};
    }
    prodMap[key].precos[mid]=preco;
  }
  this.MERCADOS=Object.values(mercadosMap).sort((a,b)=>a.nome.localeCompare(b.nome));
  this.DB=Object.values(prodMap);
  this.CATEGORIAS=[...new Set(this.DB.map(p=>p.categoria))];
  this.render();
  setTimeout(()=>this.pedirLocalizacao(),800);
},
usarJSON(j){this.MERCADOS=j.colunas_mercados;this.DB=j.linhas_produtos.map(p=>({...p,busca:(p.principal+" "+p.variacao+" "+p.embalagem+" "+p.marca+" "+p.descricao+" "+p.categoria).toLowerCase(),precos:p.precos_por_mercado}));this.CATEGORIAS=[...new Set(this.DB.map(p=>p.categoria))];this.render();setTimeout(()=>this.pedirLocalizacao(),800);},
pedirLocalizacao(){const el=document.getElementById('locStatus');if(!navigator.geolocation){el.innerText='Sem GPS - mostrando todos';return}navigator.geolocation.getCurrentPosition(pos=>{this.userLoc={lat:pos.coords.latitude,lon:pos.coords.longitude};el.innerHTML='✅ Você está em <b>'+pos.coords.latitude.toFixed(4)+', '+pos.coords.longitude.toFixed(4)+'</b>';this.MERCADOS.forEach(m=>{this.distancias[m.id]=this.calcDist(this.userLoc.lat,this.userLoc.lon,m.lat,m.lon)});let ordenado=[...this.MERCADOS].sort((a,b)=>this.distancias[a.id]-this.distancias[b.id]);document.getElementById('locDist').innerText='Mais perto: '+ordenado[0].nome+' '+ordenado[0].bairro+' a '+this.distancias[ordenado[0].id].toFixed(1)+'km';this.render()},()=>{el.innerText='Você bloqueou a localização - mostrando todos'})},
setCategoria(cat){this.filtroCategoria=cat;document.getElementById('busca').value='';this.render()},
renderCats(){document.getElementById('cats').innerHTML='<button onclick="App.filtroCategoria=null;App.render()" class="catBtn '+(this.filtroCategoria===null?'active':'')+'">Todos</button>'+this.CATEGORIAS.map(c=>`<button onclick="App.setCategoria('${c}')" class="catBtn ${this.filtroCategoria===c?'active':''}">${c}</button>`).join('')},
getMercadosVisiveis(){let soPerto=document.getElementById('soPerto')?.checked;if(!this.userLoc||!soPerto) return this.MERCADOS;return this.MERCADOS.filter(m=>this.distancias[m.id]<=8)},
render(){if(!this.DB.length) return;this.renderCats();let qRaw=document.getElementById('busca').value;let termos=this.norm(qRaw).split(/\s+/).filter(t=>t.length>0);let mercadosVisiveis=this.getMercadosVisiveis();let idsVisiveis=new Set(mercadosVisiveis.map(m=>m.id));let filtrados=this.DB.filter(p=>{if(this.filtroCategoria&&p.categoria!==this.filtroCategoria) return false;if(!termos.length) return true;let texto=this.norm(p.busca);return termos.every(t=>texto.includes(t))});document.getElementById('refineInfo').innerText=`${filtrados.length} produtos de ${this.DB.length} • ${this.MERCADOS.length} mercados • ${this.filtroCategoria?'Categoria: '+this.filtroCategoria+' • ':''}Busca: "${qRaw}"`;document.getElementById('grid').innerHTML=filtrados.map(p=>{let precosFiltrados=Object.entries(p.precos).filter(([mid])=>idsVisiveis.has(mid));if(!precosFiltrados.length) return '';let vals=precosFiltrados.map(([,v])=>v);let menor=Math.min(...vals);let maior=Math.max(...vals);let menorMid=precosFiltrados.find(([,v])=>v===menor)[0];let menorMerc=this.MERCADOS.find(m=>m.id===menorMid);let distTxt=this.userLoc?` • <span class="distBadge">📍 ${this.distancias[menorMid].toFixed(1)}km</span>`:'';let qtd=this.lista[p.id+'_'+p.descricao]||0;let uid=p.id+'_'+p.descricao;return `<div class="card"><div class="cardImg">${p.emoji}</div><div class="cardBody"><h3 style="margin:0;font-size:13px">${p.descricao}</h3><div style="margin-top:8px"><span class="tag cat">${p.categoria}</span><br><span class="tag marca">🏷️ MARCA: ${p.marca}</span><br><span class="tag peso">⚖️ PESO: ${p.embalagem}</span></div><div style="font-size:11px;color:#666;margin-top:6px">📍 Menor em: ${menorMerc.nome} - ${menorMerc.bairro}${distTxt}<br>🏪 ${menorMerc.endereco_completo}</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px"><div style="padding:10px;border-radius:10px;text-align:center;background:#e8f5e9;border:2px solid #0a6b3a"><b>R$ ${menor.toFixed(2)}</b><br><span style="font-size:11px">MENOR</span></div><div style="padding:10px;border-radius:10px;text-align:center;background:#fff3e0;border:2px solid #ff9800"><b>R$ ${maior.toFixed(2)}</b><br><span style="font-size:11px">MAIOR</span></div></div><div style="display:flex;gap:6px;margin-top:10px"><button onclick="App.changeQty('${uid}',-1)" style="width:40px;height:40px;border-radius:10px;border:1px solid #ddd;background:#fff;font-size:20px">−</button><input value="${qtd}" readonly style="flex:1;text-align:center;border:none;background:#f0f0f0;border-radius:10px;font-weight:800"><button onclick="App.changeQty('${uid}',1)" style="width:40px;height:40px;border-radius:10px;border:none;background:#0a6b3a;color:#fff;font-size:20px">+</button></div><button class="btnAdd" onclick="App.toggle('${uid}')">${qtd>0?'✓ Na lista':' + Adicionar'}</button></div></div>`}).join('')||'<div style="grid-column:1/-1;text-align:center;padding:40px;background:#fff;border-radius:16px">Nada para "'+qRaw+'"</div>';this.updateFab()},
changeQty(uid,d){let c=this.lista[uid]||0;let n=c+d;if(n<=0) delete this.lista[uid];else this.lista[uid]=n;this.render();if(document.getElementById('sheet').classList.contains('open')) this.verLista()},
toggle(uid){if(this.lista[uid]) delete this.lista[uid];else this.lista[uid]=1;this.render()},
updateFab(){let total=Object.values(this.lista).reduce((a,b)=>a+b,0);document.getElementById('cnt').innerText=total;document.getElementById('fab').style.display=total>0?'block':'none'},
calcularNListas(){let porMercado={};let totalN=0;let mercadosVisiveis=this.getMercadosVisiveis();Object.entries(this.lista).forEach(([uid,qtd])=>{let p=this.DB.find(x=>(x.id+'_'+x.descricao)===uid);if(!p)return;let melhorId=null,melhorPreco=Infinity;Object.entries(p.precos).forEach(([mid,preco])=>{if(mercadosVisiveis.find(m=>m.id===mid)&&preco<melhorPreco){melhorPreco=preco;melhorId=mid}});if(!melhorId) melhorId=Object.keys(p.precos)[0];melhorPreco=p.precos[melhorId];let merc=this.MERCADOS.find(m=>m.id===melhorId);if(!porMercado[merc.id]) porMercado[merc.id]={merc,itens:[],total:0};porMercado[merc.id].itens.push({p,qtd,preco:melhorPreco});porMercado[merc.id].total+=melhorPreco*qtd;totalN+=melhorPreco*qtd});let totais=mercadosVisiveis.map(m=>{let tot=0;Object.entries(this.lista).forEach(([uid,qtd])=>{let p=this.DB.find(x=>(x.id+'_'+x.descricao)===uid);if(p)tot+=(p.precos[m.id]||0)*qtd});return {merc:m,total:tot}}).sort((a,b)=>a.total-b.total);return {porMercado,totalN,melhorUnico:totais[0]}},
verLista(){document.getElementById('sheet').classList.add('open');let res=this.calcularNListas();document.getElementById('resumoEconomia').innerHTML=`💡 <b>N Listas:</b> R$ ${res.totalN.toFixed(2)} vs Melhor único (${res.melhorUnico?.merc.nome}) R$ ${res.melhorUnico?.total.toFixed(2)} • Economiza R$ ${(res.melhorUnico.total-res.totalN).toFixed(2)}`;document.getElementById('nListas').innerHTML=Object.values(res.porMercado).sort((a,b)=>{if(!this.userLoc) return 0;return this.distancias[a.merc.id]-this.distancias[b.merc.id]}).map(g=>`<div class="nLista"><h4>🏪 ${g.merc.nome} - ${g.merc.bairro} • R$ ${g.total.toFixed(2)} ${this.userLoc?` • 📍 ${this.distancias[g.merc.id].toFixed(1)}km`:''}</h4><div style="font-size:11px;color:#666">📍 ${g.merc.endereco_completo}</div>${g.itens.map(it=>{let key=g.merc.id+'|'+it.p.id+it.p.descricao;let chk=this.checked[key];return `<div class="checkItem ${chk?'checked':''}" onclick="App.toggleCheck('${g.merc.id}','${it.p.id+it.p.descricao}')"><div class="checkBox">${chk?'✓':''}</div><div style="flex:1"><b>${it.p.descricao}</b><br><span style="font-size:12px;color:#666">🏷️ ${it.p.marca} • ⚖️ ${it.p.embalagem}</span></div><div style="text-align:right"><b>R$ ${(it.preco*it.qtd).toFixed(2)}</b></div></div>`}).join('')}</div>`).join('')||'Lista vazia'},
toggleCheck(mercId,uid){let key=mercId+'|'+uid;this.checked[key]=!this.checked[key];this.verLista()},
gerarTextoWhats(){let res=this.calcularNListas();let txt="🛒 LISTAS CURITIBA - ALFA V30 - CSV DIRETO\n\n";Object.values(res.porMercado).forEach(g=>{txt+=`🏪 ${g.merc.nome} - ${g.merc.bairro} - R$ ${g.total.toFixed(2)}\n📍 ${g.merc.endereco_completo}\n`;g.itens.forEach(it=>{let key=g.merc.id+'|'+it.p.id+it.p.descricao;let tic=this.checked[key]?'✅':'⬜';txt+=`${tic} ${it.qtd}x ${it.p.descricao} | ${it.p.marca} | ${it.p.embalagem} - R$ ${it.preco.toFixed(2)}\n`});txt+=`\n`});txt+=`💰 TOTAL N LISTAS: R$ ${res.totalN.toFixed(2)}\n`;return txt},
enviarWhats(){window.open('https://wa.me/?text='+encodeURIComponent(this.gerarTextoWhats()),'_blank')},
copiar(){navigator.clipboard.writeText(this.gerarTextoWhats()).then(()=>alert('Copiado!'))},
limpar(){this.lista={};this.checked={};this.render();this.verLista()}
};
App.init();

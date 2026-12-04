(function(){
"use strict";
window.addEventListener("error",function(e){var b=document.getElementById("board");if(b&&!b.dataset.err){b.dataset.err="1";b.innerHTML='<div style="color:#ff8a9a;font:12px monospace;padding:14px;white-space:pre-wrap">Error al cargar:\n'+(e.message||"")+'</div>';}});
const COLOR={morena:"#a6192e",pan:"#1c3f94",pri:"#1e8f5f",mc:"#ff6b00",pvem:"#6fb92c",ind:"#8a8f98",pt:"#e8262e",somos:"#e4007c",paz:"#6f2c91",other:"#5b6b78"};
const DET_COL={morena:"#e0425a",pan:"#4b7dff",pri:"#2fb27d",mc:"#ff7a1a",pvem:"#8fd14f",pt:"#ff5a5f",somos:"#ff4fa8",paz:"#9b5bc0",ind:"#9aa4ae"};
const AB={morena:"MORENA",pan:"PAN",pri:"PRI",mc:"MC",pvem:"PVEM",pt:"PT",somos:"SOMOS",paz:"PAZ",ind:"IND"};
const LABELS={morena:"Morena",pan:"PAN",pri:"PRI",mc:"Mov. Ciudadano",pvem:"PVEM",pt:"PT",somos:"Somos",paz:"PAZ",ind:"Independiente"};
const MET={aprobacion:"Aprobación",escala:"Escala 0–100",satisfaccion:"Satisfacción"};
const esc=t=>String(t==null?"":t).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const $=s=>document.querySelector(s);
const fmt=v=>(Math.round(v*10)/10).toFixed(1);
const D=window.DATA; if(!D){$("#board").textContent="Sin datos: correr scripts/build.js";return;}
const M=D.municipios;
const CASAS_RANK=Object.keys(D.rank);
let view="preferencia",casa=CASAS_RANK[0];

$("#corte").textContent="Corte: "+(M.some(m=>m.pref&&m.pref.cerrado)||M.some(m=>m.apr&&m.apr.cerrado)?"noviembre 2026 · mes cerrado (aún sin encuestas de "+D.mes_actual_txt+")":"mes en curso");
$("#eyebrow").textContent="Proceso electoral 2026–2027 · Actualizado "+D.generado.split("-").reverse().join("/");

function swatch(lider,segundo,empate,trend,ab){
  const a=COLOR[lider]||COLOR.other;
  const bg=empate&&segundo?`linear-gradient(to bottom right,${a} 0,${a} 64.6%,${COLOR[segundo]} 64.6%)`:a;
  return `<span class="sw${trend?" trend":""}" style="background:${bg}">${esc(ab)}</span>`;
}
function legend(){
  $("#legend").innerHTML = view==="preferencia"
   ? ["morena","pan","pri","mc"].map(p=>`<span><i class="dot" style="background:${COLOR[p]}"></i>${LABELS[p]}</span>`).join("")
     + `<span><i class="dot" style="background:linear-gradient(to bottom right,#9aa7b4 0,#9aa7b4 64.6%,#e0a72e 64.6%)"></i>Esquina: 2.º lugar a menos de 2 pts</span>`
     + `<span><i class="dot" style="background:#9aa7b4;opacity:.55;outline:1px dashed #fff"></i>Tono claro: solo tendencia por partido</span>`
     + `<span><i class="dot" style="background:#1b232b;outline:1px dashed #93a1ad"></i>Sin encuestas</span>`
   : `<span><i class="dot" style="background:var(--blue)"></i>Con aprobación en el mes (sin color de partido)</span><span><i class="dot" style="background:#1b232b;outline:1px dashed #93a1ad"></i>Sin datos</span>`;
}
function board(){
  const pref=view==="preferencia";
  const act=M.filter(m=>pref?m.pref:m.apr);
  if(pref) act.sort((a,b)=>(a.pref.relleno==="careo"?0:1)-(b.pref.relleno==="careo"?0:1)||b.pref.valor-a.pref.valor);
  else act.sort((a,b)=>(b.apr.filas.length-a.apr.filas.length)||a.nombre.localeCompare(b.nombre));
  const off=pref?D.sin_pref:D.sin_apr;
  const rows=act.map(m=>{
    if(pref){const p=m.pref,trend=p.relleno==="tendencia";
      const sub=trend?"Solo tendencia por partido · "+p.tendencia.meses[p.tendencia.meses.length-1].n_enc+" enc.":"Careo · "+p.careo.k+" encuestas · "+esc(p.careo.cands[0].nm);
      const v=(trend?AB[p.lider]+" ":"")+fmt(p.valor)+"%";
      return `<button class="row" type="button" data-id="${m.id}">${swatch(p.lider,p.segundo,p.empate,trend,m.ab)}<span><b>${esc(m.nombre)}${p.empate?' <span class="tag t-emp">Empate</span>':""}</b><small>${sub}${p.cerrado?" · "+p.mesTxt:""}</small></span><span class="v" style="color:${DET_COL[p.lider]}">${v}</span></button>`;}
    const a=m.apr,r=a.rango;
    return `<button class="row" type="button" data-id="${m.id}"><span class="sw" style="background:var(--blue)">${esc(m.ab)}</span><span><b>${esc(m.nombre)}</b><small>${a.filas.length} ${a.filas.length===1?"casa":"casas"} · ${esc(m.alcalde||"")}</small></span><span class="v">${r?(r.k>1?r.minTxt+"–"+r.maxTxt:r.minTxt)+"%":"—"}</span></button>`;
  }).join("");
  $("#board").innerHTML=`<div class="box"><div class="box-t">${pref?"Con encuestas de preferencia":"Con aprobación medida"}<small>${act.length} de ${D.total}</small></div>${rows}</div>`
   + `<div class="box gray"><div class="box-t" style="color:var(--ink-dim)">Sin encuestas en el corte<small>${off.length} de ${D.total}</small></div><p class="names">${off.map(esc).join(" · ")}</p></div>`;
  $("#boardNote").textContent = pref
    ? "El color es el del puntero del careo vigente; sin careo, el de la tendencia por partido en tono claro. No se infiere nada de municipios vecinos."
    : "La aprobación no se promedia entre casas ni define un ganador. La cifra es el rango entre casas que miden aprobación directa. Toca un municipio para ver cada casa.";
  $("#rank").hidden = view!=="aprobacion";
  if(view==="aprobacion") rank();
}
function rank(){
  if(!CASAS_RANK.length){$("#rank").innerHTML="";return;}
  const list=D.rank[casa];
  $("#rank").innerHTML=`<p class="rank-t">Ranking de una sola casa · ${esc(D.mes_rank_txt)}</p><div class="chips">${CASAS_RANK.map(c=>`<button class="chip" type="button" data-casa="${esc(c)}" aria-pressed="${c===casa}">${esc(c)}</button>`).join("")}</div>`
   + list.map((r,i)=>{const m=M.find(x=>x.cve===r.cve);return `<div class="rrow" data-id="${m.id}"><span class="num" style="color:var(--ink-dim)">${i+1}</span><span>${esc(m.nombre)}<small>${esc(r.alcalde)}</small></span><span class="v">${esc(r.txt)}%</span></div>`;}).join("")
   + `<p class="careo-source">Orden y cifras de ${esc(casa)} en su propia medición. Nunca se mezclan casas en un mismo ranking.</p>`;
}
function careoHtml(m){
  const p=m.pref,c=p.careo;
  if(!c) return `<div class="careo-title">Careo vigente por candidato</div><div class="careo-empty">Sin careo por candidato en ${esc(p.mesTxt)}. El municipio se pinta con la tendencia por partido.</div>`;
  const mx=Math.max(...c.cands.map(x=>x.v));
  return `<div class="careo-title">Careo vigente por candidato · ${esc(p.mesTxt)}${p.cerrado?" (mes cerrado)":""}</div><div class="careo-scenario">`
   + c.cands.map(x=>`<div class="careo-item"><div class="careo-row"><span class="careo-name" style="color:${DET_COL[x.p]}">(${AB[x.p]}) ${esc(x.nm)}</span><span class="careo-pct num">${fmt(x.v)}%</span></div><div class="careo-bar"><div class="careo-bar-fill" style="background:${COLOR[x.p]};opacity:.9;width:${(x.v/mx*100).toFixed(1)}%"></div></div></div>`).join("")
   + `<div class="careo-source">${esc(c.nota)}${c.precaucion?"<br>"+esc(c.precaucion):""}${c.empate?"<br>Empate: menos de 2 puntos entre los dos primeros.":""}</div></div>`;
}
function trendSvg(t){
  const ms=t.meses, parties=[...new Set(ms.flatMap(x=>x.mostrar))];
  const W=300,H=130,pl=8,pr=8,pt=14,pb=22, vals=ms.flatMap(x=>x.partidos.filter(q=>parties.includes(q.p)).map(q=>q.v));
  const hi=Math.min(100,Math.ceil((Math.max(...vals)+8)/10)*10), lo=0;
  const X=i=>ms.length===1?W/2:pl+i*(W-pl-pr)/(ms.length-1), Y=v=>pt+(hi-v)/(hi-lo)*(H-pt-pb);
  const idx=k=>{const [y,mm]=k.split("-").map(Number);return y*12+mm;};
  let g="";
  for(const p of parties){
    const pts=ms.map((x,i)=>{const q=x.partidos.find(z=>z.p===p);return q?{i,v:q.v,m:x.mes}:null;});
    for(let i=1;i<pts.length;i++) if(pts[i]&&pts[i-1]&&idx(pts[i].m)-idx(pts[i-1].m)===1) g+=`<line x1="${X(i-1)}" y1="${Y(pts[i-1].v)}" x2="${X(i)}" y2="${Y(pts[i].v)}" stroke="${DET_COL[p]}" stroke-width="2"/>`;
    pts.forEach(q=>{if(q)g+=`<circle cx="${X(q.i)}" cy="${Y(q.v)}" r="4" fill="${DET_COL[p]}"/><text x="${X(q.i)+8}" y="${Y(q.v)+4}" font-size="11" font-weight="700" fill="${DET_COL[p]}">${AB[p]} ${fmt(q.v)}</text>`;});
  }
  ms.forEach((x,i)=>g+=`<text x="${X(i)}" y="${H-6}" font-size="10.5" fill="#93a1ad" text-anchor="middle">${x.lab}</text>`);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Tendencia mensual por partido">${g}</svg>`;
}
function trendHtml(m){
  const p=m.pref,t=p.tendencia,last=t.meses[t.meses.length-1];
  const enc=last.enc.map(e=>`${esc(e.h)} (${esc(e.tipo)}${e.lim?", peso "+e.peso:""})${e.w?" ⚠":""}`).join("; ");
  const otros=last.partidos.filter(q=>!last.mostrar.includes(q.p)).map(q=>AB[q.p]+" "+fmt(q.v)).join(" · ");
  const mu=p.muestra;
  return `<div class="tl-wrap"><div class="tl-title">Tendencia mensual por partido</div><div class="careo-source" style="margin:0 0 8px">${esc(t.nota)}${t.precaucion?"<br>"+esc(t.precaucion):""}</div>`
   + trendSvg(t)
   + (otros?`<div class="careo-source">Resto en ${esc(last.lab)}: ${otros}.</div>`:"")
   + `<div class="careo-source">Entran en ${esc(last.lab)}: ${enc}.${t.meses.length<2?" Con un solo mes se muestran puntos; la línea empieza con dos meses seguidos.":""}</div>`
   + (mu?`<div class="tl-sample">${mu.n?"n = "+mu.n.toLocaleString("es-MX")+" entrevistas de "+mu.k+(mu.k===1?" encuesta":" encuestas")+" del careo de "+esc(p.mesTxt)+".":"Solo encuestas digitales en el careo de "+esc(p.mesTxt)+"."}</div>${mu.dig?`<div class="tl-sample-note">Incluye ${mu.dig} ${mu.dig===1?"encuesta":"encuestas"} con peso limitado (digitales o de n no verificado); su muestra declarada no se suma.</div>`:""}`:"")
   + `</div>`;
}
function detalleHtml(m){
  const p=m.pref,c=p.careo; if(!c) return "";
  const cols=c.cands.slice(0,3);
  const th=cols.map(x=>`<th class="c"><span style="color:${DET_COL[x.p]}">${esc(x.nm.split(" ").slice(-1)[0])}</span><small>${AB[x.p]}</small></th>`).join("");
  const avg=`<tr class="avg"><th class="h">Promedio ponderado</th>${cols.map(x=>`<th class="v" style="color:${DET_COL[x.p]}">${fmt(x.v)}</th>`).join("")}</tr>`;
  const body=c.rows.map(r=>{const vs=cols.map(x=>r.vals[x.nm+"|"+x.p]),mx=Math.max(...vs.filter(v=>v!=null));
    return `<tr><td class="h">${esc(r.h)}${r.w?' <span class="w">⚠</span>':""}${r.lim?'<span class="tag t-lim">peso limitado</span>':""}${r.aud?'<span class="tag t-aud">en auditoría</span>':""}<small>${esc(r.f)} · n ${r.n.toLocaleString("es-MX")}${r.lim?" · peso "+r.peso:""}</small></td>${cols.map((x,i)=>`<td class="v" style="color:${DET_COL[x.p]}">${vs[i]==null?"—":(vs[i]===mx?"<u>"+fmt(vs[i])+"</u>":fmt(vs[i]))}</td>`).join("")}</tr>`;}).join("");
  const docs=c.rows.filter(r=>r.doc.length).map(r=>`${esc(r.h)}: ${r.doc.map(esc).join("; ")}`).join("<br>");
  return `<div class="det-wrap"><div class="det-title">Detalle de las encuestas · ${esc(p.mesTxt)}</div><div class="det-sub">${c.rows.length} encuestas del mes, de la más reciente a la más antigua.</div>`
   + `<table class="dt"><colgroup><col style="width:34%">${cols.map(()=>'<col style="width:22%">').join("")}</colgroup><thead><tr><th>Encuesta</th>${th}</tr>${avg}</thead><tbody>${body}</tbody></table>`
   + `<p class="det-fn"><b>Criterio:</b> mes de fin de levantamiento. De cada casa entra el careo del nombre principal de cada partido (más casas y luego mayor promedio). El valor subrayado es el más alto de cada encuesta.</p>`
   + (docs?`<p class="det-fn dim"><b>Escenarios documentados (no entran al careo):</b><br>${docs}</p>`:"")
   + `<p class="det-fn dim">⚠ Casa con advertencia (sin trayectoria verificable, conflicto de interés, sanción, mal historial electoral, levantamiento digital o en redes sociales, o datos incompletos). Preferencia bruta, con indecisos.</p></div>`;
}
function extraHtml(m){
  const p=m.pref; let h="";
  if(p.documentado.length) h+=`<details class="doc"><summary>Preguntas documentadas (internas y reelección; no entran)</summary>${p.documentado.map(d=>`<p><b>${esc(d.h)}</b> · ${esc(d.l)}: ${d.k.map(([n,v])=>esc(n)+" "+fmt(v)).join(", ")}</p>`).join("")}</details>`;
  if(p.excluidas.length) h+=`<p class="det-fn dim"><b>Fuera de la ventana:</b> ${p.excluidas.map(e=>esc(e.h)+" ("+esc(e.f)+")").join("; ")}. La serie arranca en noviembre de 2026.</p>`;
  return h;
}
function aprHtml(m){
  const a=m.apr,r=a.rango;
  const tag=f=>(f.sin_ficha?'<span class="tag t-pend">sin ficha</span>':"")+(f.digital?'<span class="tag t-lim">digital</span>':"")+(f.aud?'<span class="tag t-aud">en auditoría</span>':"");
  return `<div class="careo-title">Aprobación del alcalde · ${esc(a.mesTxt)}${a.cerrado?" (mes cerrado)":""}</div><div class="careo-source" style="margin:0 0 6px">${r?`Rango entre ${r.k} ${r.k===1?"casa":"casas"} de aprobación directa: <b>${r.k>1?esc(r.minTxt)+"–"+esc(r.maxTxt):esc(r.minTxt)}%</b>. Sin promedio entre casas.`:"Sin aprobación directa este mes."}</div>`
   + `<table class="dt apr"><colgroup><col style="width:56%"><col style="width:22%"><col style="width:22%"></colgroup><thead><tr><th>Casa</th><th>Métrica</th><th style="text-align:right">${esc(a.mesTxt.slice(0,3))}</th></tr></thead><tbody>`
   + a.filas.map(f=>`<tr><td class="h">${esc(f.casa)}${f.w?' <span class="w">⚠</span>':""}${tag(f)}<small>${esc(f.f)} · ${esc(f.n)} · ${esc(f.metodo)}${f.posicion?" · "+esc(f.posicion):""}</small></td><td class="h" style="font-weight:500">${MET[f.metrica]}</td><td class="v">${esc(f.txt)}${f.metrica==="escala"?"":"%"}</td></tr>`).join("")
   + `</tbody></table><p class="det-fn dim">Cada casa usa su propia pregunta, muestra y método; las cifras no se promedian. La escala 0–100 (MetaMetrics) y la satisfacción con servicios (CE Research) se muestran con su nombre y quedan fuera del rango. Orden: fecha de levantamiento, de la más reciente a la más antigua. La posición es la que cada casa publica en su propio ranking.</p>`;
}
function openSheet(id){
  const m=M.find(x=>x.id===id);if(!m)return;
  $("#sName").textContent=m.nombre;
  $("#sMeta").textContent="Alcalde: "+(m.alcalde||"por verificar")+" · Elección 6 de junio de 2027";
  const pref=view==="preferencia"&&m.pref;
  $("#sUpd").textContent="📅 Datos de "+(pref?m.pref.mesTxt:(m.apr?m.apr.mesTxt:"—"))+" 2026 · actualizado "+D.generado.split("-").reverse().join("/");
  $("#sMain").innerHTML = view==="preferencia" ? (m.pref?careoHtml(m)+trendHtml(m)+detalleHtml(m)+extraHtml(m):'<div class="careo-empty">Sin encuestas de preferencia en el corte.</div>') : (m.apr?aprHtml(m):'<div class="careo-empty">Sin aprobación medida en el corte.</div>');
  const cf=pref?m.pref.conflict:[];
  $("#sNotes").innerHTML = cf.length ? `<button class="conflict-btn" type="button" id="cbtn">⚠️ Notas de conflicto de interés y advertencias (${cf.length})</button><div class="conflict-panel" id="cpan">${cf.map(([s,t])=>`<div class="conflict-item"><b>${esc(s)}</b><br>${esc(t)}</div>`).join("")}</div>` : "";
  const cb=$("#cbtn");if(cb)cb.onclick=()=>$("#cpan").classList.toggle("show");
  $("#overlay").classList.add("show");$("#closeBtn").focus();
}
const close=()=>$("#overlay").classList.remove("show");
$("#closeBtn").addEventListener("click",close);
$("#overlay").addEventListener("click",e=>{if(e.target.id==="overlay")close();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")close();});
document.addEventListener("click",e=>{
  const v=e.target.closest(".views .chip");if(v){view=v.dataset.v;document.querySelectorAll(".views .chip").forEach(b=>b.setAttribute("aria-pressed",b===v));try{history.replaceState(null,"","#"+view)}catch(_){}render();return;}
  const c=e.target.closest("[data-casa]");if(c){casa=c.dataset.casa;rank();return;}
  const t=e.target.closest("[data-id]");if(t)openSheet(t.dataset.id);
});
function render(){legend();board();}
const h0=(location.hash||"").slice(1);if(h0==="aprobacion"){view=h0;document.querySelectorAll(".views .chip").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===view));}
render();
})();

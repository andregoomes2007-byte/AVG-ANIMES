/* ANIMES Z - painel do administrador.
   Carrega DEPOIS do dados.js e ANTES do script.js.
   - Qualquer visitante: aplica as mudanças guardadas (animes ocultos, textos editados, avisos).
   - Só o administrador (conta na tabela "admins" do Supabase) pode mexer, e mesmo ele só vê o botão "Admin" depois de DIGITAR A PALAVRA SECRETA
     (em qualquer lugar da página, ou na caixa de busca). A palavra fica guardada na tabela "admins" e ninguém mais consegue ler.
   A segurança de verdade está no Supabase (regras RLS do supabase-admin.sql): o botão só facilita, quem não é administrador não consegue gravar. */
(function(){
"use strict";
var KEY="avg_cfg";
var GEN=["Ação","Aventura","Comédia","Drama","Fantasia","Romance","Sci-Fi","Suspense","Terror","Esporte","Slice of Life","Mecha","Sobrenatural"];
function vazio(){return{v:1,hidden:[],edits:{},nofeat:[],featOn:[],notice:"",footer:""}}
function ints(l){var o=[];(Array.isArray(l)?l:[]).forEach(function(x){x=+x;if(isFinite(x)&&x>=0&&x%1===0&&o.indexOf(x)<0)o.push(x)});return o.sort(function(a,b){return a-b})}
function norm(c){
  c=c&&typeof c==="object"?c:{};var o=vazio();
  o.hidden=ints(c.hidden);o.nofeat=ints(c.nofeat);o.featOn=ints(c.featOn);
  o.notice=typeof c.notice==="string"?c.notice.slice(0,300):"";o.footer=typeof c.footer==="string"?c.footer.slice(0,300):"";
  var e=c.edits&&typeof c.edits==="object"?c.edits:{};
  Object.keys(e).forEach(function(k){
    if(!/^\d+$/.test(k)||!e[k]||typeof e[k]!=="object")return;var s=e[k],r={};
    if(typeof s.syn==="string"&&s.syn.trim())r.syn=s.syn.trim().slice(0,2000);
    if(Array.isArray(s.g)){var g=s.g.filter(function(x,i,a){return GEN.indexOf(x)>-1&&a.indexOf(x)===i}).slice(0,5);if(g.length)r.g=g}
    if(typeof s.s==="string"&&s.s.trim())r.s=s.s.trim().slice(0,120);
    if(s.y!==""&&s.y!=null&&isFinite(s.y)&&+s.y>1900&&+s.y<2100)r.y=Math.round(+s.y);
    if(s.mr!==""&&s.mr!=null&&isFinite(s.mr)&&+s.mr>=0&&+s.mr<=10)r.mr=Math.round(+s.mr*100)/100;
    if(s.ep!==""&&s.ep!=null&&isFinite(s.ep)&&+s.ep>=0&&+s.ep<=5000)r.ep=Math.round(+s.ep);
    if(Object.keys(r).length)o.edits[k]=r;
  });
  return o;
}
function lerCache(){try{return norm(JSON.parse(localStorage.getItem(KEY)))}catch(e){return vazio()}}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}   // o texto vira HTML em alguns lugares do site: nada de tags
function clone(o){return JSON.parse(JSON.stringify(o))}
if(typeof A==="undefined")return;

/* ---- guarda como cada anime era no código (para mostrar o "original" e poder restaurar) ---- */
var ORIG={};
A.forEach(function(a,i){ORIG[i]={syn:a.sin||a.syn||"",g:(a.g||[]).slice(),s:a.s||"",y:a.y||"",mr:a.mr||"",ep:a.ep||"",hid:!!a.hid}});

/* ---- aplica a configuração guardada neste aparelho ---- */
function aplicar(cfg){
  cfg.hidden.forEach(function(i){if(A[i])A[i].hid=true});
  cfg.nofeat.forEach(function(i){if(A[i])A[i].nofeat=true});
  cfg.featOn.forEach(function(i){if(A[i])A[i].featon=true});
  Object.keys(cfg.edits).forEach(function(k){
    var a=A[+k],e=cfg.edits[k];if(!a)return;
    if(e.syn){var t=esc(e.syn);a.syn=t;a.tr=1;if(a.sin)a.sin=t}
    if(e.g)a.g=e.g.slice();
    if(e.s)a.s=esc(e.s);
    if(e.y)a.y=e.y;
    if(e.mr!==undefined)a.mr=e.mr;
    if(e.ep!==undefined)a.ep=e.ep;
  });
  var n=document.querySelector(".foot-note");
  if(cfg.footer&&n)n.textContent=cfg.footer;
  if(cfg.notice){
    var d=document.createElement("div");d.className="avnotice";d.setAttribute("role","status");d.textContent=cfg.notice;
    var w=document.querySelector(".wrap");if(w&&w.parentNode)w.parentNode.insertBefore(d,w);
  }
}
var CFG=lerCache();aplicar(CFG);

/* ---- busca a configuração oficial no Supabase (qualquer visitante) ---- */
window.addEventListener("load",function(){
  var C=window.AVG_CONFIG;if(!C||!C.url||!C.key)return;
  fetch(C.url+"/rest/v1/site_config?id=eq.main&select=data",{headers:{apikey:C.key,Authorization:"Bearer "+C.key}})
    .then(function(r){return r.ok?r.json():null})
    .then(function(rows){
      if(!rows)return;
      var srv=norm(rows[0]&&rows[0].data);
      if(JSON.stringify(srv)!==JSON.stringify(lerCache())){
        try{localStorage.setItem(KEY,JSON.stringify(srv))}catch(e){return}
        if(!sessionStorage.getItem("avg_cfg_rl")){sessionStorage.setItem("avg_cfg_rl","1");location.reload()}   // aplica a mudança (uma vez só por visita)
      }else sessionStorage.removeItem("avg_cfg_rl");
    }).catch(function(){});
});

/* ---- a partir daqui: só para o administrador ---- */
var PADRAO="adminz";
var filtroCar="todos",isAdmin=false,secret=null,revealed=(function(){try{return sessionStorage.getItem("avg_adm")==="1"}catch(e){return false}})(),draft=null,dirty=false,tab="ocultar",q="",filtro="todos",sel=null,limite=60,ov=null,btn=null;
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
function nome(i){return A[i]?A[i].t:"#"+i}
function setHidden(i,on){var k=draft.hidden.indexOf(i);if(on&&k<0)draft.hidden.push(i);if(!on&&k>-1)draft.hidden.splice(k,1);draft.hidden.sort(function(a,b){return a-b});marca()}
function baseCar(){return(window.AVG_CARROSSEL&&window.AVG_CARROSSEL.base)||[]}
function noCarrossel(id){   // está no carrossel? (padrão do site + o que você tirou/colocou)
  var dentro=baseCar().indexOf(id)>-1;
  return dentro?draft.nofeat.indexOf(id)<0:draft.featOn.indexOf(id)>-1;
}
function setCarrossel(id,on){
  var lista=baseCar().indexOf(id)>-1?draft.nofeat:draft.featOn,dentro=baseCar().indexOf(id)>-1;
  var alvo=dentro?!on:on;   // no padrão: "tirado" = não marcado; fora do padrão: "colocado" = marcado
  var k=lista.indexOf(id);if(alvo&&k<0)lista.push(id);if(!alvo&&k>-1)lista.splice(k,1);lista.sort(function(x,y){return x-y});marca()
}
function marca(){dirty=JSON.stringify(norm(draft))!==JSON.stringify(lerCache());status(dirty?"Há alterações ainda não salvas.":"");var s=ov&&ov.querySelector(".adm-save");if(s)s.disabled=!dirty}
function status(t,erro){var s=ov&&ov.querySelector(".adm-status");if(s){s.textContent=t||"";s.className="adm-status"+(erro?" err":"")}}
function achar(){
  var t=q.trim().toLowerCase(),out=[],car=tab==="carrossel";
  for(var i=0;i<A.length;i++){
    if(car){
      var dentro=noCarrossel(i);
      if(filtroCar==="sim"&&!dentro)continue;if(filtroCar==="nao"&&dentro)continue;
    }else{
      var ocu=draft.hidden.indexOf(i)>-1||ORIG[i].hid;
      if(filtro==="ocultos"&&!ocu)continue;if(filtro==="visiveis"&&ocu)continue;
    }
    if(t&&A[i].t.toLowerCase().indexOf(t)<0&&String(A[i].y).indexOf(t)<0)continue;
    out.push(i);
  }
  if(car&&!t)out.sort(function(x,y){return(noCarrossel(y)?1:0)-(noCarrossel(x)?1:0)||x-y});   // os que já estão no carrossel vêm primeiro
  return out;
}
function busca(onchange,tipo){
  var w=el("div","adm-tools"),inp=el("input");inp.type="search";inp.placeholder="Buscar pelo nome ou ano";inp.value=q;inp.setAttribute("aria-label","Buscar anime");
  inp.oninput=function(){q=inp.value;limite=60;onchange(true)};w.appendChild(inp);
  if(tipo){
    var s=el("select"),ops=tipo==="car"?[["todos","Todos"],["sim","No carrossel"],["nao","Fora do carrossel"]]:[["todos","Todos"],["visiveis","Visíveis"],["ocultos","Ocultos"]];
    ops.forEach(function(o){var op=el("option",null,o[1]);op.value=o[0];s.appendChild(op)});
    s.value=tipo==="car"?filtroCar:filtro;s.setAttribute("aria-label","Filtrar");
    s.onchange=function(){if(tipo==="car")filtroCar=s.value;else filtro=s.value;limite=60;onchange()};w.appendChild(s);
  }
  return w;
}
function lista(render,redo){   // linhas de anime (só a lista é redesenhada, o campo de busca fica)
  var box=el("div","adm-list"),todos=achar();
  box.appendChild(el("p","note",todos.length+" anime(s)"));
  todos.slice(0,limite).forEach(function(id){render(box,id)});
  if(!todos.length)box.appendChild(el("p","note","Nenhum anime encontrado."));
  if(todos.length>limite){var m=el("button","tb2 ghost","Mostrar mais ("+(todos.length-limite)+")");m.type="button";m.onclick=function(){limite+=60;redo()};box.appendChild(m)}
  return box;
}
function abaLista(body,render,tipo){
  var holder=el("div");
  function redo(){holder.textContent="";holder.appendChild(lista(render,redo))}
  body.appendChild(busca(redo,tipo));body.appendChild(holder);redo();
}
function linhaOcultar(box,id){
  var fixo=ORIG[id].hid,on=fixo||draft.hidden.indexOf(id)>-1;
  var r=el("label","adm-row"),cb=el("input");cb.type="checkbox";cb.checked=on;cb.disabled=fixo;
  cb.onchange=function(){setHidden(id,cb.checked);t.classList.toggle("off",cb.checked)};
  var t=el("span","adm-t"+(on?" off":""),A[id].t);var y=el("small",null,(A[id].y||"")+(fixo?"  ·  oculto pelo código":""));
  r.appendChild(cb);r.appendChild(t);r.appendChild(y);
  var ed=el("button","adm-lnk","Editar");ed.type="button";ed.onclick=function(e){e.preventDefault();sel=id;tab="editar";desenhar()};r.appendChild(ed);
  box.appendChild(r);
}
function linhaCarrossel(box,id){
  var oc=draft.hidden.indexOf(id)>-1||ORIG[id].hid,on=!oc&&noCarrossel(id),hd=baseCar().indexOf(id)>-1;
  var r=el("label","adm-row"),cb=el("input");cb.type="checkbox";cb.checked=on;cb.disabled=oc;
  cb.onchange=function(){setCarrossel(id,cb.checked);t.classList.toggle("dim",!cb.checked)};
  var t=el("span","adm-t"+(on?"":" dim"),A[id].t);
  var y=el("small",null,oc?"oculto do catálogo":(hd?"banner HD":"usa a capa como fundo"));
  r.appendChild(cb);r.appendChild(t);r.appendChild(y);box.appendChild(r);
}
function campo(rot,input){var l=el("label","af",rot);l.appendChild(input);return l}
function formEditar(box){
  box.appendChild(busca(function(f){if(f)desenharLista()},null));
  var lst=el("div","adm-pick");box.appendChild(lst);
  function desenharLista(){
    lst.textContent="";var todos=achar().slice(0,8);
    todos.forEach(function(id){var b=el("button","adm-chip"+(id===sel?" on":""),A[id].t);b.type="button";b.onclick=function(){sel=id;desenhar()};lst.appendChild(b)});
    if(!todos.length)lst.appendChild(el("p","note","Nenhum anime encontrado."));
  }
  desenharLista();
  if(sel==null||!A[sel]){box.appendChild(el("p","note","Escolha um anime acima para editar os dados dele."));return}
  var o=ORIG[sel],e=draft.edits[sel]||{};
  box.appendChild(el("h3","adm-h",A[sel].t));
  function salvar(k,v){var cur=draft.edits[sel]||(draft.edits[sel]={});if(v===""||v==null||(Array.isArray(v)&&!v.length))delete cur[k];else cur[k]=v;if(!Object.keys(cur).length)delete draft.edits[sel];marca()}
  var sin=el("textarea");sin.rows=6;sin.maxLength=2000;sin.value=e.syn!=null?e.syn:"";sin.placeholder=o.syn?"Original: "+o.syn.slice(0,160)+(o.syn.length>160?"…":""):"Sem sinopse";
  sin.oninput=function(){salvar("syn",sin.value)};box.appendChild(campo("Sinopse (deixe vazio para usar a original)",sin));
  var gb=el("div","adm-gen");box.appendChild(el("p","af","Gêneros (até 5; nenhum marcado = original)"));
  var atual=(e.g||o.g).slice();
  GEN.forEach(function(g){var b=el("button","adm-chip"+(atual.indexOf(g)>-1?" on":""),g);b.type="button";b.setAttribute("aria-pressed",atual.indexOf(g)>-1?"true":"false");
    b.onclick=function(){var k=atual.indexOf(g);if(k>-1)atual.splice(k,1);else if(atual.length<5)atual.push(g);b.classList.toggle("on",atual.indexOf(g)>-1);b.setAttribute("aria-pressed",atual.indexOf(g)>-1?"true":"false");
      var igual=JSON.stringify(atual.slice().sort())===JSON.stringify(o.g.slice().sort());salvar("g",igual?[]:atual.slice())};gb.appendChild(b)});
  box.appendChild(gb);
  var g2=el("div","adm-grid");
  [["s","Estúdio","text",o.s],["y","Ano","number",o.y],["mr","Nota (0 a 10)","number",o.mr],["ep","Episódios","number",o.ep]].forEach(function(c){
    var i=el("input");i.type=c[2];if(c[0]==="mr"){i.step="0.01";i.min=0;i.max=10}if(c[0]==="y"){i.min=1900;i.max=2100}if(c[0]==="ep"){i.min=0}
    i.value=e[c[0]]!=null?e[c[0]]:"";i.placeholder="Original: "+(c[3]===""||c[3]==null?"—":c[3]);
    i.oninput=function(){salvar(c[0],i.value===""?"":(c[2]==="number"?+i.value:i.value))};g2.appendChild(campo(c[1],i))});
  box.appendChild(g2);
  var rs=el("button","tb2 ghost","Restaurar este anime ao original");rs.type="button";rs.onclick=function(){delete draft.edits[sel];marca();desenhar()};box.appendChild(rs);
}
function formTextos(box){
  var n=el("input");n.type="text";n.maxLength=300;n.value=draft.notice;n.placeholder="Ex.: Novos animes adicionados esta semana!";
  n.oninput=function(){draft.notice=n.value;marca()};box.appendChild(campo("Aviso no topo do site (vazio = sem aviso)",n));
  var f=el("input");f.type="text";f.maxLength=300;f.value=draft.footer;f.placeholder="PROJETO E USO PESSOAL SEM FINS LUCRATIVOS";
  f.oninput=function(){draft.footer=f.value;marca()};box.appendChild(campo("Texto do rodapé (vazio = o padrão)",f));
}
function formBackup(box){
  box.appendChild(el("p","note","Guarde uma cópia das suas mudanças ou volte tudo ao padrão do código."));
  var b1=el("button","tb2 ghost","Baixar cópia (.json)");b1.type="button";b1.onclick=function(){
    var blob=new Blob([JSON.stringify(norm(draft),null,1)],{type:"application/json"}),a=el("a");a.href=URL.createObjectURL(blob);a.download="animesz-config.json";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)};
  var fi=el("input");fi.type="file";fi.accept=".json,application/json";fi.hidden=true;
  fi.onchange=function(){var f=fi.files&&fi.files[0];if(!f)return;f.text().then(function(t){draft=norm(JSON.parse(t));marca();desenhar();status("Cópia carregada. Clique em Salvar para valer no site.")}).catch(function(){status("Esse arquivo não é uma cópia válida.",true)})};
  var b2=el("button","tb2 ghost","Carregar cópia");b2.type="button";b2.onclick=function(){fi.click()};
  var b3=el("button","tb2 ghost","Apagar todas as mudanças");b3.type="button";b3.onclick=function(){if(confirm("Voltar o site todo ao padrão do código? (Só vale depois de Salvar.)")){draft=vazio();marca();desenhar()}};
  var w=el("div","adm-btns");w.appendChild(b1);w.appendChild(b2);w.appendChild(b3);w.appendChild(fi);box.appendChild(w);
  box.appendChild(el("h3","adm-h","Palavra secreta"));
  box.appendChild(el("p","note","Digite esta palavra em qualquer lugar do site (ou na caixa de busca, no celular) para mostrar o painel. Ela fica guardada só na sua conta."));
  var pw=el("input");pw.type="text";pw.maxLength=30;pw.value=secret||"";pw.autocomplete="off";pw.setAttribute("aria-label","Palavra secreta");
  var bp=el("button","tb2 ghost","Trocar palavra");bp.type="button";
  bp.onclick=function(){
    var v=pw.value.trim().toLowerCase();
    if(v.length<5||/\s/.test(v)){status("Use 5 a 30 letras ou números, sem espaços.",true);return}
    var au=window.AVG_AUTH;if(!au||!au.sb||!au.user)return;
    status("Salvando a palavra...");
    au.sb.from("admins").update({palavra:v}).eq("user_id",au.user.id).then(function(r){
      if(r&&r.error){status("Não consegui trocar a palavra: "+(r.error.message||"sem permissão")+".",true);return}
      secret=v;status("Palavra trocada. Digite \""+v+"\" para mostrar o painel.")
    }).catch(function(){status("Não consegui trocar a palavra: sem conexão.",true)});
  };
  var wp=el("div","adm-btns");wp.appendChild(pw);wp.appendChild(bp);box.appendChild(wp);
  box.appendChild(el("p","note",draft.hidden.length+" oculto(s) · "+Object.keys(draft.edits).length+" editado(s) · "+draft.nofeat.length+" tirado(s) e "+draft.featOn.length+" colocado(s) no carrossel"));
}
function desenhar(){
  if(!ov)return;var body=ov.querySelector(".adm-body");body.textContent="";
  ov.querySelectorAll(".adm-tab").forEach(function(b){var on=b.dataset.t===tab;b.classList.toggle("on",on);b.setAttribute("aria-selected",on?"true":"false")});
  if(tab==="ocultar"){body.appendChild(el("p","note","Marque os animes que devem sumir do catálogo para todo mundo."));abaLista(body,linhaOcultar,"ocu")}
  else if(tab==="editar")formEditar(body);
  else if(tab==="carrossel"){var base=baseCar(),n=0;for(var i=0;i<A.length;i++)if(draft.hidden.indexOf(i)<0&&!ORIG[i].hid&&noCarrossel(i))n++;
    body.appendChild(el("p","note","Marcado = aparece no carrossel do topo. Desmarque para tirar e marque outros para colocar. Agora: "+n+" anime(s) no carrossel (os que não têm banner HD usam a capa como fundo, com menos qualidade)."));abaLista(body,linhaCarrossel,"car")}
  else if(tab==="textos")formTextos(body);
  else formBackup(body);
  var s=ov.querySelector(".adm-save");if(s)s.disabled=!dirty;
}
function criar(){
  ov=el("div","overlay");ov.id="admov";
  ov.innerHTML='<div class="modal" role="dialog" aria-modal="true" aria-labelledby="admt"><div class="mbody authbox admbox"><button class="close" aria-label="Fechar" type="button" style="position:absolute;top:10px;right:12px">×</button><h2 id="admt">Painel do administrador</h2><button type="button" class="adm-lnk adm-hide" title="Esconde o botão Admin até você digitar a palavra secreta de novo">Esconder painel</button><div class="adm-tabs" role="tablist"></div><div class="adm-body"></div><div class="adm-foot"><span class="adm-status" aria-live="polite"></span><button type="button" class="tb2 ghost adm-disc">Descartar</button><button type="button" class="abtn adm-save" disabled>Salvar no site</button></div></div></div>';
  document.body.appendChild(ov);
  var tabs=ov.querySelector(".adm-tabs");
  [["ocultar","Ocultar"],["editar","Editar anime"],["carrossel","Carrossel"],["textos","Textos"],["backup","Cópia"]].forEach(function(t){var b=el("button","adm-tab",t[1]);b.type="button";b.dataset.t=t[0];b.setAttribute("role","tab");b.onclick=function(){tab=t[0];q="";limite=60;desenhar()};tabs.appendChild(b)});
  ov.addEventListener("click",function(e){if(e.target===ov||e.target.closest(".close"))fechar()});
  ov.querySelector(".adm-disc").onclick=function(){draft=clone(lerCache());dirty=false;status("Alterações descartadas.");desenhar()};
  ov.querySelector(".adm-save").onclick=salvar;
  ov.querySelector(".adm-hide").onclick=esconder;
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&ov.classList.contains("open")){e.stopPropagation();fechar()}},true);
}
function abrir(t,id){
  if(!isAdmin||!revealed)return;if(!ov)criar();
  draft=draft&&dirty?draft:clone(lerCache());if(t)tab=t;if(id!=null){sel=id;q=""}
  limite=60;ov.classList.add("open");desenhar();
}
function fechar(){if(dirty&&!confirm("Há alterações não salvas. Fechar mesmo assim?"))return;if(dirty){draft=clone(lerCache());dirty=false}ov.classList.remove("open")}
function salvar(){
  var au=window.AVG_AUTH;if(!isAdmin||!au||!au.sb)return;
  var dados=norm(draft);status("Salvando...");ov.querySelector(".adm-save").disabled=true;
  au.sb.from("site_config").upsert({id:"main",data:dados,updated_at:new Date().toISOString()}).then(function(r){
    if(r&&r.error){status("Não salvou: "+(r.error.message||"sem permissão")+".",true);ov.querySelector(".adm-save").disabled=false;return}
    try{localStorage.setItem(KEY,JSON.stringify(dados))}catch(e){}
    sessionStorage.removeItem("avg_cfg_rl");location.reload();
  }).catch(function(){status("Não salvou: sem conexão.",true);ov.querySelector(".adm-save").disabled=false});
}
function botao(){
  var mostrar=isAdmin&&revealed;
  var tb=document.querySelector(".topbar");if(tb)tb.classList.toggle("has-adm",mostrar);
  if(!mostrar){if(btn){btn.remove();btn=null}return}
  if(btn)return;
  btn=el("button","tb adm-btn");btn.type="button";btn.id="admbtn";btn.setAttribute("aria-label","Painel do administrador");
  btn.innerHTML='<span aria-hidden="true">⚙</span><span class="adm-btn-t"> Admin</span>';btn.onclick=function(){abrir()};
  var ref=document.getElementById("acc")||document.getElementById("th");ref.parentNode.insertBefore(btn,ref);
}
function checar(){
  var au=window.AVG_AUTH;
  if(!au||!au.user||!au.sb){isAdmin=false;secret=null;botao();return}
  var uid=au.user.id;
  function consulta(cols){return au.sb.from("admins").select(cols).eq("user_id",uid).maybeSingle()}
  consulta("user_id,palavra").then(function(r){
    if(r&&r.error)return consulta("user_id");   // banco ainda sem a coluna "palavra" (SQL antigo): vale a palavra padrão
    return r;
  }).then(function(r){
    isAdmin=!!(r&&r.data&&!r.error&&au.user&&au.user.id===uid);
    secret=isAdmin?String(r.data.palavra||PADRAO).trim().toLowerCase():null;
    botao();
    var ov0=document.getElementById("ov");if(isAdmin&&revealed&&ov0&&ov0.classList.contains("open"))barra();   // se a janela de um anime já estava aberta
  }).catch(function(){});
}
window.addEventListener("avg-auth",checar);   // o login terminou (ou mudou): confere se esta conta é administradora
/* ---- esconder / mostrar o painel ---- */
function revelar(){   // chamado quando a palavra secreta é digitada
  if(!isAdmin)return;
  revealed=true;try{sessionStorage.setItem("avg_adm","1")}catch(e){}
  botao();abrir();
}
function esconder(){
  revealed=false;try{sessionStorage.removeItem("avg_adm")}catch(e){}
  if(ov&&ov.classList.contains("open")){if(dirty&&!confirm("Há alterações não salvas. Esconder mesmo assim?"))return;dirty=false;draft=clone(lerCache());ov.classList.remove("open")}
  botao();
}
var buf="";
document.addEventListener("keydown",function(e){
  if(!secret||!isAdmin)return;
  var t=e.target,tag=t&&t.tagName;
  if(tag==="INPUT"||tag==="TEXTAREA"||tag==="SELECT"||(t&&t.isContentEditable))return;
  if(e.ctrlKey||e.metaKey||e.altKey||!e.key||e.key.length!==1)return;
  buf=(buf+e.key.toLowerCase()).slice(-40);
  if(buf.slice(-secret.length)===secret){buf="";revelar()}
});
window.addEventListener("load",function(){   // no celular: digite a palavra na caixa de busca
  var qb=document.getElementById("q");
  if(qb)qb.addEventListener("input",function(){
    if(!secret||!isAdmin)return;
    if(qb.value.trim().toLowerCase()===secret){qb.value="";qb.dispatchEvent(new Event("input",{bubbles:true}));revelar()}
  });
});
function barra(){   // botões extras na janela de cada anime, só para o administrador
  try{
    if(!isAdmin||!revealed)return;var body=document.querySelector("#modal .mbody");if(!body||body.querySelector(".admbar")||typeof cur==="undefined"||!A[cur])return;
    var id=cur,w=el("div","admbar");
    var b1=el("button","adm-lnk","Ocultar do catálogo"),b2=el("button","adm-lnk","Editar este anime");b1.type=b2.type="button";
    b1.onclick=function(){document.getElementById("ov").classList.remove("open");abrir("ocultar",null);q=A[id].t;limite=60;desenhar()};
    b2.onclick=function(){document.getElementById("ov").classList.remove("open");abrir("editar",id)};
    w.appendChild(el("span","note","Administrador:"));w.appendChild(b1);w.appendChild(b2);body.appendChild(w);
  }catch(e){}
}
window.addEventListener("load",function(){
  checar();
  var od=window.drawModal;
  if(typeof od==="function")window.drawModal=function(){od.apply(this,arguments);barra()};
});
window.__admin={norm:norm,aplicar:aplicar,lerCache:lerCache};
})();

/* ZANIME - login e sincronização (Supabase). Carrega depois do script.js. */
(function(){
"use strict";
var C=window.AVG_CONFIG,btn=document.getElementById("acc");
if(!btn||!C||!C.url||!C.key||!window.supabase)return; // sem config: o botão nem aparece
var sb=window.supabase.createClient(C.url,C.key),user=null,applying=false,timer=null;
window.AVG_AUTH={get sb(){return sb},get user(){return user}};   // usado pelo painel do administrador (admin.js)
btn.hidden=false;

/* ---------- janela ---------- */
var ov=document.createElement("div");ov.className="overlay";ov.id="aov";
ov.innerHTML='<div class="modal" role="dialog" aria-modal="true" aria-labelledby="at"><div class="mbody authbox"><button class="close" aria-label="Fechar" style="position:absolute;top:10px;right:12px">×</button><h2 id="at"></h2><div id="ab"></div><p id="am" class="authmsg" role="status" aria-live="polite"></p></div></div>';
document.body.appendChild(ov);
var $=function(i){return document.getElementById(i)};
function msg(t,ok){var m=$("am");m.textContent=t||"";m.className="authmsg"+(ok?" ok":"")}
function open(){ov.classList.add("open")}
function close(){ov.classList.remove("open")}
ov.addEventListener("click",function(e){if(e.target===ov||e.target.closest(".close"))close()});
document.addEventListener("keydown",function(e){if(e.key==="Escape")close()});
btn.onclick=function(){user?viewAccount(novosAvisos().length?"a":"p"):viewForm("in");open()};

/* ---------- avisos de episódios novos ---------- */
var avisos=[];
function idx(t){return A.findIndex(function(x){return x.t===t&&!x.hid})}
function meu(v){var i=idx(v.t);return i>=0&&(favs.has(i)||watching.has(i))}
function chaveAv(v){return v.d+"|"+v.t+"|"+v.ep}
function vistos(){try{return JSON.parse(localStorage.getItem("avisos_vistos")||"[]")}catch(e){return[]}}
function novosAvisos(){var s=vistos();return avisos.filter(function(v){return meu(v)&&s.indexOf(chaveAv(v))<0})}
function paintDot(){var tem=!!user&&novosAvisos().length>0;btn.classList.toggle("tem",tem);btn.title=tem?"Há episódios novos":""}
function listaAvisos(){
  var s=vistos(),l=avisos.filter(function(v){return v.site||idx(v.t)>=0}).sort(function(x,y){return y.d.localeCompare(x.d)||meu(y)-meu(x)});
  if(!l.length)return'<p class="note">Nenhum aviso por enquanto.</p>';
  return l.map(function(v){var data=v.d.split("-").reverse().join("/");
    if(v.site)return'<div class="aviso"><span class="ico">✦</span><span><i class="tipo site">Atualização do site</i><b>'+v.site+'</b><small>'+data+'</small></span></div>';
    var i=idx(v.t),a=A[i],src=capaDe(v.t);
    return'<button type="button" class="aviso'+(meu(v)?" meu":"")+'" data-av="'+i+'">'+(src?'<img src="'+src+'" alt="">':'<span class="ico">▶</span>')+'<span><i class="tipo">Novos episódios</i><b>'+a.t+'</b><small>'+(v.n>1?v.n+" episódios novos":"1 episódio novo")+" · agora "+v.ep+'</small><small>'+data+(meu(v)&&s.indexOf(chaveAv(v))<0?" · <em>novo</em>":"")+'</small></span></button>'}).join("")}
function marcarVistos(){try{localStorage.setItem("avisos_vistos",JSON.stringify(avisos.map(chaveAv)))}catch(e){}paintDot()}
fetch("dados/avisos.json",{cache:"no-cache"}).then(function(r){return r.ok?r.json():[]}).then(function(j){avisos=j;paintDot()}).catch(function(){});

function field(id,label,type,ac){return '<label class="af">'+label+'<input id="'+id+'" type="'+type+'" autocomplete="'+ac+'" required></label>'}
function viewForm(mode){
  var up=mode==="up",rec=mode==="rec";
  $("at").textContent=up?"Criar conta":rec?"Recuperar senha":"Entrar";
  $("ab").innerHTML='<form id="af" novalidate>'+field("ae","E-mail","email","email")+
    (rec?"":field("ap","Senha"+(up?" (mín. 8, com letras e números)":""),"password",up?"new-password":"current-password"))+
    (up?'<label class="ack"><input id="ac" type="checkbox"> Li e concordo com a <a href="#" data-priv>Política de Privacidade</a>.</label>':'')+'<button class="abtn" type="submit">'+(up?"Criar conta":rec?"Enviar link":"Entrar")+'</button></form><p class="alinks">'+
    (mode==="in"?'<a href="#" data-m="up">Criar conta</a> · <a href="#" data-m="rec">Esqueci a senha</a>':'<a href="#" data-m="in">Já tenho conta</a>')+'</p>';
  msg("");
  $("af").onsubmit=function(e){e.preventDefault();submit(mode)};
  $("ab").onclick=function(e){var a=e.target.closest("[data-m]");if(a){e.preventDefault();viewForm(a.dataset.m)}};
}
function viewNewPass(){
  $("at").textContent="Nova senha";
  $("ab").innerHTML='<form id="af" novalidate>'+field("ap","Nova senha (mín. 8, com letras e números)","password","new-password")+'<button class="abtn" type="submit">Salvar senha</button></form>';
  $("af").onsubmit=function(e){e.preventDefault();var p=$("ap").value;if(!okPass(p))return msg("A senha precisa ter 8 ou mais caracteres, com letras e números.");
    sb.auth.updateUser({password:p}).then(function(r){if(r.error)return msg("Não foi possível salvar. Peça um novo link.");msg("Senha alterada!",1);setTimeout(close,1200)})};
  msg("");open();
}
var PRE=[["星","#6a5cff","#c06bff"],["月","#1d4ed8","#38bdf8"],["火","#dc2626","#fb923c"],["風","#059669","#6ee7b7"],["雷","#ca8a04","#fde047"],["桜","#db2777","#f9a8d4"],["龍","#7c3aed","#22d3ee"],["狐","#ea580c","#fbbf24"],["猫","#475569","#cbd5e1"],["剣","#0f172a","#64748b"],["魂","#4f46e5","#a78bfa"],["夢","#0d9488","#a3e635"]],dr=null,tabNow="p",csel=null,TOP=["Attack on Titan", "Death Note", "Fullmetal Alchemist: Brotherhood", "One Punch Man", "Demon Slayer", "Sword Art Online", "My Hero Academia", "Hunter x Hunter (2011)", "Naruto", "Tokyo Ghoul", "Your Name", "Jujutsu Kaisen", "Steins;Gate", "Naruto Shippuden", "One Piece", "No Game No Life", "A Silent Voice", "Code Geass", "Re:Zero", "Your Lie in April"],NC=["","#ff6b6b","#ffa94d","#ffd43b","#69db7c","#38d9a9","#4dabf7","#9775fa","#f783ac"];
function md(){return user.user_metadata||{}}
function nm(){return md().display_name||user.email.split("@")[0]}
function avUrl(){var u=md().avatar_url||"";return u.indexOf(C.url+"/storage/v1/object/public/avatars/")===0?u:""}
function presetOf(m){var n=m.avatar_preset;return Number.isInteger(n)&&PRE[n]?PRE[n]:null}
function paint(el,p){el.textContent=p[0];el.style.background="linear-gradient(135deg,"+p[1]+","+p[2]+")"}
function capaDe(t){var a=t&&A.find(function(x){return x.t===t&&!x.hid});return a?capaSrc(t)||a.img||"":""}
function animeImg(){return capaDe(md().avatar_anime)}
function ncol(){var n=md().name_color;return Number.isInteger(n)&&n>0&&NC[n]?NC[n]:""}
function avEl(big){var u=avUrl(),ai=animeImg(),p=presetOf(md()),el;
  if(!u&&ai){el=document.createElement("img");el.src=ai;el.alt=""}
  else if(u){el=document.createElement("img");el.src=u;el.alt="";el.referrerPolicy="no-referrer"}
  else{el=document.createElement("span");
    if(p)paint(el,p);else{el.textContent=nm().charAt(0).toUpperCase();var h=0;for(var i=0;i<user.id.length;i++)h=(h*31+user.id.charCodeAt(i))%360;el.style.background="hsl("+h+",55%,45%)"}}
  el.className=big?"avt big":"avt";return el}
function paintBtn(){btn.textContent="";if(user){btn.appendChild(avEl(0));var sp=document.createElement("span");sp.textContent=nm().slice(0,14);if(ncol())sp.style.color=ncol();btn.appendChild(sp)}else btn.textContent="Entrar"}
function cropSquare(file,cb,fail){
  createImageBitmap(file).then(function(bm){var n=Math.min(bm.width,bm.height),c=document.createElement("canvas");c.width=c.height=256;
    c.getContext("2d").drawImage(bm,(bm.width-n)/2,(bm.height-n)/2,n,n,0,0,256,256);c.toBlob(function(b){b?cb(b):fail()},"image/jpeg",.85)}).catch(fail)}
function keep(){if($("adn"))dr={n:$("adn").value,b:$("abio").value,f:$("afa").value,c:csel}}
function upd(data,okMsg){return sb.auth.updateUser({data:data}).then(function(x){if(x.error){msg("Não foi possível salvar.");return}user=x.data.user;paintBtn();viewAccount();msg(okMsg,1)})}
function badge(t,el){el.textContent=A.some(function(x){return x.t===t})?t:""}
function stats(){var sv=[...seen],g={},ser=0,fil=0,eps=0;
  sv.forEach(function(i){var a=A[i];if(!a)return;a.f==="Filme"?fil++:ser++;(a.g||[]).forEach(function(x){g[x]=(g[x]||0)+1});if(a.f!=="Filme"&&typeof a.ep==="number")eps+=a.ep});
  var rs=Object.values(rate).map(Number).filter(Boolean),avg=rs.length?(rs.reduce(function(x,y){return x+y},0)/rs.length).toFixed(1).replace(".",",")+" de 5":"-";
  var top=Object.keys(g).map(function(k){return[k,g[k]]}).sort(function(x,y){return y[1]-x[1]}).slice(0,4),mx=top.length?top[0][1]:1,pc=Math.round(seen.size/NV*100);
  function r(l,v){return'<div><dt>'+l+'</dt><dd>'+v+'</dd></div>'}
  return'<div class="ahero"><div><b>'+seen.size+'</b><span>animes assistidos</span></div></div>'+
   '<dl class="atiles">'+r("Séries",ser)+r("Filmes",fil)+r("Favoritos",favs.size)+r("Assistindo",watching.size)+r("Para depois",later.size)+r("Avaliados",rs.length)+r("Nota média",avg)+r("Episódios (aprox.)",eps)+'</dl>'+
   '<h3 class="sh">Gêneros que você mais assiste</h3>'+(top.length?top.map(function(t){return'<div class="agb"><span>'+t[0]+'</span><i style="width:'+Math.round(t[1]/mx*100)+'%"></i><em>'+t[1]+'</em></div>'}).join(""):'<p class="note">Marque o olhinho em alguns animes e volte aqui.</p>')}
function viewAccount(tab){
  if(tab)tabNow=tab;
  $("at").textContent="Sua conta";var m=md();
  var head='<div class="atabs"><button type="button" data-tab="p" class="'+(tabNow==="p"?"on":"")+'">Perfil</button><button type="button" data-tab="e" class="'+(tabNow==="e"?"on":"")+'">Estatísticas</button><button type="button" data-tab="a" class="'+(tabNow==="a"?"on":"")+'">Avisos</button></div>';
  if(tabNow==="e"){keep();$("ab").innerHTML=head+retro()+stats();
    $("ab").querySelectorAll("[data-ano]").forEach(function(b){b.onclick=function(){retroAno=retroAno===b.dataset.ano?null:b.dataset.ano;viewAccount("e")}});
    var rb=$("ab").querySelector("[data-retro]");if(rb)rb.onclick=function(){retroAberta=!retroAberta;retroAno=null;viewAccount("e")}}
  else if(tabNow==="a"){keep();$("ab").innerHTML=head+listaAvisos();marcarVistos();
    $("ab").querySelectorAll("[data-av]").forEach(function(b){b.onclick=function(){close();openModal(+b.dataset.av)}})}
  else{
    var d=dr||{n:m.display_name||"",b:m.bio||"",f:m.fav_anime||"",c:Number.isInteger(m.name_color)?m.name_color:0};dr=null;csel=d.c||0;
    $("ab").innerHTML=head+'<div class="awho"><span id="avh"></span><div><div class="awn" id="wn"></div><div class="awb" id="wb"></div><div class="fb" id="fb"></div></div></div>'+
    '<h3 class="sh">Foto</h3>'+
    '<p class="alk"><button class="fbtn alt" id="apic" type="button">Enviar foto</button><button class="fbtn alt" id="arm" type="button">Remover foto</button><input id="afile" type="file" accept="image/jpeg,image/png,image/webp" hidden></p>'+
    '<div class="pre curto" id="pre"></div><input id="aav" class="abusca" list="adl" maxlength="80" placeholder="Buscar capa de outro anime" aria-label="Buscar capa de outro anime" autocomplete="off">'+
    '<h3 class="sh">Visual</h3><p class="note">Cor do nome</p><div class="ncs" id="ncs" role="group" aria-label="Cor do nome"></div>'+
    '<h3 class="sh">Sobre você</h3>'+
    '<label class="af">Nome de exibição<input id="adn" maxlength="30" autocomplete="nickname"></label>'+
    '<label class="af">Sobre você<textarea id="abio" maxlength="140" rows="2"></textarea></label>'+
    '<label class="af">Anime favorito<input id="afa" list="adl" maxlength="80" placeholder="Digite para buscar" autocomplete="off"></label><datalist id="adl"></datalist>'+
    '<button class="abtn" id="asave" type="button">Salvar perfil</button>'+
    '<div class="afoot"><span>Conectado como <b id="aem"></b></span><button class="lnk" id="aout" type="button">Sair</button><button class="lnk" id="adata" type="button">Baixar meus dados</button><a class="lnk" href="#" data-priv>Privacidade</a><button class="lnk danger" id="adel" type="button">Apagar conta</button></div>';
    $("avh").appendChild(avEl(1));$("adn").value=d.n;$("abio").value=d.b;$("afa").value=d.f;$("aem").textContent=user.email;badge(d.f,$("fb"));
    $("wn").textContent=d.n||nm();$("wb").textContent=d.b;
    $("adn").oninput=function(){$("wn").textContent=this.value.trim()||nm()};$("abio").oninput=function(){$("wb").textContent=this.value};
    A.forEach(function(x){if(x.hid)return;var o=document.createElement("option");o.value=x.t;$("adl").appendChild(o)});
    TOP.forEach(function(t){var b=document.createElement("button");b.type="button";b.className="pre1"+(m.avatar_anime===t&&!avUrl()?" on":"");b.title=t;b.setAttribute("aria-label",t);
      var cs=capaSrc(t);if(cs){var im=document.createElement("img");im.src=cs;im.alt="";b.appendChild(im)}else b.textContent=t.charAt(0);
      b.onclick=function(){usarCapa(t)};$("pre").appendChild(b)});
    function usarCapa(t){keep();sb.storage.from("avatars").remove([user.id+"/avatar.jpg"]).then(function(){upd({avatar_anime:t,avatar_url:null,avatar_preset:null},"Avatar atualizado!")})}
    var mais=document.createElement("button");mais.type="button";mais.className="fbtn alt";mais.textContent="Ver mais";$("pre").appendChild(mais);
    mais.onclick=function(){this.textContent=$("pre").classList.toggle("curto")?"Ver mais":"Ver menos"};
    $("aav").onchange=function(){if(capaDe(this.value))usarCapa(this.value)};
    NC.forEach(function(c,i){var b=document.createElement("button");b.type="button";b.className="nc"+(i===csel?" on":"");b.setAttribute("aria-label",i?"Cor "+i:"Cor padrão");if(c)b.style.background=c;else b.textContent="A";
      b.onclick=function(){csel=i;$("wn").style.color=c;document.querySelectorAll(".nc").forEach(function(x,j){x.classList.toggle("on",j===i)})};$("ncs").appendChild(b)});
    $("wn").style.color=NC[csel]||"";
    $("afa").oninput=function(){badge(this.value,$("fb"))};
    $("apic").onclick=function(){$("afile").click()};
    $("afile").onchange=function(){var f=this.files[0];if(!f)return;
      if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>8e6)return msg("Escolha uma foto JPG, PNG ou WebP de até 8 MB.");
      keep();msg("Enviando foto...",1);
      cropSquare(f,function(blob){
        sb.storage.from("avatars").upload(user.id+"/avatar.jpg",blob,{upsert:true,contentType:"image/jpeg"}).then(function(r){
          if(r.error)return msg("Não foi possível enviar a foto.");
          var url=sb.storage.from("avatars").getPublicUrl(user.id+"/avatar.jpg").data.publicUrl+"?v="+Date.now();
          upd({avatar_url:url,avatar_preset:null,avatar_anime:null},"Foto atualizada!")})
      },function(){msg("Não consegui ler essa imagem.")})};
    $("arm").onclick=function(){keep();sb.storage.from("avatars").remove([user.id+"/avatar.jpg"]).then(function(){upd({avatar_url:null,avatar_preset:null,avatar_anime:null},"Foto removida.")})};
    $("asave").onclick=function(){var n=$("adn").value.trim().slice(0,30),b=$("abio").value.trim().slice(0,140),f=$("afa").value.trim();
      if(f&&!A.some(function(x){return x.t===f}))return msg("Escolha um anime da lista de sugestões.");
      sb.auth.updateUser({data:{display_name:n||null,bio:b||null,fav_anime:f||null,name_color:csel||null}}).then(function(x){if(x.error)return msg("Não foi possível salvar.");user=x.data.user;paintBtn();msg("Perfil salvo!",1)})};
    $("aout").onclick=function(){sb.auth.signOut()};
    $("adata").onclick=function(){var t=function(a){return a.map(function(i){return A[i]&&A[i].t}).filter(Boolean)},
      d={email:user.email,perfil:md(),favoritos:t([...favs]),assistidos:t([...seen]),assistindo:t([...watching]),assistir_mais_tarde:t([...later]),onde_parei:Object.keys(prog).map(function(k){return{anime:A[k]&&A[k].t,temporada:prog[k][2]||1,episodio:prog[k][0]}}),notas:Object.keys(rate).map(function(k){return{anime:A[k]&&A[k].t,nota:rate[k]}})},
      b=new Blob([JSON.stringify(d,null,2)],{type:"application/json"}),u=URL.createObjectURL(b),l=document.createElement("a");
      l.href=u;l.download="meus-dados-animes-z.json";document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000)};
    $("adel").onclick=function(){
      if(!confirm("Apagar a conta e todos os dados salvos nela, inclusive a foto? Isso não pode ser desfeito."))return;
      sb.storage.from("avatars").remove([user.id+"/avatar.jpg"]).then(function(){
        sb.rpc("delete_user").then(function(r){if(r.error)return msg("Não foi possível apagar. Tente de novo.");sb.auth.signOut();close()})})};
  }
  document.querySelectorAll(".atabs button").forEach(function(t){t.onclick=function(){keep();viewAccount(t.dataset.tab)}});
}
function okPass(p){return p.length>=8&&/[A-Za-z]/.test(p)&&/\d/.test(p)}
function submit(mode){
  var em=$("ae").value.trim(),pw=$("ap")?$("ap").value:"";
  if(!/^\S+@\S+\.\S+$/.test(em))return msg("Digite um e-mail válido.");
  var back=location.origin+location.pathname;
  if(mode==="rec")return sb.auth.resetPasswordForEmail(em,{redirectTo:back}).then(function(){msg("Se o e-mail existir, enviamos um link para criar nova senha.",1)});
  if(mode==="up"){
    if(!okPass(pw))return msg("A senha precisa ter 8 ou mais caracteres, com letras e números.");
    if(!$("ac").checked)return msg("Para criar a conta, marque que você leu a Política de Privacidade.");
    return sb.auth.signUp({email:em,password:pw,options:{emailRedirectTo:back}}).then(function(r){
      if(r.error)return msg("Não foi possível criar a conta: "+r.error.message);
      msg("Quase lá! Enviamos um e-mail de confirmação. Abra o link e depois entre.",1)});
  }
  sb.auth.signInWithPassword({email:em,password:pw}).then(function(r){
    if(r.error)return msg(/confirm/i.test(r.error.message)?"Confirme seu e-mail antes de entrar.":"E-mail ou senha incorretos.");
    close()});
}

/* ---------- sincronização ---------- */
// Cada aparelho guarda uma "foto" (base) de como a lista estava na última vez que ficou igual à conta.
// Ao sincronizar, só o que MUDOU neste aparelho desde essa foto (marcou, desmarcou, mudou nota ou episódio)
// é aplicado em cima do que está na conta. Assim, o que você desmarca some em todos os aparelhos
// e o que outro aparelho marcou no meio tempo não se perde.
function snap(){return{favs:[...favs],seen:[...seen],watching:[...watching],later:[...later],rate:rate,prog:prog,datas:datas}}
function baseKey(){return"avg_sync_base_"+user.id}
function loadBase(){try{return JSON.parse(localStorage.getItem(baseKey())||"{}")||{}}catch(e){return{}}}
function saveBase(d){try{localStorage.setItem(baseKey(),JSON.stringify(d))}catch(e){}}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function mergeList(srv,base,loc){
  var S=new Set(srv||[]),B=new Set(base||[]),L=new Set(loc||[]);
  L.forEach(function(i){if(!B.has(i))S.add(i)});      // marcado neste aparelho
  B.forEach(function(i){if(!L.has(i))S.delete(i)});   // desmarcado neste aparelho
  return[...S];
}
function mergeMap(srv,base,loc,isProg){
  var S=Object.assign({},srv||{});base=base||{};loc=loc||{};
  Object.keys(loc).forEach(function(k){
    if(same(loc[k],base[k]))return;
    if(isProg&&S[k]&&(S[k][1]||0)>(loc[k][1]||0))return;   // o progresso mais recente vence
    S[k]=loc[k];
  });
  Object.keys(base).forEach(function(k){if(!(k in loc))delete S[k]});
  return S;
}
function norm(d){return JSON.stringify({f:[...d.favs].sort(),s:[...d.seen].sort(),w:[...d.watching].sort(),l:[...d.later].sort(),r:d.rate,p:d.prog,d:d.datas})}
// uma única vez por conta: datas de 2026 (inventadas, a pedido) para o que já estava assistido, umas 3 por mês
function datas2026(res){
  if(res.datas._2026||!res.seen.length)return;
  var l=res.seen.filter(function(i){return A[i]&&!res.datas[i]}).sort(function(x,y){return(x*7919)%1009-(y*7919)%1009});
  function dia(m,d){return"2026-"+("0"+m).slice(-2)+"-"+("0"+d).slice(-2)}
  l.forEach(function(i,k){
    var m=Math.floor(k*12/l.length)+1,no=l.filter(function(_,j){return Math.floor(j*12/l.length)+1===m}).indexOf(i),d=2+(no*9)%24;
    res.datas[i]={i:dia(m,d),f:dia(m,A[i].f==="Filme"?d:Math.min(28,d+6))};
  });
  res.datas._2026={n:l.length};
}

// uma única vez: quem já estava em "assistindo" antes das datas ganha "Começou em" 31/12/2026
function comecouSemData(res){
  if(res.datas._2026w||!res.watching.length)return;
  res.watching.forEach(function(i){if(!res.datas[i])res.datas[i]={i:"2026-12-31"}});
  res.datas._2026w={n:res.watching.length};
}

/* ---------- retrospectiva do ano ---------- */
var retroAberta=false,retroAno=null,MESES=["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
function retro(){
  var por={};Object.keys(datas).forEach(function(k){var d=datas[k];if(!A[k])return;
    // d.h guarda os anos anteriores de quem foi reassistido, para o ano antigo não mudar
    (d.h||[]).concat(d.f&&seen.has(+k)?[d.f]:[]).forEach(function(f){var y=f.slice(0,4),l=por[y]=por[y]||[];if(!l.some(function(x){return x.i===+k}))l.push({a:A[k],i:+k,f:f})})});
  var anos=Object.keys(por).sort().reverse();if(!anos.length)return"";
  var topo='<div class="retrotopo"><button type="button" class="fbtn alt" data-retro>Retrospectiva '+(retroAberta?"▴":"▾")+'</button>'+
    (retroAberta?anos.slice().reverse().map(function(a){return'<button type="button" class="fbtn '+(a===retroAno?"":"alt")+'" data-ano="'+a+'">'+a+'</button>'}).join(""):"")+'</div>';
  if(!retroAberta||!por[retroAno])return topo;
  var ano=retroAno,l=por[ano];
  var filmes=l.filter(function(x){return x.a.f==="Filme"}),series=l.length-filmes.length,eps=0,g={},m=MESES.map(function(){return 0});
  l.forEach(function(x){if(x.a.f!=="Filme")eps+=Number(x.a.ep)||0;(x.a.g||[]).forEach(function(n){g[n]=(g[n]||0)+1});m[+x.f.slice(5,7)-1]++});
  var gen=Object.keys(g).sort(function(a,b){return g[b]-g[a]})[0]||"-",max=Math.max.apply(null,m);
  var top=l.slice().sort(function(x,y){return(rate[y.i]||0)-(rate[x.i]||0)||(y.a.mr||0)-(x.a.mr||0)}).slice(0,3);
  function n(v,t){return'<div><b>'+v+'</b><small>'+t+'</small></div>'}
  return topo+'<section class="retro"><h3>Retrospectiva '+ano+'</h3>'+
    '<div class="rnum">'+n(series,series===1?"série":"séries")+n(filmes.length,filmes.length===1?"filme":"filmes")+n(eps,"episódios")+'</div>'+
    '<div class="rnum duas">'+n(gen,"gênero mais assistido")+n(MESES[m.indexOf(max)],"mês que mais assistiu")+'</div>'+
    '<div class="rbar">'+m.map(function(v,k){return'<span><i style="height:'+Math.round(v/max*46)+'px"></i>'+MESES[k][0]+'</span>'}).join("")+'</div>'+
    '<small>Seus destaques</small><div class="rtop">'+top.map(function(x){var s=capaDe(x.a.t);return'<figure>'+(s?'<img src="'+s+'" alt="">':'')+'<figcaption>'+x.a.t+'</figcaption></figure>'}).join("")+'</div></section>';
}

var busy=false,again=false;
function sync(){
  if(!user)return;
  if(busy){again=true;return}
  busy=true;var uid=user.id;
  sb.from("user_data").select("data").eq("user_id",uid).maybeSingle().then(function(r){
    if(r.error||!user||user.id!==uid)return;
    var srv=(r.data&&r.data.data)||{},base=loadBase(),loc=snap(),res={};
    ["favs","seen","watching","later"].forEach(function(k){res[k]=mergeList(srv[k],base[k],loc[k])});
    res.rate=mergeMap(srv.rate,base.rate,loc.rate,false);
    res.prog=mergeMap(srv.prog,base.prog,loc.prog,true);
    res.datas=mergeMap(srv.datas,base.datas,loc.datas,false);
    datas2026(res);comecouSemData(res);
    // regras: assistido e assistindo nunca juntos; quem está assistido ou assistindo sai de "mais tarde"
    var sn=new Set(res.seen);
    res.watching=res.watching.filter(function(i){return!sn.has(i)});
    var wt=new Set(res.watching);
    res.later=res.later.filter(function(i){return!sn.has(i)&&!wt.has(i)});
    sn.forEach(function(i){delete res.prog[i]});
    if(norm(res)!==norm(loc)){   // outro aparelho mudou algo: atualiza este
      applying=true;
      favs.clear();res.favs.forEach(function(i){favs.add(i)});
      seen.clear();res.seen.forEach(function(i){seen.add(i)});
      watching.clear();res.watching.forEach(function(i){watching.add(i)});
      later.clear();res.later.forEach(function(i){later.add(i)});
      Object.keys(rate).forEach(function(k){delete rate[k]});Object.assign(rate,res.rate);
      Object.keys(prog).forEach(function(k){delete prog[k]});Object.assign(prog,res.prog);
      saveFavs();saveSeen();saveWatch();saveLater();saveRate();saveProg();
      Object.keys(datas).forEach(function(k){delete datas[k]});Object.assign(datas,res.datas);saveDatas();
      applying=false;
      renderTabs();renderGrid(1);updateProg();
    }
    return sb.from("user_data").upsert({user_id:uid,data:res,updated_at:new Date().toISOString()}).then(function(w){
      if(!w||!w.error)saveBase(res);   // só guarda a "foto" se a conta realmente recebeu
    });
  }).catch(function(){}).then(function(){busy=false;if(again){again=false;sync()}});
}
// percebe quando o site salva uma marcação no aparelho e envia para a conta
var KEYS={favs:1,seen:1,watching:1,later:1,rate:1,prog:1,datas:1},orig=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){orig.call(this,k,v);
  if(k==="favs"||k==="watching")paintDot();
  if(user&&!applying&&KEYS[k]){clearTimeout(timer);timer=setTimeout(sync,1200)}};

sb.auth.onAuthStateChange(function(ev,s){
  var was=user&&user.id;user=s?s.user:null;
  paintBtn();paintDot();
  try{window.dispatchEvent(new Event("avg-auth"))}catch(e){}
  if(ev==="PASSWORD_RECOVERY")return viewNewPass();
  if(user&&user.id!==was)sync();
});
})();

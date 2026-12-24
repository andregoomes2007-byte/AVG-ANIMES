/* ZANIME - banner em HD direto (endereços prontos em hdmap.js) e pré-carregamento dos próximos. */
(function(){
"use strict";
var M=window.HDMAP||{},loaded={};
// endereços repetidos entre animes diferentes são erro do mapa: nesses casos o site usa a capa do próprio anime
var uso={};
function conta(u){if(u)uso[u]=(uso[u]||0)+1}
try{A.forEach(function(a){if(a.hid)return;var v=M[a.t];if(v){conta(v.b);conta(v.p)}})}catch(e){}
function ok(u){return u&&uso[u]===1?u:""}
function pre(u){if(!u||loaded[u])return;var i=new Image();i.referrerPolicy="no-referrer";i.src=u;loaded[u]=i}
function get(a){var v=a&&M[a.t];return v?{b:ok(v.b),p:ok(v.p),fallback:v.fallback||"",position:v.position||"50% 40%"}:{b:"",p:"",fallback:"",position:"50% 40%"}}
function warm(){try{var c=navigator.connection;if(c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||"")))return;for(var d=1;d<=2;d++){var a=A[FEAT[(hi+d+FEAT.length)%FEAT.length]],v=get(a);pre(v.b);pre(v.p)}}catch(e){}}
// troca a imagem pela HD; se ela não abrir, volta para a capa original do anime (em vez de ficar vazio)
function troca(img,url,fallback){
  if(!img||!url)return;
  var key=img.getAttribute("data-k");img.removeAttribute("data-k");
  var probe=new Image();probe.referrerPolicy="no-referrer";probe.decoding="async";
  probe.onload=function(){
    if(!img.isConnected)return;
    img.referrerPolicy="no-referrer";img.src=url;img.style.opacity="1";img.loading="eager";img.decoding="async";
    if(img.closest(".hero-bg")){var h=img.closest(".hero");if(h)h.classList.add("hd")}
  };
  probe.onerror=function(){if(fallback&&fallback!==url)troca(img,fallback);else if(key!==null)img.setAttribute("data-k",key)};
  probe.src=url;
}
function miniaturas(h){
  h.querySelectorAll(".hero-th[data-hi]").forEach(function(btn){
    var a=A[FEAT[+btn.dataset.hi]],v=get(a),img=btn.querySelector("img");
    if(!v.b)return;
    if(!img){img=document.createElement("img");img.alt="";img.className="ld";img.style.opacity="0";btn.appendChild(img)}
    img.style.objectPosition=v.position;
    troca(img,v.b,v.fallback);
  });
}
function hd(){
  try{var a=A[FEAT[hi]],h=document.getElementById("hero");if(!a||!h)return;var v=get(a);
    var bg=h.querySelector(".hero-bg"),cv=h.querySelector(".hero-cover img");
    h.classList.toggle("hd",!!v.b);
    h.style.setProperty("--banner-position",v.position);
    if(v.b&&bg)troca(bg.querySelector("img"),v.b,v.fallback);
    miniaturas(h);
    if(v.p)troca(cv,v.p);
    warm()}catch(e){}}
// carrossel só com banners HD aprovados (HDTOP), de todo o catálogo, embaralhados a cada visita
try{var T=window.HDTOP||[],pos={};T.forEach(function(t,i){pos[t]=i});
  var base=A.filter(function(a){return !a.hid&&(a.sin||a.syn)&&pos[a.t]!==undefined&&ok((M[a.t]||{}).b)}).map(function(a){return a.id});
  window.AVG_CARROSSEL={base:base.slice()};   // o painel do administrador usa esta lista para mostrar o que já está no carrossel
  var f=base.filter(function(id){return !A[id].nofeat});          // "nofeat" = tirado pelo administrador
  A.forEach(function(a){if(a.featon&&!a.hid&&f.indexOf(a.id)<0)f.push(a.id)});   // "featon" = colocado pelo administrador
  if(f.length>=5){for(var i=f.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=f[i];f[i]=f[j];f[j]=t}FEAT=f;hi=0}}catch(e){}
var oh=window.drawHero;
if(typeof oh==="function"){window.drawHero=function(){oh.apply(this,arguments);hd()};window.drawHero()}
})();

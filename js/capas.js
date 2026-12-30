/* ZANIME - capas em alta qualidade na janela de detalhes e no banner. Carrega depois do script.js. */
(function(){
"use strict";
// o MyAnimeList guarda uma versão grande de cada capa: o mesmo endereço com "l" antes do .jpg
function bigUrl(u){return u?u.replace(/\.jpg(\?.*)?$/i,"l.jpg"):""}
// mostra a imagem pequena na hora e troca pela grande quando ela terminar de carregar
function upgrade(el,a){if(typeof CAPA!=="undefined"&&CAPA[a.t])return;var u=bigUrl(a.img);if(!u||!el)return;
  var t=new Image();t.referrerPolicy="no-referrer";t.onload=function(){if(el.isConnected)el.src=u};t.src=u}
// monta o layout em duas colunas: capa inteira à esquerda, informações e ações à direita
function el(tag,cls,txt){var e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}
// banner largo do anime (hdmap.js); endereços repetidos entre animes diferentes são erro do mapa e ficam de fora
var _uso=null;
function bannerUrl(a){try{var M=window.HDMAP||{};if(!_uso){_uso={};A.forEach(function(x){if(x.hid)return;var v=M[x.t];if(v&&v.b)_uso[v.b]=(_uso[v.b]||0)+1})}
  var v=M[a.t];return v&&v.b&&_uso[v.b]===1?v.b:""}catch(e){return""}}
function enhanceModal(){
  try{var a=A[cur],m=document.getElementById("modal"),h=m.querySelector(".mhead"),body=m.querySelector(".mbody");
    if(!a||!h||!body)return;
    var art=h.querySelector("img,svg"),close=h.querySelector(".close"),title=h.querySelector("h2");
    var top=el("div","mtop"),box=el("div","mposter"),info=el("div","minfo"),act=el("div","mact");
    top.style.setProperty("--c0",(a.c&&a.c[0])||"transparent");
    if(art)box.appendChild(art);
    info.appendChild(title);
    var mm=el("p","mmeta");[a.y,a.s,epTxt(a)].filter(Boolean).forEach(function(t){mm.appendChild(el("span",null,t))});info.appendChild(mm);
    if(a.mr){var sc=el("div","mscore");sc.appendChild(el("b",null,"★ "+a.mr));sc.appendChild(el("span",null,a.mk?"#"+a.mk+" no ranking do MyAnimeList":"nota no MyAnimeList"));info.appendChild(sc)}
    var tg=el("div","tags");(a.g||[]).forEach(function(g){tg.appendChild(el("span",null,g))});info.appendChild(tg);
    body.querySelectorAll(":scope > .stars, :scope > .epbox, :scope > .fav").forEach(function(n){act.appendChild(n)});
    top.appendChild(close);top.appendChild(box);top.appendChild(info);top.appendChild(act);
    // tela cheia no celular: banner largo no topo (se não houver, a própria capa desfocada) e botões de ação em ícones
    var cine=el("div","mcine");
    if(art)cine.appendChild(art.cloneNode(true));
    var bu=bannerUrl(a);if(bu){var bi=new Image();bi.alt="";bi.className="bn";bi.referrerPolicy="no-referrer";bi.onload=function(){bi.classList.add("on")};
      bi.onerror=function(){var c=cine.firstChild;cine.classList.add("sembn");bi.remove()}; /* sem internet: a capa fica nítida no lugar do banner */bi.src=bu;cine.appendChild(bi)}
    else if(art&&art.tagName==="IMG"){var pc=cine.firstChild;pc.className="pc";cine.classList.add("sembn");upgrade(pc,a)}   // sem banner largo: a própria capa, nítida, ocupa o topo
    top.insertBefore(cine,top.firstChild);
    var IC={later:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',fav:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',seen:'<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',share:'<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="M8.2 10.9l7.6-3.8M8.2 13.1l7.6 3.8"/>'};
    act.querySelectorAll(".fav").forEach(function(b){
      var k=b.hasAttribute("data-watching")?"":b.hasAttribute("data-latermodal")?"later":b.hasAttribute("data-fav")?"fav":b.hasAttribute("data-seenm")?"seen":b.hasAttribute("data-share")?"share":"";
      if(!k){b.classList.add("mcta");return}
      var on=b.classList.contains("on"),long=b.textContent,short={later:on?"Na lista":"Mais tarde",fav:on?"Favoritado":"Favoritar",seen:on?"Assistido":"Já assisti",share:"Compartilhar"}[k];
      b.classList.add("mic");b.textContent="";
      var ic=el("span","ico");ic.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+IC[k]+'</svg>';
      b.appendChild(ic);b.appendChild(el("em","lb",short));b.appendChild(el("em","lg",long))});
    m.insertBefore(top,h);h.remove();
    if(art&&art.tagName==="IMG")upgrade(art,a)}catch(e){}}
function enhanceHero(){
  try{var a=A[FEAT[hi]],im=document.querySelector("#hero .hero-cover img");if(a&&im)upgrade(im,a)}catch(e){}}
var od=window.drawModal,oh=window.drawHero;
if(typeof od==="function")window.drawModal=function(){od.apply(this,arguments);enhanceModal()};
if(typeof oh==="function"){window.drawHero=function(){oh.apply(this,arguments);enhanceHero()};enhanceHero()}
})();

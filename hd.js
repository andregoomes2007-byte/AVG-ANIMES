/* ZANIME - banner em HD direto (endereços prontos em hdmap.js) e pré-carregamento dos próximos. */
(function(){
"use strict";
var M=window.HDMAP||{},loaded={};
function pre(u){if(!u||loaded[u])return;var i=new Image();i.referrerPolicy="no-referrer";i.src=u;loaded[u]=i}
function get(a){return a&&M[a.t]||{b:"",p:""}}
function warm(){try{var c=navigator.connection;if(c&&(c.saveData||/(^|-)2g$/.test(c.effectiveType||"")))return;for(var d=1;d<=2;d++){var a=A[FEAT[(hi+d+FEAT.length)%FEAT.length]],v=get(a);pre(v.b);pre(v.p)}}catch(e){}}
function hd(){
  try{var a=A[FEAT[hi]],h=document.getElementById("hero");if(!a||!h)return;var v=get(a);
    var bg=h.querySelector(".hero-bg img"),cv=h.querySelector(".hero-cover img");
    h.classList.toggle("hd",!!v.b);
    if(v.b&&bg){bg.loading="eager";bg.referrerPolicy="no-referrer";bg.src=v.b}
    if(v.p&&cv){cv.loading="eager";cv.referrerPolicy="no-referrer";cv.src=v.p}
    warm()}catch(e){}}
var oh=window.drawHero;
if(typeof oh==="function"){window.drawHero=function(){oh.apply(this,arguments);hd()};hd()}
})();

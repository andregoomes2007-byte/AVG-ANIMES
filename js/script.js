/* ZANIME: código do site. Os dados ficam em dados.js (carregado antes deste arquivo) e as capas na pasta capas/. */
const LT="Assistir mais tarde";
const tabs=["Todos","Favoritos","Assistidos","Assistindo",LT];
let tab="Todos",query="",favs=new Set(),sortBy="az",fmt="",yr="",lim=60,minr=0,stt="",len="",gsel=[];
try{favs=new Set(JSON.parse(localStorage.getItem("favs")||"[]"))}catch(e){}
let seen=new Set();
try{seen=new Set(JSON.parse(localStorage.getItem("seen")||"[]"))}catch(e){}
const saveSeen=()=>{try{localStorage.setItem("seen",JSON.stringify([...seen]))}catch(e){}};
let watching=new Set(),rate={};
try{watching=new Set(JSON.parse(localStorage.getItem("watching")||"[]"));rate=JSON.parse(localStorage.getItem("rate")||"{}")}catch(e){}
const saveWatch=()=>{try{localStorage.setItem("watching",JSON.stringify([...watching]))}catch(e){}};
// episódio em que você parou: prog[posição]=[episódio, momento]
let prog={};try{prog=JSON.parse(localStorage.getItem("prog")||"{}")}catch(e){}
const saveProg=()=>{try{localStorage.setItem("prog",JSON.stringify(prog))}catch(e){}};
// datas: quando marcou "assistindo" (i) e quando terminou (f); aparecem na Ficha
let datas={};try{datas=JSON.parse(localStorage.getItem("datas")||"{}")}catch(e){}
const saveDatas=()=>{try{localStorage.setItem("datas",JSON.stringify(datas))}catch(e){}};
const hoje=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const dataBR=d=>d.split("-").reverse().join("/");
function terminouEm(i,denovo){if(datas[i]&&(denovo||!datas[i].f)){const d=datas[i],h=d.h||[];if(d.f&&d.f.slice(0,4)!==hoje().slice(0,4))h.push(d.f);datas[i]={i:d.i,f:hoje(),h};saveDatas()}}
// um anime não fica "assistido" e "assistindo" ao mesmo tempo
function comecarAssistir(i){if(seen.has(i)){seen.delete(i);saveSeen()}watching.add(i);dropLater(i);saveWatch();if(!datas[i]){datas[i]={i:hoje()};saveDatas()}}
function terminouDeAssistir(i){if(watching.delete(i))saveWatch();if(prog[i]){delete prog[i];saveProg()}}
// limpeza de dados antigos: quem já está em assistidos não fica em assistindo nem guarda o episódio
(function(){let w=false,p=false;[...watching].forEach(i=>{if(seen.has(i)){watching.delete(i);w=true}});if(w)saveWatch();Object.keys(prog).forEach(k=>{if(seen.has(+k)){delete prog[k];p=true}});if(p)saveProg()})();
const epAtual=i=>(prog[i]&&prog[i][0])||0;
const tempAtual=i=>Math.min((prog[i]&&prog[i][2])||1,tempMax(i));
// temporadas que o catálogo conhece (-1 = não sabemos); só mostramos "de N episódios" quando há uma única temporada conhecida
const tempInfo=i=>{const c=CUR[A[i].t];return c&&typeof c[0]==="number"?c[0]:-1};
const mostraTemp=i=>A[i].f!=="Filme"&&tempInfo(i)!==1&&tempInfo(i)!==0;
const tempMax=i=>tempInfo(i)>1?tempInfo(i):10;
const epTotal=i=>{const n=A[i].ep;return A[i].f!=="Filme"&&tempInfo(i)===1&&typeof n==="number"?n:0};
function setProg(i,ep,temp){const t=epTotal(i);ep=Math.max(0,Math.min(t||9999,ep));temp=Math.max(1,Math.min(tempMax(i),temp||1));if(ep>0||temp>1)prog[i]=[ep,Math.floor(Date.now()/1000),temp];else delete prog[i];saveProg()}
const setEp=(i,n)=>setProg(i,n,tempAtual(i));
const eplTxt=i=>{const e=epAtual(i),t=tempAtual(i);if(!watching.has(i)||(!e&&t<2))return"";return`<span class="epl">${t>1?"T"+t:""}${t>1&&e?" · ":""}${e?"Ep "+e+(epTotal(i)?" de "+epTotal(i):""):""}</span>`}
let later=new Set();
try{later=new Set(JSON.parse(localStorage.getItem("later")||"[]"))}catch(e){}
const saveLater=()=>{try{localStorage.setItem("later",JSON.stringify([...later]))}catch(e){}};
const saveRate=()=>{try{localStorage.setItem("rate",JSON.stringify(rate))}catch(e){}};
const dec=y=>y>=2020?"2020":y>=2010?"2010":y>=2000?"2000":y>=1990?"1990":"1980";
const saveFavs=()=>{try{localStorage.setItem("favs",JSON.stringify([...favs]))}catch(e){}};
const norm=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const $=id=>document.getElementById(id);

const extraOn=()=>!!(minr||stt||len||gsel.length);
function lenOk(a){const n=a.ep;if(a.f==="Filme"||typeof n!=="number"||n<1)return false;return len==="curto"?n<=13:len==="medio"?n>=14&&n<=26:n>=27}
function syncFilters(){const on=!!(extraOn()||fmt||yr);$("clr").hidden=!on;$("gcount").textContent=gsel.length?" ("+gsel.length+")":"";const nf=[minr,stt,len,yr,fmt].filter(Boolean).length+(gsel.length?1:0);$("fcount").textContent=nf?nf:"";$("ftog").classList.toggle("on",nf>0)}
// "Parecidos": o peso principal são os gêneros em comum (gêneros raros valem mais, e gêneros que um tem e o outro não puxam a nota para baixo).
// Estúdio, formato, ano e nota só desempatam entre animes que já têm gêneros parecidos.
const NV=A.filter(a=>!a.hid).length; // total de animes visíveis
const GN={};A.forEach(a=>a.g.forEach(g=>{GN[g]=(GN[g]||0)+1}));
const gw=g=>Math.log(A.length/GN[g]);
function similares(i,n){const a=A[i];
return A.map((b,j)=>{if(j===i||b.hid)return null;let inter=0,uni=0;
for(const g of new Set([...a.g,...b.g])){uni+=gw(g);if(a.g.includes(g)&&b.g.includes(g))inter+=gw(g)}
if(!inter)return null;let s=4*inter/uni;
if(a.s&&b.s===a.s)s+=.3;if(a.f===b.f)s+=.2;
if(a.y&&b.y)s+=Math.max(0,1-Math.abs(a.y-b.y)/20)*.3;
if(a.mr&&b.mr)s+=Math.max(0,1-Math.abs(a.mr-b.mr)/2)*.3+(b.mr-7)*.06;
return{j,s}}).filter(Boolean).sort((x,y)=>y.s-x.s).slice(0,n)}
function similarHtml(i){const r=similares(i,8);
return r.length?`<div class="simgrid">${r.map(({j})=>{const b=A[j];return `<button class="sim" data-open="${j}"><div class="simc">${art(b)}</div><span class="simt">${b.t}</span><span class="sims">${b.y}${b.mr?" · ★ "+b.mr:""}</span></button>`}).join("")}</div>`:`<p class="note">Ainda não encontrei títulos parecidos.</p>`}
function list(){
const q=norm(query.trim());
return A.map((a,i)=>({a,i})).filter(({a,i})=>{
if(a.hid)return false;
if(tab==="Favoritos"&&!favs.has(i))return false;
if(tab==="Assistidos"&&!seen.has(i))return false;
if(fmt&&a.f!==fmt)return false;
if(tab==="Assistindo"&&!watching.has(i))return false;
if(tab===LT&&!later.has(i))return false;
if(yr&&dec(a.y)!==yr)return false;
if(minr&&!(a.mr>=minr))return false;
if(stt&&a.stt!==stt)return false;
if(len&&!lenOk(a))return false;
if(gsel.length&&!gsel.every(g=>a.g.includes(g)))return false;
if(!tabs.includes(tab)&&!a.g.includes(tab))return false;
return !q||norm([a.t,a.s,a.sin,...a.g].join(" ")).includes(q);
});
}
const PAL={"Ação":["#FF5A36","#7A0E2E","#FFD23F"],"Aventura":["#14B8A6","#134E6B","#FFC857"],"Comédia":["#FFD23F","#FF6FAE","#6C5CE7"],"Drama":["#6C63FF","#1B1F5E","#F4A6C0"],"Fantasia":["#A855F7","#312E81","#67E8F9"],"Romance":["#FF8FB1","#B5179E","#FFE5EC"],"Sci-Fi":["#22D3EE","#0B1A4A","#F72585"],"Suspense":["#475569","#0F172A","#F43F5E"],"Terror":["#7F1D1D","#0A0A0F","#E5E7EB"],"Esporte":["#FB923C","#1D4ED8","#FEF3C7"],"Slice of Life":["#86EFAC","#38BDF8","#FDE68A"],"Mecha":["#94A3B8","#1E293B","#FB923C"],"Sobrenatural":["#8B5CF6","#064E3B","#A7F3D0"]};
function hsh(s){let n=2166136261;for(const c of s){n^=c.charCodeAt(0);n=Math.imul(n,16777619)}return n>>>0}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function artSvg(a){
const r=rng(hsh(a.t)),g=a.g[0],p=PAL[g]||PAL["Aventura"],ac=a.g[1]&&PAL[a.g[1]]?PAL[a.g[1]][2]:p[2];
const R=(x,y)=>+(x+r()*(y-x)).toFixed(1),id="g"+hsh(a.t);
const sx=R(80,220),sy=R(80,170),sr=R(34,64);
let s=`<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs><rect width="300" height="400" fill="url(#${id})"/>`;
const sun=`<circle cx="${sx}" cy="${sy}" r="${sr}" fill="${p[2]}" opacity=".9"/>`;
const stars=n=>{let o="";for(let i=0;i<n;i++)o+=`<circle cx="${R(0,300)}" cy="${R(0,260)}" r="${R(.8,2.4)}" fill="#fff" opacity="${R(.4,.9)}"/>`;return o};
switch(g){
case"Ação":for(let i=0;i<20;i++){const t=i/20*6.283;s+=`<path d="M${sx} ${sy}L${sx+Math.cos(t)*500} ${sy+Math.sin(t)*500}L${sx+Math.cos(t+.1)*500} ${sy+Math.sin(t+.1)*500}Z" fill="${p[2]}" opacity=".18"/>`}s+=sun;break;
case"Aventura":s+=sun;for(let k=0;k<3;k++){let d=`M0 400V${R(250,300)}`;for(let x=40;x<=300;x+=R(40,70))d+=`L${x} ${R(200+k*35,270+k*30)}`;s+=`<path d="${d}L300 400Z" fill="${p[1]}" opacity="${.3+k*.25}"/>`}break;
case"Comédia":s+=sun;for(let i=0;i<26;i++){const c=[p[1],ac,"#fff",p[2]][i%4],x=R(0,300),y=R(0,400);s+=i%3?`<circle cx="${x}" cy="${y}" r="${R(5,18)}" fill="${c}" opacity=".75"/>`:`<rect x="${x}" y="${y}" width="${R(10,22)}" height="${R(6,12)}" rx="3" fill="${c}" opacity=".75" transform="rotate(${R(0,180)} ${x} ${y})"/>`}break;
case"Drama":s+=sun;for(let i=0;i<30;i++){const x=R(-20,320),y=R(0,380);s+=`<path d="M${x} ${y}l-14 ${R(30,60)}" stroke="#fff" stroke-width="1.4" opacity=".22"/>`}break;
case"Fantasia":s+=stars(30)+sun;for(let k=0;k<3;k++){const x=R(30,250),h=R(50,110);s+=`<path d="M${x} 400L${x+14} ${400-h}L${x+28} 400Z" fill="${ac}" opacity=".5"/>`}break;
case"Romance":s+=sun;for(let i=0;i<16;i++){const x=R(0,300),y=R(0,400);s+=`<ellipse cx="${x}" cy="${y}" rx="7" ry="14" fill="${i%2?"#fff":p[2]}" opacity="${R(.4,.8)}" transform="rotate(${R(0,180)} ${x} ${y})"/>`}break;
case"Sci-Fi":s+=stars(40)+sun+`<ellipse cx="${sx}" cy="${sy}" rx="${sr*1.7}" ry="${sr*.35}" fill="none" stroke="${ac}" stroke-width="3" transform="rotate(-18 ${sx} ${sy})"/>`;for(let i=1;i<9;i++)s+=`<path d="M0 ${300+i*i*1.8+i*6}H300" stroke="${p[0]}" opacity=".5"/>`;for(let i=-6;i<=6;i++)s+=`<path d="M${150+i*12} 300L${150+i*60} 400" stroke="${p[0]}" opacity=".4"/>`;break;
case"Suspense":for(let y=0;y<400;y+=24)s+=`<rect y="${y}" width="300" height="9" fill="#fff" opacity=".1"/>`;s+=`<circle cx="${sx}" cy="${sy}" r="${sr}" fill="none" stroke="${p[2]}" stroke-width="6"/><circle cx="${sx}" cy="${sy}" r="${sr*.38}" fill="${p[2]}"/>`;break;
case"Terror":s+=sun;for(let i=0;i<14;i++)s+=`<path d="M${R(0,300)} 0V${R(40,200)}" stroke="#B91C1C" stroke-width="${R(2,5)}" opacity=".6"/>`;{let d="M0 400V340";for(let x=0;x<=300;x+=20)d+=`L${x+10} ${R(300,350)}L${x+20} 345`;s+=`<path d="${d}V400Z" fill="#000" opacity=".6"/>`}break;
case"Esporte":for(let i=1;i<6;i++)s+=`<circle cx="${sx}" cy="${sy}" r="${sr+i*22}" fill="none" stroke="${p[2]}" stroke-width="3" opacity="${.5-i*.07}"/>`;s+=sun;for(let i=0;i<3;i++)s+=`<path d="M${-40+i*110} 400L${60+i*110} 220L${90+i*110} 220L${-10+i*110} 400Z" fill="#fff" opacity=".12"/>`;break;
case"Slice of Life":s+=sun;for(let i=0;i<3;i++)s+=`<circle cx="${R(20,280)}" cy="${R(40,200)}" r="${R(14,26)}" fill="#fff" opacity=".55"/>`;for(let k=0;k<2;k++)s+=`<ellipse cx="${R(60,240)}" cy="380" rx="${R(150,210)}" ry="${R(70,110)}" fill="${k?p[0]:ac}" opacity=".55"/>`;break;
case"Mecha":s+=sun;for(let i=0;i<7;i++){const x=R(0,260),y=R(0,340),w=R(30,90),h=R(20,70);s+=`<path d="M${x} ${y}h${w}l${R(8,20)} ${h}h-${w}z" fill="${i%2?p[2]:"#fff"}" opacity=".16"/>`}for(let i=0;i<5;i++)s+=`<path d="M0 ${R(0,400)}H300" stroke="${p[2]}" opacity=".3"/>`;break;
default:s+=sun+stars(14);for(let i=0;i<6;i++)s+=`<path d="M${R(0,300)} 400C${R(0,300)} ${R(200,330)} ${R(0,300)} ${R(100,250)} ${R(0,300)} 0" fill="none" stroke="${i%2?ac:"#fff"}" stroke-width="2.5" opacity=".4"/>`;
}
return s+`<text x="150" y="300" text-anchor="middle" font-family="Dela Gothic One,Zen Maru Gothic,sans-serif" font-size="140" fill="#fff" opacity=".93" stroke="rgba(0,0,0,.25)" stroke-width="6" style="paint-order:stroke">${a.k}</text></svg>`}
const CLK=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;
const EYE=`<svg class="e-on" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg><svg class="e-off" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.9 17.9A10.9 10.9 0 0112 19C5 19 1 12 1 12a18.5 18.5 0 015.1-5.9M9.9 5.1A10.9 10.9 0 0112 5c7 0 11 7 11 7a18.5 18.5 0 01-2.2 3.2M1 1l22 22"/></svg>`;
function epTxt(a){if(a.f==="Filme")return"1 filme";const n=a.ep;return !n?"":typeof n==="number"?`${n} ${n===1?"episódio":"episódios"}`:n}
// capa: 1) arquivo da pasta capas/  2) imagem do MyAnimeList  3) desenho gerado por código
function capaSrc(t){const f=typeof CAPA!=="undefined"&&CAPA[t];return f?"capas/"+f:""}
function art(a){const s=capaSrc(a.t);if(s)return `<img src="${s}" alt="" loading="lazy" decoding="async" data-k="${a.id}">`;return a.img?`<img src="${a.img}" alt="" loading="lazy" referrerpolicy="no-referrer" data-k="${a.id}">`:artSvg(a)}
// se uma imagem não abrir, troca pelo desenho gerado por código
document.addEventListener("error",e=>{const t=e.target;if(!t||t.tagName!=="IMG"||!t.dataset||t.dataset.k===undefined)return;if(t.isConnected)t.outerHTML=artSvg(A[+t.dataset.k])},true);
const cardH=({a,i})=>`<div class="cardw${seen.has(i)?" seen":""}${watching.has(i)?" watching":""}" data-w="${i}"><button class="card" data-i="${i}"><div class="cover">${art(a)}${a.f==="Filme"?"<small>Filme</small>":""}${a.mr?`<em class="mal">★ ${a.mr}</em>`:""}</div><div class="info"><h3>${a.t}</h3>${eplTxt(i)}${rate[i]?`<p class="myr">Sua nota ★ ${String(rate[i]).replace(".",",")}</p>`:""}</div></button><span class="badge">Assistido</span><span class="wbadge">Assistindo</span><button class="eye" data-seen="${i}" aria-pressed="${seen.has(i)}" aria-label="Marcar ${a.t} como assistido" title="Marcar como assistido">${EYE}</button><button class="lbtn${later.has(i)?" on":""}" data-later="${i}" aria-pressed="${later.has(i)}" aria-label="Assistir ${a.t} mais tarde" title="Assistir mais tarde">${CLK}</button></div>`;
function renderTabs(){
drawNav();
const col={Todos:"#FFD23F",Favoritos:"#FF8FB1",Assistidos:"#34D399",Assistindo:"#FBBF24",[LT]:"#60A5FA"},cnt={Favoritos:favs.size,Assistidos:seen.size,Assistindo:watching.size,[LT]:later.size};
// se um gênero foi escolhido na janela de gêneros, ele aparece como mais uma aba selecionada
const all=tabs.includes(tab)?tabs:tabs.concat(tab);
$("tabs").innerHTML=all.map(n=>`<button class="tab" role="tab" aria-selected="${n===tab}" data-t="${n}" style="--c:${col[n]||(PAL[n]?PAL[n][0]:"#FFD23F")}"><i></i>${n}${cnt[n]!==undefined?" ("+cnt[n]+")":""}${!tabs.includes(n)?'<b class="tabx" aria-label="Sair do gênero">×</b>':""}</button>`).join("");
}
function renderGrid(anim){syncFilters();const showF=tab==="Todos"&&!query.trim()&&!fmt&&!yr&&!extraOn();$("feat").hidden=!showF;if(showF)renderRow();$("grid").classList.toggle("anim",!!anim);
const r=list();
$("count").textContent=r.length+(r.length===1?" anime encontrado":" animes encontrados");
if(!r.length){$("grid").innerHTML=`<div class="empty">${tab==="Assistindo"&&!query?"Nenhum anime marcado como assistindo. Abra um anime e toque em Estou assistindo.":tab==="Assistidos"&&!query?"Nenhum anime marcado como assistido. Toque no olhinho de uma capa para marcar.":tab===LT&&!query?"Nada na sua lista de assistir mais tarde. Toque no relógio de uma capa para guardar um anime aqui.":tab==="Favoritos"&&!query?"Você ainda não favoritou nada. Abra um anime e toque em Favoritar.":"Nada encontrado. Tente outro nome ou afrouxe os filtros."}</div>`;return}
const more=n=>n>lim?`<button class="more" data-more>Carregar mais (${n-lim} restantes)</button>`:"";
if(tab==="Todos"&&!query.trim()&&!sortBy&&!fmt&&!yr&&!extraOn()){
const f=r.filter(x=>x.a.sin),o=r.filter(x=>!x.a.sin);
$("grid").innerHTML=`<h2 class="sec">Destaques <small>com sinopse e guia completo</small></h2>`+f.map(cardH).join("")+`<h2 class="sec">Catálogo completo <small>${o.length} animes</small></h2>`+o.slice(0,lim).map(cardH).join("")+more(o.length);
}else{const s=srt(r);$("grid").innerHTML=s.slice(0,lim).map(cardH).join("")+more(s.length)}
}
function syncLater(i){document.querySelectorAll(`[data-later="${i}"]`).forEach(b=>{b.classList.toggle("on",later.has(i));b.setAttribute("aria-pressed",later.has(i))})}
function toggleLater(i){later.has(i)?later.delete(i):later.add(i);saveLater();syncLater(i);renderTabs();if(tab===LT)renderGrid()}
// quem já foi assistido ou está sendo assistido sai da lista de "mais tarde"
function dropLater(i){if(later.delete(i)){saveLater();syncLater(i)}}
function toggleSeen(i){const eraAssistindo=watching.has(i);seen.has(i)?seen.delete(i):seen.add(i);if(seen.has(i)){dropLater(i);terminouDeAssistir(i);terminouEm(i,eraAssistindo)}saveSeen();document.querySelectorAll(`[data-w="${i}"]`).forEach(w=>{w.classList.toggle("seen",seen.has(i));const ey=w.querySelector(".eye");ey.setAttribute("aria-pressed",seen.has(i));ey.classList.remove("pop");void ey.offsetWidth;ey.classList.add("pop")});renderTabs();updateProg();if(eraAssistindo||tab==="Assistidos"||tab===LT||tab==="Assistindo")renderGrid()}
const ROWS=[
["Mais bem avaliados","entre os mais populares",x=>x.a.mr&&x.a.mp&&x.a.mp<4000],
["Para maratonar rápido","séries com até 13 episódios",x=>x.a.f!=="Filme"&&x.a.ep>=1&&x.a.ep<=13&&x.a.mr>=7.7],
["Filmes para uma noite","",x=>x.a.f==="Filme"&&x.a.mr>=7.5],
["Ação e aventura","",x=>x.a.mr>=7.6&&(x.a.g.includes("Ação")||x.a.g.includes("Aventura"))],
["Romance e dia a dia","",x=>x.a.mr>=7.4&&(x.a.g.includes("Romance")||x.a.g.includes("Slice of Life"))],
["Mistério e terror","",x=>x.a.mr>=7.4&&(x.a.g.includes("Suspense")||x.a.g.includes("Terror"))]];
// recomendações: os seus favoritos, notas altas e assistidos viram "sementes"; os animes mais parecidos com elas sobem
// a cada segunda-feira o número da semana muda e, com ele, as recomendações
const semana=()=>{const d=new Date();return Math.floor((Math.floor((d.getTime()-d.getTimezoneOffset()*6e4)/864e5)+3)/7)};
const sorte=(n,s)=>{let h=Math.imul(n+1,2654435761)^Math.imul(s+7,1597334677);h=Math.imul(h^(h>>>15),2246822519);return(h^(h>>>13))>>>0};
const gira=(l,n,s)=>[...l].sort((x,y)=>sorte(x,s)-sorte(y,s)).slice(0,n);
// anda pela lista em blocos: só repete depois de passar por todos
const vez=(l,n,w)=>{const o=gira(l,l.length,0);return o.slice(0,n).map((_,k)=>o[(w*n+k)%o.length])};
function sementes(){const m=new Map(),add=(i,w)=>{if(A[i]&&!A[i].hid)m.set(i,(m.get(i)||0)+w)};
favs.forEach(i=>add(i,2));Object.keys(rate).forEach(k=>{if(rate[k]>=4)add(+k,rate[k]-2)});seen.forEach(i=>add(i,1));watching.forEach(i=>add(i,1));later.forEach(i=>add(i,.5));
return[...m].map(([i,w])=>({i,w})).sort((x,y)=>y.w-x.w)}
function recomendar(){const sem=sementes();if(!sem.length)return null;
const w=semana(),motivo=i=>{const t=A[i].t;return favs.has(i)?`Porque você favoritou ${t}`:seen.has(i)?`Porque você assistiu ${t}`:watching.has(i)?`Porque você está assistindo ${t}`:later.has(i)?`Porque você colocou ${t} na sua lista`:`Porque você deu nota alta a ${t}`},ja=new Set([...favs,...seen,...watching,...later]),pts=new Map(),cache=new Map();
const sim=i=>{if(!cache.has(i))cache.set(i,similares(i,60).filter(x=>!ja.has(x.j)));return cache.get(i)};
vez(sem.map(x=>x.i),10,w).forEach(i=>{const p=sem.find(x=>x.i===i).w;sim(i).forEach(({j,s})=>pts.set(j,(pts.get(j)||0)+s*p))});
const porq=vez(sem.map(x=>x.i),3,w).map(i=>({titulo:motivo(i),items:gira(sim(i).slice(0,36).map(x=>x.j),14,w)}));
const cg={};sem.forEach(({i,w:p})=>A[i].g.forEach(g=>cg[g]=(cg[g]||0)+p));
const tops=Object.keys(cg).sort((x,y)=>cg[y]-cg[x]).slice(0,4);
const generos=vez(tops,2,w).filter((g,k,l)=>l.indexOf(g)===k).map(g=>({nome:g,items:gira(A.map((a,i)=>i).filter(i=>!A[i].hid&&!ja.has(i)&&A[i].mr>=7.2&&A[i].g.includes(g)),18,w)}));
return{geral:gira([...pts].sort((x,y)=>y[1]-x[1]).slice(0,48).map(x=>x[0]),12,w),porq,generos}}
// "Ver todos": cada fileira abre a lista completa já filtrada
const VER={"Continue assistindo":"cont","Mais bem avaliados":"top","Para maratonar rápido":"curtos","Filmes para uma noite":"filmes","Ação e aventura":"acao","Romance e dia a dia":"romance","Mistério e terror":"misterio"};
const rowHtml=(t,sub,items)=>`<section class="rowsec" data-k="${t.replace(/"/g,"&quot;")}"><div class="rowhead"><h2 class="sec">${t}${sub?` <small>${sub}</small>`:""}</h2><div class="rowtools">${VER[t]?`<button type="button" class="verall" data-ver="${VER[t]}" aria-label="Ver todos: ${t}">Ver todos</button>`:""}<div class="rowarr"><button data-rowprev aria-label="Voltar em ${t}">‹</button><button data-rownext aria-label="Avançar em ${t}">›</button></div></div></div><div class="row">${items.map(cardH).join("")}</div></section>`;
// fileiras horizontais (cada anime aparece em uma só); guarda a posição da rolagem ao redesenhar
function renderRow(){const box=$("rows"),old={};box.querySelectorAll(".rowsec").forEach(x=>{old[x.dataset.k]=x.querySelector(".row").scrollLeft});
const all=A.map((a,i)=>({a,i})).filter(x=>!x.a.hid),used=new Set(),out=[],it=l=>l.map(i=>({a:A[i],i}));
const cont=[...watching].filter(i=>!A[i].hid).sort((x,y)=>((prog[y]||[0,0])[1])-((prog[x]||[0,0])[1])).slice(0,18);
if(cont.length){out.push(rowHtml("Continue assistindo","de onde você parou",it(cont)));cont.forEach(i=>used.add(i))}
const rec=recomendar();
if(rec){const g=rec.geral.filter(i=>!used.has(i));if(g.length>=4){out.push(rowHtml("Recomendados para você","com base no que você marcou",it(g)));g.forEach(i=>used.add(i))}
rec.porq.forEach(p=>{const l=p.items.filter(i=>!used.has(i));if(l.length>=4){out.push(rowHtml(p.titulo,"",it(l)));l.forEach(i=>used.add(i))}});
rec.generos.forEach(g=>{const l=g.items.filter(i=>!used.has(i));if(l.length>=4){out.push(rowHtml(`Recomendados de ${g.nome}`,"um dos gêneros que você mais vê",it(l)));l.forEach(i=>used.add(i))}})}
ROWS.forEach(([t,sub,f])=>{const c=all.filter(x=>f(x)&&!used.has(x.i)&&!seen.has(x.i)&&!watching.has(x.i)).sort((x,y)=>y.a.mr-x.a.mr).slice(0,60);
const r=gira(c.map(x=>x.i),18,semana()).map(i=>({a:A[i],i}));r.forEach(x=>used.add(x.i));if(r.length)out.push(rowHtml(t,sub,r))});
box.innerHTML=out.join("");
box.querySelectorAll(".rowsec").forEach(x=>{x.querySelector(".row").scrollLeft=old[x.dataset.k]||0})}
let FEAT=[],hi=0;
const irCatalogo=()=>{const c=$("catalogo");if(c&&c.scrollIntoView)c.scrollIntoView({behavior:"smooth",block:"start"})};
function verTodos(k){
const M={top:{sort:"mal"},curtos:{fmt:"TV",len:"curto",minr:7.5,sort:"mal"},filmes:{fmt:"Filme",minr:7.5,sort:"mal"},acao:{g:["Ação"],minr:7.5,sort:"mal"},romance:{g:["Romance"],minr:7.5,sort:"mal"},misterio:{g:["Suspense"],minr:7.5,sort:"mal"}};
query="";$("q").value="";tab="Todos";minr=0;stt="";len="";yr="";fmt="";gsel=[];sortBy="az";
if(k==="cont")tab="Assistindo";else{const m=M[k];if(!m)return;fmt=m.fmt||"";len=m.len||"";minr=m.minr||0;gsel=m.g||[];sortBy=m.sort}
$("fmt").value=fmt;$("len").value=len;$("minr").value=minr?String(minr):"";$("yr").value="";$("stt").value="";$("sort").value=sortBy;
lim=60;renderTabs();renderGrid(1);drawNav();setTimeout(irCatalogo,60)}
function drawNav(){const mine=["Favoritos","Assistidos","Assistindo",LT].includes(tab);$("nav").innerHTML=[["home","Home"],["TV","Séries"],["Filme","Filmes"],["gen","Gêneros"],["lista","Minha lista"]].map(([k,n])=>`<button data-nav="${k}" class="${(k==="home"&&!fmt&&!mine)||(k==="lista"&&mine)||k===fmt?"on":""}">${n}</button>`).join("");drawBnav(mine)}
function drawBnav(mine){const b=$("bnav");if(!b)return;const ic={"home": "<path d=\"M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z\"/>", "TV": "<rect x=\"3\" y=\"7\" width=\"18\" height=\"13\" rx=\"2\"/><path d=\"M8 3l4 4 4-4\"/>", "Filme": "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><path d=\"M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4M8 3v18M16 3v18\"/>", "gen": "<rect x=\"4\" y=\"4\" width=\"6.5\" height=\"6.5\" rx=\"1.5\"/><rect x=\"13.5\" y=\"4\" width=\"6.5\" height=\"6.5\" rx=\"1.5\"/><rect x=\"4\" y=\"13.5\" width=\"6.5\" height=\"6.5\" rx=\"1.5\"/><rect x=\"13.5\" y=\"13.5\" width=\"6.5\" height=\"6.5\" rx=\"1.5\"/>", "lista": "<path d=\"M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1z\"/><path d=\"M12 7v6M9 10h6\"/>"};b.innerHTML=[["home","Início"],["TV","Séries"],["Filme","Filmes"],["gen","Gêneros"],["lista","Minha lista"]].map(([k,n])=>{const on=mine?k==="lista":(k==="home"&&!fmt)||k===fmt;return `<button type="button" data-bn="${k}" class="${on?"on":""}"${on?' aria-current="page"':""}><svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg><span>${n}</span></button>`}).join("")}
$("bnav").addEventListener("click",e=>{const b=e.target.closest("[data-bn]");if(!b)return;const t=document.querySelector('#nav [data-nav="'+b.dataset.bn+'"]');if(t)t.click()});
addEventListener("focusin",e=>{if(e.target.matches("input,textarea,select"))document.documentElement.classList.add("kb")});addEventListener("focusout",()=>document.documentElement.classList.remove("kb"));
// banner: troca sozinho a cada 5 segundos; o círculo ao lado das setas mostra o tempo e, ao clicar nele, pausa ou retoma.
// O círculo é movido pelo JavaScript (e não por animação do CSS), assim funciona mesmo com "reduzir animações" ligado no aparelho.
const HERO_MS=5000,HERO_LEN=94.25;let heroT=null,heroRaf=0,heroT0=0,heroPaused=false;
function heroSchedule(){
clearTimeout(heroT);cancelAnimationFrame(heroRaf);
const b=document.querySelector("#hero .hero-ring"),f=b&&b.querySelector(".rf");
if(heroPaused){if(f)f.style.strokeDashoffset="0";$("hero").style.setProperty("--hp",1);return}
heroT0=performance.now();heroT=setTimeout(heroTick,HERO_MS);
if(f){f.style.strokeDashoffset=HERO_LEN;$("hero").style.setProperty("--hp",0);const step=()=>{const p=Math.min(1,(performance.now()-heroT0)/HERO_MS);f.style.strokeDashoffset=HERO_LEN*(1-p);$("hero").style.setProperty("--hp",p);if(p<1)heroRaf=requestAnimationFrame(step)};heroRaf=requestAnimationFrame(step)}}
function heroTick(){
if(document.hidden||$("ov").classList.contains("open")){heroSchedule();return}
hi=(hi+1)%FEAT.length;drawHero()}
function drawHero(){const a=A[FEAT[hi]];if(!a)return;{const H=$("hero"),novo=H.dataset.id!==String(a.id);H.dataset.id=a.id;H.dataset.swap=novo?"1":"0"}const tx=a.sin||a.syn||"";
const st=[a.mr?`★ ${a.mr}`:"",epTxt(a),a.mp&&a.mp<=200?`Popularidade #${a.mp}`:""].filter(Boolean);
const th=[0,1,2,3,4].map(k=>(hi+k)%FEAT.length).filter((k,j,r)=>r.indexOf(k)===j).map(k=>`<button class="hero-th${k===hi?" on":""}" data-hi="${k}" aria-label="${A[FEAT[k]].t}">${art(A[FEAT[k]])}</button>`).join("");
$("hero").innerHTML=`<div class="hero-bg">${art(a)}</div><div class="hero-in"><div class="hero-txt"><span class="hero-meta">${a.f==="Filme"?"Filme":"Série"} · ${a.g[0]} · ${a.y}</span><h2>${a.t}</h2><div class="hgen">${a.g.map(x=>`<span>${x}</span>`).join("")}</div><p>${tx.length>230?tx.slice(0,230).replace(/\s\S*$/,"")+"…":tx}</p><div class="hero-st">${st.map(x=>`<span>${x}</span>`).join("")}</div><div class="hero-btns"><button class="hbtn" data-hero="${a.id}">Ver detalhes</button><button class="hbtn ghost" data-herow="${a.id}">${watching.has(a.id)?"✓ Assistindo":"+ Assistindo"}</button></div></div><div class="hero-cover">${art(a)}</div></div><div class="hero-bot"><span class="hero-lbl">Em alta</span><div class="hero-btns hero-btns2"><button class="hbtn" data-hero="${a.id}">Ver detalhes</button><button class="hbtn ghost" data-herow="${a.id}">${watching.has(a.id)?"✓ Assistindo":"+ Assistindo"}</button></div><div class="hero-ths">${th}</div><div class="hero-arr"><span class="hero-ring" aria-hidden="true"><svg viewBox="0 0 36 36"><circle class="rb" cx="18" cy="18" r="15"/><circle class="rf" cx="18" cy="18" r="15"/></svg></span><button data-heroprev aria-label="Anterior">‹</button><button class="on" data-heronext aria-label="Próximo">›</button></div></div>`;heroSchedule()}
function srt(r){const s=sortBy;if(s==="az")r.sort((x,y)=>x.a.t.localeCompare(y.a.t,"pt"));else if(s==="new")r.sort((x,y)=>y.a.y-x.a.y);else if(s==="old")r.sort((x,y)=>x.a.y-y.a.y);else if(s==="mal")r.sort((x,y)=>(y.a.mr||0)-(x.a.mr||0));else if(s==="rate")r.sort((x,y)=>(rate[y.i]||0)-(rate[x.i]||0));else if(s==="unseen")r.sort((x,y)=>seen.has(x.i)-seen.has(y.i));else r.sort((x,y)=>!!y.a.sin-!!x.a.sin);return r}
function updateProg(){const pc=Math.round(seen.size/NV*100);$("bar").style.width=pc+"%";$("ptxt").textContent=`${seen.size} de ${NV} assistidos (${pc}%)`}
let cur=null,mtab="sinopse";
function openModal(i){cur=i;mtab="sinopse";drawModal();$("ov").classList.add("open");$("modal").querySelector(".close").focus()}
function hashAnime(i){try{history.replaceState(null,"",location.pathname+location.search+(i===null?"":"#a="+i))}catch(e){}}
function compartilhar(i,btn){const url=location.href.split("#")[0]+"#a="+i;
const ok=()=>{btn.textContent="Link copiado!";setTimeout(()=>{if(btn.isConnected)btn.textContent="Compartilhar"},2200)};
if(navigator.share&&matchMedia("(pointer:coarse)").matches){navigator.share({title:A[i].t+" - ANIMES Z",url}).catch(()=>{});return}
if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(url).then(ok,()=>prompt("Copie o link:",url));else prompt("Copie o link:",url)}
function drawModal(){
hashAnime(cur);
const a=A[cur],on=favs.has(cur),tot=epTotal(cur),ne=epAtual(cur),te=tempAtual(cur);
const stepper=watching.has(cur)&&!seen.has(cur)&&a.f!=="Filme"?`<div class="epbox">${mostraTemp(cur)?`<label class="ep-g"><span>Temporada</span><select data-ts aria-label="Temporada">${Array.from({length:tempMax(cur)},(_,k)=>`<option value="${k+1}"${k+1===te?" selected":""}>${k+1}</option>`).join("")}</select></label>`:""}<div class="ep-g"><span>Episódio</span><button type="button" data-epm aria-label="Voltar um episódio"${ne?"":" disabled"}>−</button><input type="number" class="ep-in" data-epi min="0" max="${tot||999}" inputmode="numeric" placeholder="—" value="${ne||""}" aria-label="Episódio atual"><button type="button" data-epp aria-label="Avançar um episódio"${tot&&ne>=tot?" disabled":""}>+</button>${tot?`<small>de ${tot}</small>`:""}</div>${tot&&ne>=tot?`<button type="button" class="lnk" data-epdone>Terminei: marcar como assistido</button>`:""}</div>`:"";
const mal=`https://myanimelist.net/search/all?q=${encodeURIComponent(a.t)}`;
const tags=`<div class="tags">${a.g.map(g=>`<span>${g}</span>`).join("")}</div>`;
const rows=[["Ano",a.y],["Estúdio",a.s],["Episódios",epTxt(a)],["Temporadas",a.se?`${a.se} ${a.se===1?"temporada":"temporadas"}`:""],["Situação",a.stt||""],["Duração por episódio",a.du||""],["Formato",a.f],["Nota no MyAnimeList",a.mr?"★ "+a.mr:""],["Ranking no MAL",a.mk?"#"+a.mk:""],["Popularidade",a.mp?"#"+a.mp:""]].filter(r=>r[1]);
const dt=datas[cur];
if(dt){rows.push(["Começou em",dataBR(dt.i)]);if(dt.f&&seen.has(cur))rows.push(["Terminou em",`${dataBR(dt.f)}<br><button type="button" class="rever" data-rever>rever do zero</button>`])}
const body={
sinopse:a.sin?`${tags}<p>${a.sin}</p><p><b>Clima:</b> ${a.vibe}</p>`:a.syn?`${tags}<p>${a.syn}</p>${a.tr?"":`<a class="btnlink" href="https://translate.google.com/?sl=en&tl=pt&op=translate&text=${encodeURIComponent(a.syn.replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">"))}" target="_blank" rel="noopener">Traduzir para português</a>`}`:`${tags}<p>Este título ainda não tem sinopse escrita aqui. <a href="${mal}" target="_blank" rel="noopener" style="color:var(--accent)">Ver sinopse no MyAnimeList</a></p>`,
similar:mtab==="similar"?similarHtml(cur):"",
ficha:`<dl>${rows.map(r=>`<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join("")}</dl>`
}[mtab];
const mt=[["sinopse","Sinopse"],["similar","Parecidos"],["ficha","Ficha"]];
$("modal").innerHTML=`<div class="mhead">${art(a)}<button class="close" aria-label="Fechar">×</button><h2 id="mt">${a.t}</h2></div><div class="mbody"><div class="mtabs" role="tablist">${mt.map(([k,n])=>`<button class="mtab" role="tab" aria-selected="${k===mtab}" data-m="${k}">${n}</button>`).join("")}</div>${body}${[1,2,3,4,5].length?`<div class="stars" role="group" aria-label="Sua nota">${[1,2,3,4,5].map(n=>`<button class="star${(rate[cur]||0)>=n?" on":rate[cur]===n-.5?" half":""}" data-star="${n}" aria-label="${n} estrelas; toque de novo para ${String(n-.5).replace(".",",")}">★</button>`).join("")}</div>`:""}${stepper}<button class="fav ${watching.has(cur)?"on":""}" data-watching>${watching.has(cur)?"Assistindo agora":"Estou assistindo"}</button> <button class="fav ${later.has(cur)?"on":""}" data-latermodal aria-pressed="${later.has(cur)}">${later.has(cur)?"Na lista para depois":"Assistir mais tarde"}</button> <button class="fav seenb ${seen.has(cur)?"on":""}" data-seenm aria-pressed="${seen.has(cur)}">${seen.has(cur)?"Assistido":"Marcar como assistido"}</button> <button class="fav ${on?"on":""}" data-fav aria-pressed="${on}">${on?"Favoritado":"Favoritar"}</button> <button class="fav" data-share>Compartilhar</button></div>`;
}
function closeModal(){$("ov").classList.remove("open");hashAnime(null)}

let _qt;$("q").addEventListener("input",e=>{const antes=query.trim();query=e.target.value;lim=60;clearTimeout(_qt);_qt=setTimeout(()=>renderGrid(1),140);if(!antes&&query.trim()&&scrollY>40)scrollTo({top:0,behavior:"smooth"})});
$("brand").onclick=()=>{document.querySelector('[data-nav="home"]').click();scrollTo({top:0,behavior:"smooth"})};
$("tabs").addEventListener("click",e=>{const b=e.target.closest("[data-t]");if(!b)return;tab=e.target.closest(".tabx")?"Todos":b.dataset.t;lim=60;renderTabs();renderGrid(1)});
$("grid").addEventListener("click",e=>{if(e.target.closest("[data-more]")){lim+=60;renderGrid(0);return}const s=e.target.closest("[data-seen]");if(s)return toggleSeen(+s.dataset.seen);const lb=e.target.closest("[data-later]");if(lb)return toggleLater(+lb.dataset.later);const c=e.target.closest("[data-i]");if(c)openModal(+c.dataset.i)});
$("ov").addEventListener("click",e=>{
if(e.target===$("ov")||e.target.closest(".close"))return closeModal();
const so=e.target.closest("[data-open]");if(so){cur=+so.dataset.open;mtab="similar";drawModal();$("ov").scrollTop=0;$("modal").scrollTop=0;return}
const m=e.target.closest("[data-m]");if(m){mtab=m.dataset.m;drawModal();return}
const st=e.target.closest("[data-star]");if(st){const n=+st.dataset.star;rate[cur]===n?rate[cur]=n-.5:rate[cur]===n-.5?delete rate[cur]:rate[cur]=n;saveRate();drawModal();renderGrid();return}
if(e.target.closest("[data-epp]")){setEp(cur,epAtual(cur)+1);drawModal();renderGrid();return}
if(e.target.closest("[data-epm]")){setEp(cur,epAtual(cur)-1);drawModal();renderGrid();return}
if(e.target.closest("[data-rever]")){const d=datas[cur]||{};datas[cur]={i:hoje(),h:(d.h||[]).concat(d.f||[])};saveDatas();if(prog[cur]){delete prog[cur];saveProg()}comecarAssistir(cur);drawModal();renderTabs();renderGrid();updateProg();return}
if(e.target.closest("[data-epdone]")){terminouEm(cur,true);watching.delete(cur);saveWatch();if(!seen.has(cur))toggleSeen(cur);drawModal();renderTabs();renderGrid();return}
const sh=e.target.closest("[data-share]");if(sh){compartilhar(cur,sh);return}
if(e.target.closest("[data-latermodal]")){toggleLater(cur);drawModal();return}
if(e.target.closest("[data-watching]")){if(watching.has(cur)){watching.delete(cur);saveWatch()}else comecarAssistir(cur);drawModal();renderTabs();renderGrid();updateProg();return}
if(e.target.closest("[data-seenm]")){toggleSeen(cur);drawModal();return}
if(e.target.closest("[data-fav]")){favs.has(cur)?favs.delete(cur):favs.add(cur);saveFavs();drawModal();renderTabs();renderGrid()}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal()});
if($("ns"))$("ns").textContent=NV;
$("sort").onchange=e=>{sortBy=e.target.value;lim=60;renderGrid(1)};
$("fmt").onchange=e=>{fmt=e.target.value;lim=60;renderGrid(1);drawNav()};
$("yr").onchange=e=>{yr=e.target.value;lim=60;renderGrid(1)};
$("minr").onchange=e=>{minr=+e.target.value||0;lim=60;renderGrid(1)};
$("stt").onchange=e=>{stt=e.target.value;lim=60;renderGrid(1)};
$("len").onchange=e=>{len=e.target.value;lim=60;renderGrid(1)};
$("clr").onclick=()=>{minr=0;stt="";len="";gsel=[];fmt="";yr="";["minr","stt","len","fmt","yr"].forEach(k=>{$(k).value=""});lim=60;renderGrid(1);drawNav()};
const setTheme=t=>{document.documentElement.dataset.theme=t;$("th").checked=t==="light";try{localStorage.setItem("theme",t)}catch(e){}};
$("th").onchange=()=>setTheme($("th").checked?"light":"dark");
let th0="dark";try{th0=localStorage.getItem("theme")||"dark"}catch(e){}setTheme(th0);

if(typeof window!=="undefined"){window.addEventListener("scroll",()=>$("up").classList.toggle("show",window.scrollY>700),{passive:true});$("up").onclick=()=>window.scrollTo({top:0,behavior:"smooth"})}
$("rnd").onclick=()=>{const r=list(),p=r.filter(x=>!seen.has(x.i)),c=p.length?p:r;if(c.length)openModal(c[Math.floor(Math.random()*c.length)].i)};
FEAT=A.filter(a=>(a.sin||a.featon)&&!a.hid&&!a.nofeat).map(a=>a.id);hi=Math.floor(Math.random()*FEAT.length);drawHero();drawNav();
$("hero").addEventListener("click",e=>{const g=e.target.closest("[data-hero]");if(g)return openModal(+g.dataset.hero);const w=e.target.closest("[data-herow]");if(w){const i=+w.dataset.herow;if(watching.has(i)){watching.delete(i);saveWatch()}else comecarAssistir(i);drawHero();renderTabs();updateProg();renderGrid();renderTabs();renderGrid();return}const t=e.target.closest("[data-hi]");if(t){hi=+t.dataset.hi;drawHero();return}if(e.target.closest("[data-heronext]")){hi=(hi+1)%FEAT.length;drawHero()}else if(e.target.closest("[data-heroprev]")){hi=(hi-1+FEAT.length)%FEAT.length;drawHero()}});
$("nav").addEventListener("click",e=>{const b=e.target.closest("[data-nav]");if(!b)return;const v=b.dataset.nav;if(v==="gen"){if($("tabs").scrollIntoView)$("tabs").scrollIntoView({behavior:"smooth",block:"center"});return}if(v==="lista"){query="";$("q").value="";tab="Favoritos";lim=60;renderTabs();renderGrid(1);drawNav();setTimeout(irCatalogo,60);return}if(v==="home"){query="";$("q").value="";minr=0;stt="";len="";gsel=[];yr="";sortBy="az";["minr","stt","len","yr"].forEach(k=>{$(k).value=""});$("sort").value="az"}fmt=v==="home"?"":v;$("fmt").value=fmt;tab="Todos";lim=60;renderTabs();renderGrid(1);drawNav();if(v==="home")scrollTo({top:0,behavior:"smooth"})});
$("rows").addEventListener("click",e=>{const vv=e.target.closest("[data-ver]");if(vv){verTodos(vv.dataset.ver);return}
const ar=e.target.closest("[data-rowprev],[data-rownext]");if(ar){const r=ar.closest(".rowsec").querySelector(".row");r.scrollBy({left:(ar.hasAttribute("data-rownext")?1:-1)*r.clientWidth*.85,behavior:"smooth"});return}const s=e.target.closest("[data-seen]");if(s)return toggleSeen(+s.dataset.seen);const lb=e.target.closest("[data-later]");if(lb)return toggleLater(+lb.dataset.later);const c=e.target.closest("[data-i]");if(c)openModal(+c.dataset.i)});
// temporada (lista) e episódio (campo): mudam o ponto em que você parou
$("ov").addEventListener("change",e=>{
if(e.target.matches("[data-ts]")){setProg(cur,0,+e.target.value);drawModal();renderGrid()}
else if(e.target.matches("[data-epi]")){setEp(cur,parseInt(e.target.value,10)||0);drawModal();renderGrid()}});
// entrada suave dos cards quando aparecem na tela (desligada para quem prefere menos movimento)
const revela=(()=>{if(!("IntersectionObserver"in window)||matchMedia("(prefers-reduced-motion:reduce)").matches)return()=>{};
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{rootMargin:"0px 0px -6% 0px"});
return()=>{document.querySelectorAll(".cardw:not(.rv)").forEach((c,i)=>{c.style.setProperty("--d",(i%6)*45+"ms");c.classList.add("rv");io.observe(c)})}})();
(function(){const g=renderGrid,r=renderRow;renderGrid=function(){const x=g.apply(this,arguments);revela();return x};renderRow=function(){const x=r.apply(this,arguments);revela();return x}})();
renderTabs();renderGrid();updateProg();
// link direto para um anime: ...#a=123 abre a janela dele
function linkAnime(){const m=/^#a=(\d+)$/.exec(location.hash);return m&&A[+m[1]]&&!A[+m[1]].hid?+m[1]:null}
(function(){const i=linkAnime();if(i!==null)openModal(i)})();
window.addEventListener("hashchange",()=>{const i=linkAnime();if(i!==null){if(cur!==i||!$("ov").classList.contains("open")){cur=i;mtab="sinopse";drawModal();$("ov").classList.add("open")}}else if(!location.hash)$("ov").classList.remove("open")});

// botão "Filtros": abre e fecha o painel de filtros
$("ftog").addEventListener("click",()=>{const p=$("fpanel"),c=p.classList.toggle("closed");$("ftog").setAttribute("aria-expanded",String(!c))});

// layout: "celular" (padrão, 4 capas por linha) ou "PC" (a página inteira como no computador, só em telas pequenas)
(function(){const b=$("lay");if(!b)return;
if(!matchMedia("(pointer:coarse)").matches)return; // computador (mouse): o botão nem aparece
const vp=document.querySelector('meta[name=viewport]'),isPc=()=>{try{return localStorage.getItem("layout")==="pc"}catch(e){return false}};
function draw(){const pc=isPc();b.hidden=false;b.textContent=pc?"Modo celular":"Modo PC";b.setAttribute("aria-pressed",String(pc));b.title=pc?"Voltar ao layout do celular":"Ver o site como no computador";
vp.content=pc?"width=1100, viewport-fit=cover":"width=device-width, initial-scale=1, viewport-fit=cover"}
b.addEventListener("click",()=>{try{localStorage.setItem("layout",isPc()?"mobile":"pc")}catch(e){}draw()});
draw()})();

/* card "pré-selecionado" ao encostar o dedo (no mouse isso é feito pelo :hover no CSS) */
(function(){let cur=null,tm=0;const off=()=>{clearTimeout(tm);if(cur){cur.classList.remove("sel");cur=null}};
document.addEventListener("pointerdown",e=>{if(e.pointerType==="mouse")return;const w=e.target.closest&&e.target.closest(".cardw");if(!w||e.target.closest(".eye,.lbtn")){off();return}off();cur=w;w.classList.add("sel")},{passive:true});
const soltar=()=>{clearTimeout(tm);tm=setTimeout(off,450)};
document.addEventListener("pointerup",soltar,{passive:true});
document.addEventListener("pointercancel",off,{passive:true});
document.addEventListener("scroll",off,{passive:true,capture:true});
})();

/* engrenagem: janelinha de configurações gerais (tema e layout) */
(function(){const b=$("cfg"),p=$("cfgp");if(!b||!p)return;
const fecha=()=>{p.hidden=true;b.setAttribute("aria-expanded","false")};
b.addEventListener("click",()=>{const abrir=p.hidden;p.hidden=!abrir;b.setAttribute("aria-expanded",String(abrir))});
document.addEventListener("click",e=>{if(!p.hidden&&!p.contains(e.target)&&!b.contains(e.target))fecha()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!p.hidden){fecha();b.focus()}});
addEventListener("scroll",()=>{if(!p.hidden)fecha()},{passive:true})})();

/* carregamento elegante: capas aparecem com fade; enquanto isso, um bloco animado (esqueleto) ocupa o lugar */
(function(){const R=document.documentElement,ok=e=>{const i=e.target;if(i&&i.tagName==="IMG")i.classList.add("ld")};
document.addEventListener("load",ok,true);document.addEventListener("error",ok,true);
document.querySelectorAll("img").forEach(i=>{if(i.complete)i.classList.add("ld")});R.classList.add("fx")})();

// celular: deslizar o dedo no carrossel troca de anime
{let x0=null,y0=0;
$("hero").addEventListener("touchstart",e=>{x0=e.touches.length===1&&!e.target.closest(".hero-ths")?e.touches[0].clientX:null;y0=x0===null?0:e.touches[0].clientY},{passive:true});
$("hero").addEventListener("touchend",e=>{if(x0===null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*1.5)return;const b=$("hero").querySelector(dx<0?"[data-heronext]":"[data-heroprev]");if(b)b.click()},{passive:true});}

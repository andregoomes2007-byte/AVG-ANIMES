#!/usr/bin/env node
/*
  ATUALIZAÇÃO SEMANAL DOS DADOS DOS ANIMES (Animes Z)

  O que faz: consulta a API Jikan (que espelha o MyAnimeList) e atualiza, no dados.js,
  só a SITUAÇÃO (em exibição / finalizado / ainda não estreou) e o NÚMERO DE EPISÓDIOS.
  Também preenche os animes que ainda estão sem dados (os sem bloco META).

  O que NUNCA faz: não muda a ordem dos animes (seus favoritos dependem dela), não mexe em
  sinopses, notas, traduções nem nos animes que você ajustou à mão no bloco CUR
  (exceto séries de 1 temporada com número fechado de episódios).

  Uso:   node scripts/atualizar-dados.mjs            -> só simula e mostra o relatório
         node scripts/atualizar-dados.mjs --apply    -> grava as mudanças
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = process.env.RAIZ_SITE || path.join(path.dirname(fileURLToPath(import.meta.url)), '..');   // o script fica em scripts/, a raiz do site é a pasta de cima
const ARQ_DADOS = path.join(RAIZ, 'dados', 'dados.js');
const ARQ_INDEX = path.join(RAIZ, 'index.html');
const ARQ_CACHE = path.join(RAIZ, 'dados', 'mal-ids.json');
const ARQ_REL = path.join(RAIZ, 'dados', 'relatorio-semanal.md');
const APLICAR = process.argv.includes('--apply');
const LIMITE = Number((process.argv.find(a => a.startsWith('--limite=')) || '').split('=')[1]) || Infinity;
const MAX_MUDANCAS = Number(process.env.MAX_MUDANCAS || 60);   // trava de segurança
const BASE = process.env.JIKAN_BASE || 'https://api.tenrai.org/v1';
const ESPERA = Number(process.env.DELAY_MS ?? 1100);           // a Jikan aceita ~60 pedidos por minuto
const SIT = { 'Finished Airing': 'F', 'Currently Airing': 'A', 'Not yet aired': 'N' };
const SIT_TXT = { F: 'Finalizado', A: 'Em exibição', N: 'Ainda não estreou' };

const dormir = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);

/* ---------- acesso à API (com tentativas, limite de tempo e desistência rápida) ---------- */
let pedidos = 0, falhas = 0, seguidas = 0;
function desistir(msg) {
  falhas++; seguidas++;
  if (seguidas >= 8) throw new Error('API_FORA: a API não está respondendo (' + msg + ')');
  throw new Error(msg);
}
async function jikan(rota) {
  for (let t = 1; t <= 4; t++) {
    if (ESPERA) await dormir(ESPERA);
    pedidos++;
    let r;
    try { r = await fetch(BASE + rota, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) }); }
    catch (e) { if (t === 4) desistir('sem resposta em ' + rota); await dormir(ESPERA ? 2000 * t : 0); continue; }
    if (r.status === 404) { seguidas = 0; return null; }
    if (r.status === 429 || r.status >= 500) {
      if (t === 4) desistir('HTTP ' + r.status + ' em ' + rota);
      await dormir(ESPERA ? 3000 * t : 0); continue;
    }
    if (!r.ok) desistir('HTTP ' + r.status + ' em ' + rota);
    seguidas = 0;
    return await r.json();
  }
  return null;
}

/* ---------- ler o dados.js ---------- */
const fonte = fs.readFileSync(ARQ_DADOS, 'utf8');
const { A, META, CUR, TR } = new Function(fonte + ';return {A,META,CUR,TR}')();
const nA = A.length;

/* ---------- identificação dos animes no MyAnimeList ---------- */
const norm = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const chaveImg = u => ((String(u || '').match(/images\/anime\/(\d+\/\d+)/) || [])[1]) || '';
const anoDe = c => c.year || (c.aired && c.aired.prop && c.aired.prop.from && c.aired.prop.from.year) || 0;
const imgsDe = c => ['image_url', 'large_image_url', 'small_image_url'].map(k => chaveImg(c.images && c.images.jpg && c.images.jpg[k])).filter(Boolean);
const nomesDe = c => [c.title, c.title_english, ...(c.titles || []).map(t => t.title)].filter(Boolean).map(norm);

let cache = {};
try { cache = JSON.parse(fs.readFileSync(ARQ_CACHE, 'utf8')); } catch { cache = {}; }
const hoje = new Date().toISOString().slice(0, 10);

function escolher(a, cands) {
  const m = META[a.t], ik = m && chaveImg(m.i);
  if (ik) { const c = cands.find(c => imgsDe(c).includes(ik)); if (c) return { c, como: 'imagem' }; }
  const tipoOk = c => a.f === 'Filme' ? c.type === 'Movie' : ['TV', 'ONA', 'OVA', 'Special', 'TV Special'].includes(c.type);
  const nome = norm(a.t.replace(/\s*\(\d{4}\)\s*$/, ''));
  const ok = cands.filter(c => tipoOk(c) && Math.abs(anoDe(c) - a.y) <= 1 && nomesDe(c).includes(nome));
  if (ok.length === 1) return { c: ok[0], como: 'titulo' };
  return { c: null, motivo: ok.length > 1 ? 'mais de um candidato igual' : 'nenhum candidato confiável' };
}
async function identificar(a) {
  const ent = cache[a.t];
  if (ent && ent.id) { const r = await jikan('/anime/' + ent.id); if (r && r.data) return { dados: r.data, como: ent.como, id: ent.id }; delete cache[a.t]; }
  if (ent && ent.id === null && ent.em && (Date.parse(hoje) - Date.parse(ent.em)) < 28 * 864e5) return { pular: ent.motivo };
  const consultas = [a.t, a.t.replace(/\s*\(\d{4}\)\s*$/, '').replace(/[:!?]/g, ' ')];
  let motivo = 'nenhum candidato confiável';
  for (const q of [...new Set(consultas)]) {
    const r = await jikan('/anime?limit=10&q=' + encodeURIComponent(q));
    const cands = (r && r.data) || [];
    const e = escolher(a, cands);
    if (e.c) { cache[a.t] = { id: e.c.mal_id, como: e.como, em: hoje }; return { dados: e.c, como: e.como, id: e.c.mal_id }; }
    motivo = e.motivo;
  }
  cache[a.t] = { id: null, motivo, em: hoje };
  return { pular: motivo };
}

/* ---------- decidir o que mudar ---------- */
const mudancas = [], conferir = [], novos = [], ignorados = { curado: 0, semMudanca: 0, naoEncontrado: 0 };
const ops = [];
const duracao = s => {
  if (!s || /unknown/i.test(s)) return '';
  const ep = /per ep/i.test(s);
  const x = s.replace(/\s*per ep\.?/i, '').trim().replace(/(\d+)\s*hr\.?/i, '$1h').replace(/\s*min\.?/i, ' min');
  return ep ? x + '/ep' : x;
};
const limpa = s => String(s || '').replace(/\s*\[Written by MAL Rewrite\]\s*/g, '').trim();

function novaEntrada(c, a) {
  const e = c.type === 'Movie' || a.f === 'Filme' ? 1 : (typeof c.episodes === 'number' ? c.episodes : 0);
  return {
    i: (c.images && c.images.jpg && c.images.jpg.image_url) || '', r: c.score || 0, k: c.rank || 0, p: c.popularity || 0,
    s: (c.studios || []).map(s => s.name).join(' e '), e, d: duracao(c.duration), y: limpa(c.synopsis), st: SIT[c.status] || ''
  };
}

async function processar(a) {
  const id = await identificar(a);
  if (id.pular) { ignorados.naoEncontrado++; if (!META[a.t]) conferir.push({ t: a.t, motivo: 'sem dados e ' + id.pular }); return; }
  const c = id.dados, m = META[a.t], cur = CUR[a.t];
  if (!m) {   // anime sem dados: criar a ficha completa (só se a identificação foi confiável)
    ops.push({ k: 'novo', t: a.t, entrada: novaEntrada(c, a) });
    novos.push({ t: a.t, como: id.como, mal: id.id });
    return;
  }
  if (cur && !(cur[0] === 1 && typeof cur[1] === 'number')) { ignorados.curado++; return; }  // ajustado à mão: não mexe
  const st = SIT[c.status], filme = a.f === 'Filme' || c.type === 'Movie';
  const ep = !filme && typeof c.episodes === 'number' && c.episodes > 0 ? c.episodes : null;
  const campos = [];
  if (st && st !== m.st) campos.push(['st', m.st, st]);
  if (ep !== null && ep !== m.e) {
    if (m.e && ep < m.e) conferir.push({ t: a.t, motivo: `a API diz ${ep} episódios, o site tem ${m.e} (não alterei, queda)` });
    else campos.push(['e', m.e, ep]);
  }
  for (const [campo, antes, depois] of campos) { ops.push({ k: 'meta', t: a.t, campo, valor: depois }); mudancas.push({ t: a.t, campo: campo === 'st' ? 'situação' : 'episódios', antes: campo === 'st' ? SIT_TXT[antes] : antes, depois: campo === 'st' ? SIT_TXT[depois] : depois }); }
  if (cur) {  // série de 1 temporada com número fechado: acompanha o META
    const novoEp = ep !== null && ep > cur[1] ? ep : cur[1], novoSt = st ? SIT_TXT[st] : cur[2];
    if (novoEp !== cur[1] || novoSt !== cur[2]) ops.push({ k: 'cur', t: a.t, valor: [1, novoEp, novoSt] });
  }
  if (!campos.length && !(cur && ops.some(o => o.t === a.t))) ignorados.semMudanca++;
}

/* ---------- editar o texto do dados.js sem mexer no resto ---------- */
function fimValor(s, i) {
  const abre = s[i], fecha = abre === '{' ? '}' : ']'; let d = 0, str = false;
  for (let j = i; j < s.length; j++) {
    const ch = s[j];
    if (str) { if (ch === '\\') j++; else if (ch === '"') str = false; continue; }
    if (ch === '"') str = true; else if (ch === '{' || ch === '[') d++; else if (ch === '}' || ch === ']') { d--; if (d === 0) return j + 1; }
  }
  throw new Error('bloco não fechado');
}
function bloco(s, nome) {
  const ini = s.indexOf('const ' + nome + '='); if (ini < 0) throw new Error('não achei ' + nome);
  const abre = ini + ('const ' + nome + '=').length; return [abre, fimValor(s, abre)];
}
function entrada(s, nome, chave) {
  const [b0, b1] = bloco(s, nome), n = JSON.stringify(chave); let pos = b0;
  while ((pos = s.indexOf(n, pos)) >= 0 && pos < b1) {
    const antes = s.slice(b0, pos).trimEnd().slice(-1), depois = s.slice(pos + n.length).trimStart()[0];
    if (s[pos - 1] !== '\\' && (antes === '{' || antes === ',') && depois === ':') {
      let v = pos + n.length; while (s[v] !== ':') v++; v++; while (/\s/.test(s[v])) v++;
      return [v, fimValor(s, v)];
    }
    pos += n.length;
  }
  throw new Error('entrada não encontrada: ' + chave);
}
function aplicar(s, ops) {
  for (const o of ops) {
    if (o.k === 'meta') {
      const [v0, v1] = entrada(s, 'META', o.t), txt = s.slice(v0, v1);
      const re = o.campo === 'e' ? /"e":\s*\d+/ : /"st":\s*"[A-Z]?"/;
      if (!re.test(txt)) throw new Error('campo ' + o.campo + ' não achado em ' + o.t);
      s = s.slice(0, v0) + txt.replace(re, o.campo === 'e' ? `"e":${o.valor}` : `"st":"${o.valor}"`) + s.slice(v1);
    } else if (o.k === 'cur') {
      const [v0, v1] = entrada(s, 'CUR', o.t);
      s = s.slice(0, v0) + `[${o.valor[0]}, ${o.valor[1]}, ${JSON.stringify(o.valor[2])}]` + s.slice(v1);
    } else if (o.k === 'novo') {
      const [, b1] = bloco(s, 'META');
      s = s.slice(0, b1 - 1) + ',' + JSON.stringify(o.t) + ':' + JSON.stringify(o.entrada) + s.slice(b1 - 1);
    }
  }
  return s;
}
function esperado() {
  const M = JSON.parse(JSON.stringify(META)), C = JSON.parse(JSON.stringify(CUR));
  for (const o of ops) {
    if (o.k === 'meta') M[o.t][o.campo] = o.valor; else if (o.k === 'cur') C[o.t] = o.valor; else M[o.t] = TR[o.t] ? { ...o.entrada, y: TR[o.t] } : o.entrada;   // ao abrir o arquivo, a sinopse em português substitui a original
  }
  return { M, C };
}

/* ---------- execução ---------- */
log(`${APLICAR ? 'MODO GRAVAR' : 'MODO SIMULAÇÃO'} | ${nA} animes | ${BASE}`);
let tentados = 0;
for (const a of A) {
  if (tentados >= LIMITE) break; tentados++;
  try { await processar(a); } catch (e) {
    if (/^API_FORA/.test(e.message)) { console.error('ABORTADO: ' + e.message + '. Nada foi alterado.'); process.exit(1); }
    conferir.push({ t: a.t, motivo: 'erro ao consultar: ' + e.message });
  }
  if (tentados % 50 === 0) log(`  ${tentados}/${Math.min(nA, LIMITE)} verificados...`);
}

/* travas de segurança */
const erros = conferir.filter(c => /erro ao consultar/.test(c.motivo)).length;
if (erros > Math.max(10, tentados * 0.2)) { console.error(`ABORTADO: muitos erros da API (${erros}). Nada foi alterado.`); process.exit(1); }
const total = ops.filter(o => o.k !== 'cur').length;
if (total > MAX_MUDANCAS) { console.error(`ABORTADO: ${total} mudanças é mais que o limite de segurança (${MAX_MUDANCAS}). Nada foi alterado. Confira o resultado antes de liberar.`); process.exit(1); }

/* montar e validar o novo dados.js */
let nova = fonte;
if (ops.length) {
  nova = aplicar(fonte, ops);
  const r = new Function(nova + ';return {A,META,CUR}')(), esp = esperado();
  if (r.A.length !== nA || r.A.some((x, i) => x.t !== A[i].t)) throw new Error('A lista de animes mudou de ordem ou tamanho. Abortado.');
  if (JSON.stringify(r.META) !== JSON.stringify(esp.M) || JSON.stringify(r.CUR) !== JSON.stringify(esp.C)) throw new Error('O arquivo gerado não confere com o esperado. Abortado.');
}

/* relatório */
const dataBR = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Recife' });
const tab = l => l.length ? l.join('\n') : '_nenhum_';
const rel = `# Atualização semanal dos dados — ${dataBR}\n\n` +
  `- Animes verificados: **${tentados}**\n- Mudanças aplicadas: **${mudancas.length}**\n- Fichas novas (animes que estavam sem dados): **${novos.length}**\n` +
  `- Ajustados à mão (não mexi): ${ignorados.curado}\n- Sem mudança: ${ignorados.semMudanca}\n- Pedidos à API: ${pedidos} (falhas: ${falhas})\n\n` +
  `## Mudanças\n${tab(mudancas.map(m => `- **${m.t}** — ${m.campo}: ${m.antes} → ${m.depois}`))}\n\n` +
  `## Fichas novas\n${tab(novos.map(n => `- **${n.t}** (MyAnimeList ${n.mal}, identificado por ${n.como === 'imagem' ? 'imagem' : 'nome+ano — conferir'})`))}\n\n` +
  `## Precisam da sua conferência\n${tab(conferir.map(c => `- **${c.t}** — ${c.motivo}`))}\n`;
log('\n' + rel);

if (APLICAR) {
  if (nova !== fonte) {
    fs.writeFileSync(ARQ_DADOS, nova);
    const v = hoje.replace(/-/g, '') + '-auto';
    let idx = fs.readFileSync(ARQ_INDEX, 'utf8'); const novoIdx = idx.replace(/dados\.js\?v=[^"']*/, 'dados.js?v=' + v);
    if (novoIdx !== idx) fs.writeFileSync(ARQ_INDEX, novoIdx);
  }
  fs.writeFileSync(ARQ_CACHE, JSON.stringify(cache, null, 1) + '\n');
  fs.writeFileSync(ARQ_REL, rel);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, rel);
  log(nova !== fonte ? 'dados.js atualizado.' : 'Nada mudou no dados.js esta semana.');
} else log('(simulação: nada foi gravado)');

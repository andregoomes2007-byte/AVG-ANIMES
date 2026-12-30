// Atualização diária: só os animes marcados em NOVOS (em exibição ou com temporada anunciada).
// Soma apenas o que saiu DEPOIS da última consulta, para não desfazer os números revisados à mão.
import fs from 'node:fs';
const BASE = process.env.JIKAN_BASE || 'https://api.tenrai.org/v1';
const ESPERA = Number(process.env.DELAY_MS ?? 1100);
const TESTE = process.env.TESTE === 'true';
// mensal: passa por TODAS as séries, para achar temporada nova nas que estavam finalizadas
const MENSAL = process.env.MENSAL === 'true';
const CORTE = '2026-12-28'; // o que estreou antes disso já estava nos números revisados
// séries em que o número do site ainda não tinha a leva de outubro/2026
const FALTA = ['Ace of Diamond', 'Mission: Yozakura Family'];
const NOME = { 'Frieren: Além do Fim da Jornada': 'Sousou no Frieren' };
const dorme = ms => new Promise(r => setTimeout(r, ms));
const cache = new Map();
async function api(rota) {
  if (cache.has(rota)) return cache.get(rota);
  for (let n = 0; n < 4; n++) {
    await dorme(ESPERA * (n ? n * 4 : 1));
    try {
      const r = await fetch(BASE + rota, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429 || r.status >= 500) continue;
      const j = r.ok ? await r.json() : null; cache.set(rota, j); return j;
    } catch { /* tenta de novo */ }
  }
  return null;
}
async function exibidos(id) {
  const p1 = await api(`/anime/${id}/episodes`); if (!p1?.data) return null;
  const ult = p1.pagination?.last_visible_page || 1;
  if (ult === 1) return p1.data.length;
  const fim = await api(`/anime/${id}/episodes?page=${ult}`); return fim?.data ? (ult - 1) * p1.data.length + fim.data.length : null;
}

let fonte = fs.readFileSync('dados/dados.js', 'utf8');
const { A, CUR, NOVOS } = new Function(fonte + ';return {A,CUR,NOVOS}')();
const ids = JSON.parse(fs.readFileSync('dados/mal-ids.json', 'utf8'));
const ARQ = 'dados/diario.json';
const estado = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : {};
const cartoes = new Map(); for (const a of A) if (!a.hid && ids[a.t]?.id) cartoes.set(ids[a.t].id, a.t);
const mudancas = [], falhas = [], saiu = [];

const lista = MENSAL ? A.filter(x => !x.hid && x.f !== 'Filme').map(x => x.t) : Object.keys(NOVOS);
for (const t of lista) {
  const a = A.find(x => x.t === t); let raiz = ids[t]?.id || estado[t + '#id'];
  if (!raiz && NOME[t]) { // sem código salvo: procura pelo nome original exato
    const r = (await api(`/anime?q=${encodeURIComponent(NOME[t])}&type=tv`))?.data;
    raiz = r?.find(x => x.title === NOME[t])?.mal_id; if (raiz) estado[t + '#id'] = raiz;
  }
  if (!a || !raiz) { falhas.push(`${t}: sem código do MyAnimeList`); continue; }
  const primeira = !estado[t];
  const velho = estado[t] || {};           // id -> {n: episódios já contados, fim: terminou}
  const novo = { ...velho };
  const fila = [raiz], vistos = new Set([raiz]);
  let ep = a.ep || 0, se = a.se, passando = false, anunciado = false, erro = false, voltas = 0;
  while (fila.length && voltas++ < 60) {
    const id = fila.shift(), antes = velho[id];
    // o que já terminou não é consultado de novo (só guardamos o caminho até as continuações)
    if (antes?.fim && antes.seq?.length) { for (const s of antes.seq) if (!vistos.has(s)) { vistos.add(s); fila.push(s); } continue; }
    const d = (await api(`/anime/${id}/full`))?.data; if (!d) { erro = true; break; }
    const seq = [];
    for (const rel of d.relations || []) if (/^Sequel$/i.test(rel.relation))
      for (const e of rel.entry) if (e.type === 'anime' && (!cartoes.has(e.mal_id) || cartoes.get(e.mal_id) === t)) seq.push(e.mal_id);
    for (const s of seq) if (!vistos.has(s)) { vistos.add(s); fila.push(s); }
    const terminou = d.status === 'Finished Airing';
    if (d.type !== 'TV' && d.type !== 'ONA') { novo[id] = { n: 0, fim: terminou, seq }; continue; }
    let n = 0;
    if (d.status === 'Not yet aired') anunciado = true;
    else {
      n = terminou && d.episodes ? d.episodes : await exibidos(id);
      if (n == null) { erro = true; break; }
      if (!terminou) passando = true;
    }
    let base = antes?.n;
    if (base === undefined) {
      base = n;
      if (!primeira) base = 0; // continuação que apareceu depois
      else if (d.aired?.from >= CORTE || (FALTA.includes(t) && d.aired?.from >= '2026-10-01')) base = 0;
    }
    if (n > base) {
      ep += n - base;
      const parte = /\b(part|cour) ?([2-9])\b/i.test(d.title);
      if (base === 0 && se && !parte && !(primeira && FALTA.includes(t))) se++;
    }
    // obra de uma ficha só (One Piece, Conan...): o total da fonte vale se for maior
    if (id === raiz && !seq.length && !terminou) ep = Math.max(ep, n);
    novo[id] = { n: Math.max(n, base), fim: terminou, seq };
  }
  if (erro) { falhas.push(`${t}: a consulta falhou`); continue; }
  estado[t] = novo;
  const stt = passando ? 'Em exibição' : 'Finalizado';
  const marca = passando ? 'exibindo' : anunciado || NOVOS[t] === 'anunciado' ? 'anunciado' : null;
  // trava: nunca grava menos episódios ou temporadas do que o site já tem
  ep = Math.max(Number(a.ep) || 0, Number(ep) || 0); if (a.se !== undefined) se = Math.max(a.se, se);
  if (a.ep && ep > a.ep) saiu.push({ t, n: ep - a.ep, ep });
  if (ep !== (a.ep || 0) || se !== a.se || stt !== a.stt) {
    mudancas.push(`${t}: ${a.se ?? '?'} temp. / ${a.ep ?? '?'} ep. (${a.stt || '?'}) → ${se ?? '?'} temp. / ${ep} ep. (${stt})`);
    CUR[t] = [se ?? 1, ep, stt];
  }
  // quem terminou sai da lista diária; a verificação mensal traz de volta se surgir temporada
  if (marca && !NOVOS[t]) mudancas.push(`${t}: entrou na atualização diária (${marca})`);
  if (marca) NOVOS[t] = marca; else delete NOVOS[t];
}

const relatorio = `# Atualização ${MENSAL ? 'mensal' : 'diária'}\n\nConsultados: ${lista.length}\n\n## Mudanças (${mudancas.length})\n${mudancas.map(x => '- ' + x).join('\n')}\n\n## Não consultados (${falhas.length})\n${falhas.map(x => '- ' + x).join('\n')}\n`;
console.log(relatorio);
if (TESTE) { fs.writeFileSync((MENSAL ? 'dados/diario-mensal-teste.md' : 'dados/diario-teste.md'), relatorio); process.exit(0); }
const troca = (nome, obj) => { const re = new RegExp(`^const ${nome}=\\{.*\\};?$`, 'm'); if (!re.test(fonte)) throw new Error('não achei ' + nome); fonte = fonte.replace(re, () => `const ${nome}=${JSON.stringify(obj)};`); };
const original = fonte;
troca('CUR', CUR); troca('NOVOS', NOVOS);
new Function(fonte + ';return A')(); // confere que o arquivo continua válido
if (fonte !== original) {
  fs.writeFileSync('dados/dados.js', fonte);
  const v = new Date().toISOString().slice(0, 10).replace(/-/g, '') + '-diario';
  fs.writeFileSync('index.html', fs.readFileSync('index.html', 'utf8').replace(/dados\.js\?v=[^"']*/, 'dados.js?v=' + v));
}
fs.writeFileSync(ARQ, JSON.stringify(estado));
// aba "Avisos" do site: guarda os episódios que saíram nos últimos 30 dias (data do Recife)
const dia = atras => new Date(Date.now() - 3 * 3600e3 - atras * 864e5).toISOString().slice(0, 10);
const AVISOS = 'dados/avisos.json';
let avisos = fs.existsSync(AVISOS) ? JSON.parse(fs.readFileSync(AVISOS, 'utf8')) : [];
for (const s of saiu) {
  const ja = avisos.find(x => x.d === dia(0) && x.t === s.t);
  if (ja) { ja.n += s.n; ja.ep = s.ep; } else avisos.unshift({ d: dia(0), ...s });
}
fs.writeFileSync(AVISOS, JSON.stringify(avisos.filter(x => x.d >= dia(30))));
fs.writeFileSync(MENSAL ? 'dados/diario-mensal.md' : 'dados/diario.md', relatorio);

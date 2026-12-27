// Inspetor de temporadas e episódios: só gera relatório, não altera o site.
import fs from 'node:fs';
const BASE = process.env.JIKAN_BASE || 'https://api.tenrai.org/v1';
const ESPERA = Number(process.env.DELAY_MS ?? 1100);
const TESTE = ['Black Clover','Fruits Basket (2019)','Attack on Titan','Naruto','Jujutsu Kaisen','Death Note','One Punch Man','Overlord','Mob Psycho 100','Haikyu!!'];
const soTeste = process.env.TESTE === 'true';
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
const ficha = async id => (await api(`/anime/${id}/full`))?.data;
async function exibidos(id) {
  const p1 = await api(`/anime/${id}/episodes`); if (!p1?.data) return null;
  const ult = p1.pagination?.last_visible_page || 1;
  if (ult === 1) return p1.data.length;
  const fim = await api(`/anime/${id}/episodes?page=${ult}`); return fim?.data ? (ult - 1) * p1.data.length + fim.data.length : null;
}
async function franquia(inicio) {
  const fila = [inicio], vistos = new Set([inicio]), nos = [];
  while (fila.length && nos.length < 40) {
    const d = await ficha(fila.shift()); if (!d) return null;
    nos.push(d);
    for (const rel of d.relations || []) if (/^(Sequel|Prequel)$/i.test(rel.relation))
      for (const e of rel.entry) if (e.type === 'anime' && !vistos.has(e.mal_id)) { vistos.add(e.mal_id); fila.push(e.mal_id); }
  }
  return { nos, cortada: fila.length > 0 };
}
const { A, META, CUR } = new Function(fs.readFileSync('dados/dados.js', 'utf8') + ';return {A,META,CUR}')();
const ids = JSON.parse(fs.readFileSync('dados/mal-ids.json', 'utf8'));
const meus = new Map(); for (const a of A) if (!a.hid && ids[a.t]?.id) meus.set(ids[a.t].id, a.t);
let lista = A.filter(a => !a.hid && a.f !== 'Filme');
if (soTeste) lista = lista.filter(a => TESTE.includes(a.t));
const dif = [], novo = [], rever = [], falhas = [], json = {}; let iguais = 0;
for (const [i, a] of lista.entries()) {
  if (i % 25 === 0) console.log(`${i}/${lista.length}`);
  const id = ids[a.t]?.id; if (!id) { falhas.push(`${a.t}: sem código do MyAnimeList`); continue; }
  const f = await franquia(id); if (!f) { falhas.push(`${a.t}: a consulta falhou`); continue; }
  const series = f.nos.filter(d => d.type === 'TV' || d.type === 'ONA');
  let temp = 0, eps = 0, incerto = false, passando = false, anunciada = 0; const obs = [];
  for (const d of series) {
    if (d.status === 'Not yet aired') { anunciada++; continue; }
    let n = d.episodes;
    if (d.status === 'Currently Airing') { passando = true; n = await exibidos(d.mal_id); }
    if (n == null) incerto = true; else eps += n;
    if (/\b(part|cour) ?([2-9])\b/i.test(d.title)) obs.push(`"${d.title}" contada como parte, não como temporada`); else temp++;
  }
  if (!temp) { falhas.push(`${a.t}: nenhuma série encontrada`); continue; }
  const outras = [...new Set(f.nos.map(d => meus.get(d.mal_id)).filter(t => t && t !== a.t && A.find(x => x.t === t)?.f !== 'Filme'))];
  if (outras.length) obs.push(`a franquia tem outra ficha no site: ${outras.join(', ')}`);
  if (incerto) obs.push('não deu para contar todos os episódios');
  if (f.cortada) obs.push('franquia grande demais, contagem incompleta');
  const k = CUR[a.t], siteT = k?.[0], siteE = k ? k[1] : META[a.t]?.e;
  const extra = `${passando ? ' (em exibição)' : ''}${anunciada ? ' (há temporada anunciada)' : ''}`;
  const linha = `${a.t}: site ${siteT ?? '?'} temp. / ${siteE ?? '?'} ep. → encontrado ${temp} temp. / ${eps} ep.${extra}`;
  json[a.t] = { temporadas: temp, episodios: eps, passando, obs };
  if (obs.length && (siteT !== temp || siteE !== eps)) rever.push(`${linha}. ${obs.join('; ')}`);
  else if (siteT === temp && siteE === eps) iguais++;
  else if (siteT === undefined) novo.push(linha);
  else dif.push(linha);
}
const sec = (t, l) => `\n## ${t} (${l.length})\n${l.map(x => '- ' + x).join('\n')}\n`;
const nome = 'dados/inspecao' + (soTeste ? '-teste' : '');
fs.writeFileSync(nome + '.md', `# Inspeção de temporadas e episódios\n\nSéries consultadas: ${lista.length} | iguais ao site: ${iguais}\n` +
  sec('Diferentes do site', dif) + sec('Sem temporadas no site: sugestão', novo) + sec('Revisar à mão', rever) + sec('Não consultados', falhas));
fs.writeFileSync(nome + '.json', JSON.stringify(json));
console.log(`fim | iguais ${iguais} | diferentes ${dif.length} | sugestões ${novo.length} | revisar ${rever.length} | falhas ${falhas.length}`);

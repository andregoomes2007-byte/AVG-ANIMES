#!/usr/bin/env python3
"""Baixa para a pasta capas/ as capas que ainda só existem no MyAnimeList e anota no CAPA do dados.js."""
import io, json, re, subprocess, sys, time, urllib.request
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
DADOS, CAPAS = RAIZ / "dados" / "dados.js", RAIZ / "capas"

def baixar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "AnimesZ/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

def main():
    js = 'const d=new Function(require("fs").readFileSync(process.argv[1],"utf8")+";return {A,CAPA}")();' \
         'console.log(JSON.stringify(d.A.filter(a=>!a.hid&&a.img&&!d.CAPA[a.t]).map(a=>[a.t,a.img])))'
    falta = json.loads(subprocess.check_output(["node", "-e", js, str(DADOS)]))
    n = max((int(p.stem) for p in CAPAS.glob("*.webp") if p.stem.isdigit()), default=-1) + 1
    novas, erros = {}, []
    for titulo, url in falta:
        try:
            img = Image.open(io.BytesIO(baixar(re.sub(r"(?<!l)\.jpg$", "l.jpg", url)))).convert("RGB")
            img.thumbnail((400, 600))
            nome = f"{n:03d}.webp"
            img.save(CAPAS / nome, "WEBP", quality=82)
            novas[titulo] = nome
            n += 1
        except Exception as e:
            erros.append(f"{titulo}: {e}")
        time.sleep(1)
    if novas:
        s = DADOS.read_bytes().decode("utf-8")
        assert s.count("const CAPA={") == 1
        itens = "".join(f"{json.dumps(t, ensure_ascii=False)}:{json.dumps(v)}," for t, v in novas.items())
        DADOS.write_bytes(s.replace("const CAPA={", "const CAPA={" + itens).encode("utf-8"))
        idx = RAIZ / "index.html"
        h = idx.read_bytes().decode("utf-8")
        idx.write_bytes(re.sub(r"(dados/dados\.js\?v=)[\w-]+", rf"\g<1>{time.strftime('%Y%m%d')}-capas", h).encode("utf-8"))
    print(f"baixadas: {len(novas)} | falharam: {len(erros)}", *erros, sep="\n")
    sys.exit(1 if erros and not novas else 0)

if __name__ == "__main__":
    main()

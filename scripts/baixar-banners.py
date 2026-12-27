#!/usr/bin/env python3
"""Baixa os banners do carrossel, fica com os 100 de maior resolução em banners/ e deixa só eles no HDTOP."""
import io, json, re, subprocess, sys, time, urllib.request
from pathlib import Path
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
MAPA, PASTA, QUANTOS = RAIZ / "dados" / "hdmap.js", RAIZ / "banners", 100

def baixar(url):
    req = urllib.request.Request(url, headers={"User-Agent": "AnimesZ/1.0"})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()

def main():
    js = 'const w={},fs=require("fs");new Function("window",fs.readFileSync(process.argv[1],"utf8"))(w);' \
         'const d=new Function(fs.readFileSync(process.argv[2],"utf8")+";return {A}")();' \
         'console.log(JSON.stringify({M:w.HDMAP,T:w.HDTOP,V:d.A.filter(a=>!a.hid&&(a.sin||a.syn)).map(a=>a.t)}))'
    d = json.loads(subprocess.check_output(["node", "-e", js, str(MAPA), str(RAIZ / "dados" / "dados.js")]))
    mapa, visiveis, achados = d["M"], set(d["V"]), []
    for titulo in d["T"]:
        url = mapa.get(titulo, {}).get("b", "")
        if titulo not in visiveis or not url.startswith("https://"):
            continue
        try:
            img = Image.open(io.BytesIO(baixar(url))).convert("RGB")
            area = img.width * img.height
            img.thumbnail((1280, 1280))
            achados.append((area, titulo, img))
        except Exception as e:
            print(f"falhou {titulo}: {e}")
        time.sleep(0.3)
    if len(achados) < QUANTOS * 0.8:
        sys.exit(f"só {len(achados)} banners baixados; nada foi alterado")
    achados.sort(key=lambda x: -x[0])
    PASTA.mkdir(exist_ok=True)
    top = []
    for n, (_, titulo, img) in enumerate(achados[:QUANTOS]):
        img.save(PASTA / f"{n:03d}.webp", "WEBP", quality=80)
        mapa[titulo]["b"] = f"banners/{n:03d}.webp"
        top.append(titulo)
    cabeca = MAPA.read_text(encoding="utf-8").split("\n", 1)[0].rstrip("\r")
    j = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    MAPA.write_text(f"{cabeca}\nwindow.HDMAP={j(mapa)};\nwindow.HDTOP={j(top)};\n", encoding="utf-8")
    idx = RAIZ / "index.html"
    h = idx.read_bytes().decode("utf-8")
    idx.write_bytes(re.sub(r"(dados/hdmap\.js\?v=)[\w-]+", rf"\g<1>{time.strftime('%Y%m%d')}-banners", h).encode("utf-8"))
    print(f"banners no carrossel: {len(top)} de {len(achados)} baixados")

if __name__ == "__main__":
    main()

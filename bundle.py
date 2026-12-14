"""Build a standalone calculator. Python standard library only."""
from base64 import b64encode
from pathlib import Path
from hashlib import sha256

root = Path(__file__).resolve().parent
src = root / "docs"
def data(name, mime):
    return "data:" + mime + ";base64," + b64encode((src / name).read_bytes()).decode()
def read(name):
    return (src / name).read_text(encoding="utf-8")

html = read("index.html")
css = read("style.css").replace("url(dm-sans.ttf)", "url(" + data("dm-sans.ttf", "font/ttf") + ")")
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
html = html.replace('href="jogr.png"', 'href="' + data("jogr.png", "image/png") + '"')
html = html.replace('src="jogr.png"', 'data-logo="yes"')
for name, mime in [("quote.js","text/javascript"),("license.txt","text/plain"),("OFL.txt","text/plain")]:
    html = html.replace('href="' + name + '" download', 'href="' + data(name, mime) + '" download="' + name + '"')
code = """document.querySelectorAll('[data-logo]').forEach(img => {
  img.src = document.querySelector('link[rel="icon"]').href;
});
""" + read("quote.js") + "\n" + read("app.js")
assert "</script" not in code.lower()
digest = b64encode(sha256(code.encode()).digest()).decode()
html = html.replace("script-src 'self'", "script-src 'sha256-" + digest + "'")
html = html.replace('<script defer src="quote.js"></script>', '').replace('<script defer src="app.js"></script>', '')
html = html.replace('</body>', '<script>' + code + '</script>\n</body>')
(root / "JoGr-Move-Calculator.html").write_bytes(html.encode("utf-8"))

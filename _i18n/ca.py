#!/usr/bin/env python3
"""Genera la versió en català de la web a partir de la castellana.

  python3 _i18n/ca.py          escriu ca.html, serveis.html, projectes.html i disseny-web-badalona.html
  python3 _i18n/ca.py --llista mostra els textos que encara no tenen traducció

Els textos en castellà s'editen a les pàgines de sempre. Les traduccions són a
_i18n/ca.json ("castellà": "català"). No editeu les pàgines catalanes a mà: es
tornen a escriure cada vegada. Si falta una traducció, el programa ho diu i no escriu res."""
import re, json, os, sys, html
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
PG = {'index.html': 'ca.html', 'servicios.html': 'serveis.html', 'proyectos.html': 'projectes.html', 'diseno-web-badalona.html': 'disseny-web-badalona.html'}
T = json.load(open(R + '_i18n/ca.json', encoding='utf8')) if os.path.exists(R + '_i18n/ca.json') else {}
IGUAL = set(T.pop('__iguals__', []))
falta = {}
LL = r'[A-Za-zÀ-ÿ]'

def tr(t, on):
    """tradueix un text sencer conservant els espais de les vores"""
    k = re.sub(r'\s+', ' ', t).strip()
    if not re.search(LL + '{2}', k): return t
    if k in T: return re.match(r'\s*', t)[0] + T[k] + re.search(r'\s*$', t)[0]
    if k not in IGUAL: falta.setdefault(k, on)
    return t

ATR = 'data-c|alt|title|placeholder|aria-label|content|label|data-t|data-on|data-off|data-pausa|data-play|data-cursor|data-n|data-d|data-txt|value|data-tip|aria-roledescription'
def etiqueta(m, f):
    g = m[0]
    if re.match(r'<(script|style|link)\b', g): return g
    if re.match(r'<meta', g) and not re.search(r'(description|title|image:alt)"', g): return g
    op = re.match(r'<option', g)
    if re.match(r'<input[^>]*type="hidden"', g): return g
    def at(a):
        if op or (a[1] == 'value' and re.search(r'name="|type="checkbox"', g)): return a[0]
        return ' ' + a[1] + '="' + tr(a[2], f + ' @' + a[1]) + '"'
    return re.sub(r'\s(' + ATR + r')="([^"]*)"', at, g)

def script(c, f):
    """només es toquen els textos entre cometes que són a la llista"""
    def lit(m):
        q, t = m[1], m[2]
        if '<' in t and re.search(r'>[^<>]*' + LL + r'{2}[^<>]*<', t):   # trossos d'HTML dins del codi
            return q + re.sub(r'>([^<>]+)(?=<)', lambda x: '>' + tr(x[1], f + ' JS'), t) + q
        if t.strip() in T: return q + t.replace(t.strip(), T[t.strip()].replace(q, '\\' + q) if q != '`' else T[t.strip()]) + q
        if t.strip() not in IGUAL and (re.search(r'[áéíóúñ¿¡]', t) or re.search(LL + r'{3,} (de|la|el|en|que|con|para|una?|los|las|y|tu|web)\b', t)): falta.setdefault(t.strip(), f + ' JS')
        return m[0]
    parts = re.split(r'(/\*.*?\*/|(?<![:\'"])//[^\n]*)', c, flags=re.S)
    return ''.join(p if i % 2 else re.sub(r"(['\"`])((?:\\.|(?!\1)[^\\\n])*)\1", lit, p) for i, p in enumerate(parts))

def pagina(s, f):
    out = []
    for p in re.split(r'(<!--.*?-->|<script\b[^>]*>.*?</script>|<style\b[^>]*>.*?</style>|<[^>]+>)', s, flags=re.S):
        if p.startswith('<!--') or p.startswith('<style'): out.append(p)
        elif p.startswith('<script'):
            a, c = re.match(r'(<script\b[^>]*>)(.*)</script>$', p, re.S).groups()
            out.append(a + script(c, f) + '</script>')
        elif p.startswith('<'): out.append(etiqueta(re.match(r'.*', p, re.S), f))
        else: out.append(tr(p, f))
    return ''.join(out)

def main():
    fets = {}
    for f, ca in PG.items():
        s = open(R + f, encoding='utf8').read()
        t = pagina(s, f)
        t = t.replace('<html lang="es"', '<html lang="ca"').replace('content="es_ES">', 'content="@@">').replace('content="ca_ES">', 'content="es_ES">').replace('content="@@">', 'content="ca_ES">')
        U = 'https://nexmetis.nexsocial.org/'
        for a, b in PG.items():
            t = re.sub(r'(href|action)="' + re.escape(a) + r'(?=["#?])', r'\1="' + b, t)
            if a != 'index.html': t = re.sub(r'(?<!hreflang="es" href=")(?<!x-default" href=")' + re.escape(U + a), U + b, t)
            t = t.replace("'" + a, "'" + b)
        es = U + ('' if f == 'index.html' else f)
        t = re.sub(r'(<link rel="canonical" href=")[^"]+', r'\g<1>' + U + ca, t)
        t = re.sub(r'(<meta property="og:url" content=")[^"]+', r'\g<1>' + U + ca, t)
        t = re.sub(r'<div class="nx-lang".*?</div>', '<div class="nx-lang" role="group" aria-label="Idioma"><a href="' + f + '" lang="es" hreflang="es" aria-label="Castellano">ES</a><span aria-current="true">CA</span></div>', t, flags=re.S)
        t = t.replace('film-es', 'film-ca').replace('landing-es', 'landing-ca').replace('nexsocial.org/index.es.html#', 'nexsocial.org/index.html#').replace('name="idioma" value="castellano"', 'name="idioma" value="català"')
        t = t.replace('<head>', '<head>\n<!-- Pàgina generada amb _i18n/ca.py a partir de ' + f + '. No l\'editeu a mà. -->', 1)
        fets[ca] = t
    if falta:
        print(len(falta), 'textos sense traduir')
        if '--llista' in sys.argv:
            for k, v in falta.items(): print(v + ' | ' + k)
        if '--igual' not in sys.argv: return 1
    for ca, t in fets.items(): open(R + ca, 'w', encoding='utf8').write(t)
    print('Fet:', ', '.join(fets)); return 0
if __name__ == '__main__': sys.exit(main())

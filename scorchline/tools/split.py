#!/usr/bin/env python3
"""Unpack a built Scorchline HTML into editable sources.  Usage: split.py built.html outdir
One-off tool: it created src/ from the 14.3 RC1 release. build.mjs is the inverse."""
import base64, json, os, re, sys
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8', newline='').read()
EXT = {'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'audio/mpeg': 'mp3',
       'audio/x-wav': 'wav', 'audio/wav': 'wav', 'text/markdown': 'md', 'text/plain': 'txt', 'text/html': 'html', 'font/woff2': 'woff2', 'font/woff': 'woff', 'application/font-woff2': 'woff2'}
NAMES = ['base', 'console', 'briefing', 'duel', None, 'locale-en', 'locale-uk', 'locale-ru', 'i18n', 'doctrine', 'sound', 'feel',
 'battle-audio', 'battlefield', 'dynamics', 'faction-art', 'combat-fx', 'mission-director', 'frontier', 'unit-motion', 'renderer',
 'infantry', 'materials', 'art', 'models', 'props', 'buildings', 'campaign', 'yard', 'industrial', 'operation', 'field-command',
 'spearhead', 'foundry', 'steel', 'theatre', 'missions', 'remnants', 'aftermath', 'picket', None, None, 'score', 'fieldkit',
 'ridge', 'echo', 'echo-act3', 'duel', 'sky', 'inspection', 'field-cache', 'packs', 'motion', 'burst', 'salvage', 'field-report',
 'battle-lens', 'iron-art', 'last-line', 'iron', 'game', 'credits']
def put(path, data):
    p = os.path.join(out, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'wb').write(data if isinstance(data, bytes) else data.encode('utf-8'))
seen = {}
def inline(text, where):
    def f(m):
        mime, b = m.group(1), m.group(2)
        raw = base64.b64decode(b)
        assert base64.b64encode(raw).decode() == b, where
        if (mime, b) not in seen:
            seen[mime, b] = 'assets/inline/%s-%02d.%s' % (where, len(seen) + 1, EXT.get(mime, mime.split('/')[1])); put(seen[mime, b], raw)
        return '{{data:%s:%s}}' % (mime, seen[mime, b])
    return re.sub(r'data:([a-z]+/[a-z0-9+.-]+);base64,([A-Za-z0-9+/=]+)', f, text)
manifest, i = [], -1
def block(m):
    global i
    i += 1; tag, body = m.group(1), m.group(3); name = NAMES[i]
    if '__ashfrontAssetMap=' in body:
        j, end = json.JSONDecoder().raw_decode(body, body.index('{'))
        for k, v in j.items():
            head, b = v.split(',', 1); raw = base64.b64decode(b); assert base64.b64encode(raw).decode() == b; put(k, raw)
            manifest.append({'path': k, 'mime': head[5:-7]})
        assert json.dumps(j, ensure_ascii=False) == body[body.index('{'):end]
        return '<script>{{assetmap}}%s</script>' % body[end:]
    if 'window.ScoreTracks=' in body:
        a = json.loads(body.strip()[len('window.ScoreTracks='):-1])
        for n, b in enumerate(a): put('assets/soundscape/score-%d.mp3' % (n + 1), base64.b64decode(b))
        assert body == '\n' * (len(body) - len(body.lstrip('\n'))) + 'window.ScoreTracks=' + json.dumps(a) + ';\n', body[-40:]
        return '<script>%s{{score:%d}}\n</script>' % (body[:len(body) - len(body.lstrip())], len(a))
    if 'window.RadioBank=' in body:
        r = json.loads(body.strip()[len('window.RadioBank='):-1]); order = {}
        for lang in r:
            order[lang] = list(r[lang])
            for k, b in r[lang].items(): put('assets/radio/%s/%s.mp3' % (lang, k), base64.b64decode(b))
        put('src/radio.json', json.dumps(order, indent=1))
        assert body.strip() == 'window.RadioBank=' + json.dumps(r, separators=(',', ':')) + ';'
        return '<script>%s{{radio}}\n</script>' % body[:len(body) - len(body.lstrip())]
    path = ('css/%s.css' if tag == 'style' else 'js/%s.js') % name
    put('src/' + path, inline(body, name)); return '<%s%s>{{file:%s}}</%s>' % (tag, m.group(2), path, tag)
shell = re.sub(r'<(script|style)([^>]*)>(.*?)</\1>', block, s, flags=re.S)
put('src/shell.html', inline(shell, 'shell'))
put('src/assets.json', json.dumps(manifest, indent=1))
print(i + 1, 'blocks', len(seen), 'inline', len(manifest), 'assets')

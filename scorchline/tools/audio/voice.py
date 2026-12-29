# Speaks every line collected by lines.mjs: python3 tools/audio/voice.py <lines.json> <workdir>
# Voices are the freely licensed ones of RHVoice (LGPL). Each part gets its own pitch, pace and radio.
import sys, json, os, subprocess, shutil
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); LINES = json.load(open(sys.argv[1])); WORK = sys.argv[2]
# role: {language: (voice, semitone shift in cents, tempo)}
CAST = {
    'hq': dict(uk=('Natalia', -60, 1.05), en=('CLB', -40, 1.04), ru=('Irina', -40, 1.06)),
    'hq-legion': dict(uk=('Anatol', -260, 1.0), en=('BDL', -280, 1.0), ru=('Aleksandr', -260, 1.04)),
    'volkova': dict(uk=('Natalia', -190, 1.03), en=('SLT', -170, 1.0), ru=('Elena', -120, 1.05)),
    'mir': dict(uk=('Anatol', 70, 1.06), en=('BDL', 40, 1.04), ru=('Evgeniy-Rus', 30, 1.04)),
    'orlov': dict(uk=('Anatol', -210, .96), en=('Alan', -160, 1.0), ru=('Aleksandr', -170, 1.0)),
    'dispatch': dict(uk=('Natalia', 90, 1.08), en=('CLB', 60, 1.06), ru=('Anna', 0, 1.06)),
    'crew': dict(uk=('Anatol', -40, 1.12), en=('Alan', 60, 1.1), ru=('Aleksandr', 40, 1.12)),
    'engineer': dict(uk=('Anatol', 160, 1.1), en=('BDL', 150, 1.08), ru=('Evgeniy-Rus', 150, 1.1)),
}
PRE = 'silence 1 0.02 0.3% reverse silence 1 0.02 0.3% reverse'
# A clean desk microphone for headquarters, a field set for everybody else.
DESK = 'highpass 170 lowpass 7000 equalizer 2600 1.1q +5 equalizer 320 1q -3 compand 0.01,0.12 6:-52,-40,-18,-9,-8,-5 6 -90 0.02 echos 0.9 0.8 23 0.16 41 0.10 gain -n -1.5 pad 0.01 0.06'
FIELD = 'highpass 330 highpass 260 lowpass 3500 equalizer 1700 1q +5 compand 0.005,0.08 6:-50,-34,-20,-9,-8,-4 9 -90 0.01 overdrive 7 6 gain -n -2 pad 0.05 0.05'


def sh(cmd, **k): return subprocess.run(cmd, shell=True, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **k)


def speak(job):
    lang, key, line = job; voice, cents, tempo = CAST[line['voice']][lang]; name = os.path.join(WORK, f'{lang}-{key}'); out = os.path.join(ROOT, 'assets', 'radio', lang, key + '.mp3'); hq = line['voice'].startswith('hq')
    text = line['text'].replace('—', ', ').replace('…', '. ').replace('“', '').replace('”', '').replace('«', '').replace('»', '')
    sh(f'RHVoice-test -p {voice} -o {name}.wav', input=text.encode())
    sh(f'sox {name}.wav -r 24000 -c 1 -b 16 {name}.a.wav {PRE} pitch {cents} tempo -s {tempo} {DESK if hq else FIELD}')
    if hq: sh(f'mv {name}.a.wav {name}.b.wav')
    else:
        # Key-up click, a bed of carrier hiss and the closing squelch.
        d = float(sh(f'soxi -D {name}.a.wav').stdout)
        sh(f'sox -n -r 24000 -c 1 -b 16 {name}.n.wav synth {d + .07:.3f} pinknoise highpass 700 lowpass 3800 gain -31'); sh(f'sox -n -r 24000 -c 1 -b 16 {name}.q.wav synth 0.055 whitenoise highpass 900 lowpass 3600 fade 0 0.055 0.03 gain -19 pad {d + .01:.3f} 0')
        sh(f'sox -m -v 1 {name}.a.wav -v 1 {name}.n.wav -v 1 {name}.q.wav {name}.b.wav gain -n -1.5')
    sh(f'ffmpeg -v error -y -i {name}.b.wav -ac 1 -ar {22050 if hq else 16000} -c:a libmp3lame -b:a 24k -write_xing 0 -id3v2_version 0 {out}')
    size = os.path.getsize(out)
    for f in 'abnq': os.path.exists(f'{name}.{f}.wav') and os.remove(f'{name}.{f}.wav')
    os.remove(name + '.wav'); return size


os.makedirs(WORK, exist_ok=True); jobs = [(l, k, v) for l in LINES for k, v in LINES[l].items()]; force = '--force' in sys.argv
todo = [j for j in jobs if force or not os.path.exists(os.path.join(ROOT, 'assets', 'radio', j[0], j[1] + '.mp3'))]
with ThreadPoolExecutor(4) as pool: sizes = list(pool.map(speak, todo))
bank = json.load(open(os.path.join(ROOT, 'src', 'radio.json')))
for lang in bank:
    keep = [k for k in bank[lang] if not k.startswith(('say.', 'hq.'))]; bank[lang] = keep + sorted(LINES[lang])
    for f in os.listdir(os.path.join(ROOT, 'assets', 'radio', lang)):
        if f.startswith(('say.', 'hq.')) and f[:-4] not in LINES[lang]: os.remove(os.path.join(ROOT, 'assets', 'radio', lang, f))
json.dump(bank, open(os.path.join(ROOT, 'src', 'radio.json'), 'w'), indent=1); print(len(todo), 'clips', sum(sizes) // 1024, 'KB')

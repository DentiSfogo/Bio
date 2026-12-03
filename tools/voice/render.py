#!/usr/bin/env python3
"""Renders German speech lines with Piper (local, offline) and encodes them as compact mono MP3.

  python3 -I tools/voice/render.py --model de_DE-thorsten-medium.onnx --lines lines.json --out assets/voice --work /tmp/x

lines.json: [{"code": "...", "text": "..."}]. Existing outputs are skipped unless --force.
The Piper engine (piper-tts, GPL-3.0) and the model are build tools only: neither is shipped with the game.
Pipeline per line: Piper (22.05 kHz mono) -> high-pass 70 Hz, loudness about -19 LUFS, trim silence -> MP3 (LAME, CBR).
"""
import argparse, json, os, subprocess, sys, wave

ap = argparse.ArgumentParser()
ap.add_argument('--model', required=True)
ap.add_argument('--lines', required=True)
ap.add_argument('--out', required=True)
ap.add_argument('--work', required=True)
ap.add_argument('--kbps', type=int, default=24)
ap.add_argument('--length-scale', type=float, default=1.0)
ap.add_argument('--force', action='store_true')
a = ap.parse_args()

from piper import PiperVoice, SynthesisConfig

voice = PiperVoice.load(a.model)
cfg = SynthesisConfig(length_scale=a.length_scale, noise_scale=0.55, noise_w_scale=0.4)
lines = json.load(open(a.lines, encoding='utf-8'))
os.makedirs(a.out, exist_ok=True)
os.makedirs(a.work, exist_ok=True)
done = skipped = 0
for l in lines:
    mp3 = os.path.join(a.out, l['code'] + '.mp3')
    if os.path.exists(mp3) and not a.force:
        skipped += 1
        continue
    wav = os.path.join(a.work, l['code'] + '.wav')
    with wave.open(wav, 'wb') as w:
        voice.synthesize_wav(l['text'], w, syn_config=cfg)
    af = ('highpass=f=70,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03,'
          'areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.06,areverse,'
          'loudnorm=I=-19:TP=-2:LRA=7,apad=pad_dur=0.04')
    r = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', wav, '-af', af,
                        '-ac', '1', '-ar', '22050', '-c:a', 'libmp3lame', '-b:a', '%dk' % a.kbps,
                        '-write_id3v2', '0', mp3], capture_output=True, text=True)
    if r.returncode:
        sys.exit('ffmpeg failed for %s: %s' % (l['code'], r.stderr))
    done += 1
    print('rendered', l['code'], os.path.getsize(mp3), 'bytes', flush=True)
print('rendered %d, skipped %d' % (done, skipped))

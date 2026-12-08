"""Generate Ritmo UI feedback. Completion earcons are original synthesis.
Coin cues edit CC0 recordings by Vinrax and Spring Spring; see licenses/coin-*-CC0.txt.
Run from the repository root. Competitor audio is never used as source material.
"""
import array
import json
import math
from pathlib import Path
import random
import struct
import sys
import wave

RATE = 44100
TAU = math.tau
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'sounds'


def note(buffer, start, duration, frequency, gain, decay, partials, attack=0.003):
    first = round(start * RATE)
    for i in range(round(duration * RATE)):
        if first + i >= len(buffer):
            break
        t = i / RATE
        envelope = (1 - math.exp(-t / attack)) * math.exp(-t / decay)
        tail = min(1, max(0, (duration - t) / 0.025)) ** 2
        buffer[first + i] += gain * envelope * tail * sum(
            amplitude * math.sin(TAU * frequency * ratio * t)
            for ratio, amplitude in partials
        )


def render(name, duration, synth):
    samples = [0.0] * round(RATE * duration)
    synth(samples)
    mean = sum(samples) / len(samples)
    for i, sample in enumerate(samples):
        edge = min(1, i / (RATE * .0015), (len(samples) - 1 - i) / (RATE * .018))
        samples[i] = (sample - mean) * max(0, edge)
    rms = math.sqrt(sum(x * x for x in samples) / len(samples))
    gain = min(.10 / rms, .52 / max(abs(x) for x in samples))
    pcm = array.array('h', (round(x * gain * 32767) for x in samples))
    if sys.byteorder != 'little':
        pcm.byteswap()
    with wave.open(str(OUT / name), 'wb') as audio:
        audio.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        audio.writeframes(pcm.tobytes())
    return {'file': name, 'duration_ms': round(duration * 1000),
            'peak': round(max(abs(x * gain) for x in samples), 4),
            'rms': round(rms * gain, 4)}


def soft(samples):
    # Compact tactile acknowledgement: stable pitch, no cartoon water glide.
    note(samples, 0, .155, 720, 1, .023, [(1, 1), (2, .14)], attack=.0018)
    note(samples, .008, .135, 1250, .10, .016, [(1, 1)])


def click(samples):
    # A quiet switch contact: broadband air plus a short resonant body.
    rng = random.Random(94)
    filtered = 0
    for i in range(len(samples)):
        t = i / RATE
        filtered += .38 * (rng.uniform(-1, 1) - filtered)
        envelope = (1 - math.exp(-t / .0008)) * (math.exp(-t / .012) + .22 * math.exp(-((t - .018) / .004) ** 2))
        samples[i] = filtered * .75 * envelope
    note(samples, 0, .115, 1450, .52, .020, [(1, 1), (1.7, .23)], attack=.001)
    note(samples, .014, .095, 910, .17, .013, [(1, 1)], attack=.001)


def bell(samples):
    # One clear compact confirmation, with fast-decaying upper partials.
    note(samples, 0, .34, 1320, 1, .064, [(1, 1)], attack=.0018)
    note(samples, 0, .18, 1320, .20, .024, [(2.71, 1), (4.11, .13)], attack=.001)
    note(samples, .004, .22, 660, .15, .043, [(1, 1)], attack=.002)


def double(samples):
    # Two short rising contacts, rather than a chord or a melody.
    note(samples, 0, .18, 960, .65, .028, [(1, 1), (2.02, .10)], attack=.0015)
    note(samples, .064, .226, 1280, .82, .047, [(1, 1), (2.73, .055)], attack=.002)


def coins(samples):
    source = ROOT / 'scripts' / 'audio-sources' / 'coin-drop.wav'
    with wave.open(str(source), 'rb') as audio:
        if (audio.getframerate(), audio.getnchannels(), audio.getsampwidth()) != (RATE, 2, 2):
            raise ValueError('Unexpected CC0 coin recording format')
        raw = audio.readframes(audio.getnframes())
    pcm = struct.unpack('<' + 'h' * (len(raw) // 2), raw)
    mono = [(pcm[i] + pcm[i + 1]) / 65536 for i in range(0, len(pcm), 2)]
    # Retain the real impact and settling contacts; remove the long lead-in and tail.
    start = round(.455 * RATE)
    low = 0
    softened = 0
    for i in range(len(samples)):
        value = mono[start + i]
        low += .015 * (value - low)
        softened += .62 * ((value - low) - softened)
        samples[i] = math.tanh(softened * 5)


def register(samples):
    # Small mechanical contact followed by a cash-register bell, no long drawer slam.
    note(samples, 0, .075, 230, .45, .012, [(1, 1), (2.1, .34)], attack=.001)
    note(samples, .026, .354, 1880, .72, .071, [(1, 1), (1.51, .16)], attack=.0015)
    note(samples, .026, .20, 1880, .12, .024, [(2.63, 1)], attack=.001)


def wallet(samples):
    # A different real recording: coins lightly jingling together in a hand.
    with wave.open(str(ROOT / 'scripts' / 'audio-sources' / 'coin-jingle.wav'), 'rb') as audio:
        channels, rate, width = audio.getnchannels(), audio.getframerate(), audio.getsampwidth()
        if (channels, rate, width) != (2, 96000, 2):
            raise ValueError('Unexpected CC0 coin jingle format')
        raw = audio.readframes(audio.getnframes())
    pcm = struct.unpack('<' + 'h' * (len(raw) // 2), raw)
    mono = [(pcm[i] + pcm[i + 1]) / 65536 for i in range(0, len(pcm), 2)]
    low = softened = 0
    for i in range(len(samples)):
        position = (.60 + i / RATE) * rate
        first = int(position)
        fraction = position - first
        value = mono[first] * (1 - fraction) + mono[first + 1] * fraction
        low += .015 * (value - low)
        softened += .5 * ((value - low) - softened)
        samples[i] = math.tanh(softened * 10)


def payment(samples):
    # Soft terminal acknowledgement: two equal pips, no brand melody.
    note(samples, 0, .105, 1040, .72, .027, [(1, 1), (2, .035)], attack=.004)
    note(samples, .091, .149, 1040, .72, .036, [(1, 1), (2, .035)], attack=.004)


def reward(samples):
    # Small purchase/reward sparkle, restrained three-note rise.
    for start, frequency, gain in [(0, 880, .50), (.046, 1108.73, .55), (.092, 1320, .64)]:
        note(samples, start, .40 - start, frequency, gain, .055,
             [(1, 1), (2, .075), (2.7, .045)], attack=.003)


if __name__ == '__main__':
    print(json.dumps([
        render('complete-drop.wav', .155, soft),
        render('complete-wood.wav', .115, click),
        render('complete-spark.wav', .34, bell),
        render('complete-chord.wav', .29, double),
        render('purchase-coins.wav', .42, coins),
        render('reward-register.wav', .38, register),
        render('reward-wallet.wav', .44, wallet),
        render('reward-payment.wav', .24, payment),
        render('reward-sparkle.wav', .40, reward),
    ], indent=2))

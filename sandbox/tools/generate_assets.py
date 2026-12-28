"""Generate original, local sandbox assets (optional authoring tool; requires Pillow)."""
import json
import math
import random
import struct
import wave
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'assets'
ROOT.mkdir(parents=True, exist_ok=True)
randomizer = random.Random(31817)
TAU = 2 * math.pi


def texture(name, color):
    size = 128
    image = Image.new('RGB', (size, size))
    for y in range(size):
        for x in range(size):
            grain = randomizer.uniform(-13, 13)
            for frequency, amplitude in [(2, 9), (5, 7), (13, 4)]:
                grain += amplitude * math.sin(TAU * (frequency * x + y) / size) * math.cos(TAU * (frequency * y - x) / size)
            image.putpixel((x, y), tuple(max(0, min(255, round(c + grain))) for c in color))
    image.save(ROOT / f'{name}.png', optimize=True)


for name, color in [('grass', (102, 128, 73)), ('dirt', (124, 93, 67)), ('rock', (114, 113, 109))]:
    texture(name, color)

sky = Image.new('RGB', (8, 128))
for y in range(128):
    t = y / 127
    rgb = tuple(round(a * (1 - t) + b * t) for a, b in zip((65, 123, 186), (220, 233, 237)))
    for x in range(8):
        sky.putpixel((x, y), rgb)
sky.save(ROOT / 'sky.png', optimize=True)


def sprite(name, color, shape):
    size = 64
    image = Image.new('RGBA', (size, size))
    for y in range(size):
        for x in range(size):
            u, v = (x + 0.5 - size / 2) / (size / 2), (y + 0.5 - size / 2) / (size / 2)
            r = math.hypot(u, v)
            angle = math.atan2(v, u)
            alpha = shape(r, angle, u, v) * max(0, min(1, (1 - r) * 6))
            image.putpixel((x, y), (*color, round(255 * max(0, min(1, alpha)))))
    image.save(ROOT / f'{name}.png', optimize=True)


sprite('fire', (255, 163, 40), lambda r, a, u, v: math.exp(-4 * (u*u*1.6 + (v-.10)**2)) * (0.8 + .2*math.cos(9*a+4*r)))
sprite('smoke', (171, 177, 177), lambda r, a, u, v: math.exp(-3*r*r) * (.66 + .15*math.sin(5*a+9*r)))
sprite('glow', (255, 255, 255), lambda r, a, u, v: math.exp(-7*r*r))
sprite('energy', (105, 212, 255), lambda r, a, u, v: math.exp(-8*r*r) + .25*math.exp(-60*(r-.5)**2))
sprite('splash', (149, 222, 246), lambda r, a, u, v: math.exp(-32*(r-.45)**2) * (.45 + .55*abs(math.sin(8*a))))
sprite('impact', (255, 220, 147), lambda r, a, u, v: math.exp(-4*r*r) * abs(math.cos(7*a))**5)


def rock(index):
    """Small flattened irregular octahedron, flat triangle normals, glTF binary."""
    rng = random.Random(120 + index)
    top = (rng.uniform(-.15, .15), .45 + index*.08, rng.uniform(-.1, .1))
    bottom = (0, -.38, 0)
    ring = []
    for i in range(7):
        angle = TAU * i / 7
        radius = rng.uniform(.78, 1.02)
        ring.append((radius * math.cos(angle), rng.uniform(-.12, .12), radius * math.sin(angle) * (1 - .15 * index)))
    positions, normals = [], []
    for i in range(7):
        for triangle in [(top, ring[(i+1)%7], ring[i]), (bottom, ring[i], ring[(i+1)%7])]:
            p, q, r = triangle
            a = [q[j] - p[j] for j in range(3)]
            b = [r[j] - p[j] for j in range(3)]
            n = (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
            norm = math.hypot(*n)
            positions.extend(triangle)
            normals.extend([tuple(v/norm for v in n)] * 3)
    buffer = b''.join(struct.pack('<3f', *v) for v in positions + normals)
    length = len(positions) * 12
    asset = {
        'asset': {'version': '2.0', 'generator': 'WEP original procedural assets'},
        'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0}],
        'meshes': [{'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1}}]}],
        'buffers': [{'byteLength': len(buffer)}],
        'bufferViews': [{'buffer': 0, 'byteOffset': offset, 'byteLength': length, 'target': 34962} for offset in [0, length]],
        'accessors': [
            {'bufferView': 0, 'componentType': 5126, 'count': len(positions), 'type': 'VEC3',
             'min': [min(v[j] for v in positions) for j in range(3)], 'max': [max(v[j] for v in positions) for j in range(3)]},
            {'bufferView': 1, 'componentType': 5126, 'count': len(normals), 'type': 'VEC3'},
        ],
    }
    header = json.dumps(asset, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    chunks = struct.pack('<I4s', len(header), b'JSON') + header + struct.pack('<I4s', len(buffer), b'BIN\0') + buffer
    (ROOT / f'rock-{index+1}.glb').write_bytes(struct.pack('<4sII', b'glTF', 2, 12+len(chunks)) + chunks)


for i in range(3):
    rock(i)


def sound(name, duration, sample):
    rate = 22050
    frames = []
    previous = 0.0
    rng = random.Random(name)
    for i in range(round(duration * rate)):
        t = i / rate
        white = rng.uniform(-1, 1)
        previous = .82 * previous + .18 * white
        attack = min(1, t / .008)
        release = min(1, (duration-t) / .04)
        value = sample(t, white, previous) * attack * release * .65
        frames.append(struct.pack('<h', round(32767 * max(-1, min(1, value)))))
    with wave.open(str(ROOT / f'{name}.wav'), 'wb') as file:
        file.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        file.writeframes(b''.join(frames))


sound('footstep', .20, lambda t, w, n: (.45*w + .8*n) * math.exp(-15*t))
sound('impact-sound', .27, lambda t, w, n: (.3*w + .6*math.sin(TAU*100*t)) * math.exp(-18*t))
sound('cast', .38, lambda t, w, n: (.6*math.sin(TAU*(190*t+720*t*t))+.15*n) * math.exp(-5*t))
sound('fire-sound', .7, lambda t, w, n: .75*n+.12*w*(.5+.5*math.sin(TAU*19*t)))
sound('energy-sound', .55, lambda t, w, n: (.4*math.sin(TAU*(510*t-180*t*t))+.24*math.sin(TAU*750*t)) * math.exp(-5*t))
sound('create-sound', .35, lambda t, w, n: (.44*math.sin(TAU*(90*t+650*t*t))+.25*n) * math.exp(-5*t))
sound('destroy-sound', .28, lambda t, w, n: (.55*w+.6*n) * math.exp(-10*t))

print(f'Generated {len(list(ROOT.iterdir()))} local files.')

# Local asset manifest

All 20 binary assets are original deterministic procedural output prepared for this sandbox. They were generated with `sandbox/tools/generate_assets.py` using existing Python/Pillow and ordinary sound-effect synthesis. No third-party asset packs, textures, game content, recordings or model downloads are included. The generated asset outputs are provided under [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/); no attribution is required. The source is local; no external source URL exists for any item. Vite copies all files to `sandbox/dist/assets/` for offline use.

Paths relative to repository root. Source (same for every item) is [`sandbox/tools/generate_assets.py`](../../sandbox/tools/generate_assets.py). Optional regeneration: `python sandbox/tools/generate_assets.py` (requires existing Pillow, no runtime dependency).

| Local file | Purpose / format | Source URL | License | Attribution | Bytes |
|---|---|---|---|---|---:|
| `sandbox/public/assets/grass.png` | Grass tile 128×128 RGB | Local generator | CC0-1.0 | None | 17,350 |
| `sandbox/public/assets/dirt.png` | Dirt tile 128×128 RGB | Local generator | CC0-1.0 | None | 17,259 |
| `sandbox/public/assets/rock.png` | Rock tile 128×128 RGB | Local generator | CC0-1.0 | None | 17,249 |
| `sandbox/public/assets/sky.png` | Lightweight sky gradient 8×128 RGB | Local generator | CC0-1.0 | None | 179 |
| `sandbox/public/assets/rock-1.glb` | Faceted rock, 14 triangles | Local generator | CC0-1.0 | None | 1,648 |
| `sandbox/public/assets/rock-2.glb` | Faceted rock, 14 triangles | Local generator | CC0-1.0 | None | 1,648 |
| `sandbox/public/assets/rock-3.glb` | Faceted rock, 14 triangles | Local generator | CC0-1.0 | None | 1,648 |
| `sandbox/public/assets/fire.png` | Orange fire particle 64×64 RGBA | Local generator | CC0-1.0 | None | 2,285 |
| `sandbox/public/assets/smoke.png` | Soft smoke particle 64×64 RGBA | Local generator | CC0-1.0 | None | 2,222 |
| `sandbox/public/assets/glow.png` | White glow / projectile sprite 64×64 RGBA | Local generator | CC0-1.0 | None | 1,367 |
| `sandbox/public/assets/energy.png` | Blue magical energy particle 64×64 RGBA | Local generator | CC0-1.0 | None | 1,503 |
| `sandbox/public/assets/splash.png` | Water splash ring 64×64 RGBA | Local generator | CC0-1.0 | None | 2,673 |
| `sandbox/public/assets/impact.png` | Radial impact sprite 64×64 RGBA | Local generator | CC0-1.0 | None | 2,719 |
| `sandbox/public/assets/footstep.wav` | Short granular footstep | Local generator | CC0-1.0 | None | 8,864 |
| `sandbox/public/assets/impact-sound.wav` | Short thud on object impact | Local generator | CC0-1.0 | None | 11,952 |
| `sandbox/public/assets/cast.wav` | Rising casting sound | Local generator | CC0-1.0 | None | 16,802 |
| `sandbox/public/assets/fire-sound.wav` | Short crackling fire cue | Local generator | CC0-1.0 | None | 30,914 |
| `sandbox/public/assets/energy-sound.wav` | Magical energy cue | Local generator | CC0-1.0 | None | 24,300 |
| `sandbox/public/assets/create-sound.wav` | Object creation cue | Local generator | CC0-1.0 | None | 15,478 |
| `sandbox/public/assets/destroy-sound.wav` | Object disappearance cue | Local generator | CC0-1.0 | None | 12,392 |
| **Total** | **20 assets (186.0 KiB)** | | | | **190,452** |

## Usage

- `new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'assets/grass.png')`; set `THREE.SRGBColorSpace` for color textures, `RepeatWrapping` and UV repeat for tiles. Sky gradient can be mapped on a simple plane/dome or replaced with scene color/fog. No sky cubemap is required.
- Use `GLTFLoader` from `three/addons/loaders/GLTFLoader.js` for the three tiny rock meshes. They have flat triangle normals and no embedded texture or UV, so assign a shared flat material or use Three primitive geometry + rock texture where desired. Scale to WEP geometry bounds and use inexpensive collider proxies. Do not equate arbitrary visual mesh volume with WEP mass.
- Use alpha sprites with transparent material, limited overdraw and short lifetime; glow/energy can use additive blend. Fire/Smoke are representations of existing WEP states. No separate projectile asset is required.
- WAV files are mono 16-bit PCM at 22.05 kHz, each under 0.7 seconds. Local WAV is smaller than adding an audio codec/tool pipeline. Trigger after an actual committed spell or physical event, and start audio only after player interaction. Fire cue is a short sample to repeat/fade only if desired.

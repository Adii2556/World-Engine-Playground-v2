# Environment and technology

## Actual machine and tools

| Item | Verified observation |
|---|---|
| OS | Windows 11 Pro (Node OS API) |
| CPU | Intel Core i5-13420H, 8 logical processors |
| RAM | 16,869,138,432 bytes (15.7 GiB usable); about 7.2 GiB available at inspection |
| GPU | NVIDIA GeForce RTX 3050 6GB Laptop GPU, 6,144 MiB, driver 621.47 (`nvidia-smi`) |
| Storage | C: about 155.7 GiB available at inspection (Node filesystem stat) |
| Node / npm / Git | 24.22.1 / 11.19.1 / 2.55.0.windows.5 |
| Browser | Installed Chrome 159.0.8154.113 and Edge 159.0.4402.78; Playwright uses Chrome by default |
| Python | Installed at `C:\Python315\python.exe`; Pillow 13.0.0 available for optional asset regeneration |
| Other installation | Blender not discovered on PATH or in standard Program Files; unnecessary for procedural geometry and supplied GLBs, so no install. Existing Visual Studio and .NET are present; not needed. |

CIM hardware queries were blocked by the environment, so machine data came from Node and NVIDIA's utility. No system settings or global installations were changed. Local dev port 5174 and preview 4174 are configured strict and bound to loopback. Both were exercised. The existing WEP commands remain independent.

## Chosen stack and versions

| Component | Installed/version | Decision |
|---|---|---|
| TypeScript | 5.9.3 | Same language and strict options as WEP, direct import of core |
| Three.js / @types/three | 0.188.0 / 0.188.0 | One lightweight WebGL 2 renderer, built-in geometry, lights, texture/GLB loaders and instancing |
| Rapier 3D | `@dimforge/rapier3d-compat` 0.21.0 | One 3D physics authority; asynchronous `await RAPIER.init()`, bundled WASM, character controller and event queue. Compat release avoids extra WASM-loading plugins. |
| Vite | 7.3.8 | Dedicated root/config in `sandbox`, local relative build, no changes to original offline HTML plugin |
| CodeMirror / DOM | Existing package lock | Reuse WEP editor with simple DOM overlay, no second framework |
| Vitest / Playwright | 3.2.7 / 1.66.1 | Original tests plus scoped sandbox browser diagnostics; existing Chrome reused |
| Terrain / persistence | Native seeded math / browser localStorage | Flat chunks and spell records need no noise package, database or backend |
| Assets | Local PNG/GLB/WAV | Assets copied by Vite from `sandbox/public/assets/`, no remote runtime URL |

Three.js, its type definitions and Rapier are exact-pinned in root `package.json` and `package-lock.json`. Only these primary dependencies were installed. Additional entries in the lockfile are their type-package dependencies. Three's MIT and Rapier's Apache-2.0 package licenses are recorded by npm. No alternate renderer/physics engine, desktop editor, or extra browser binary was installed. See the official [Three WebGL renderer](https://threejs.org/docs/pages/WebGLRenderer) and [Rapier initialization guide](https://www.rapier.rs/docs/user_guides/javascript/getting_started_js/).

## Commands and verification

Run from repository root.

| Command | Purpose |
|---|---|
| `npm run sandbox:dev` | Loopback hot-reload at `http://127.0.0.1:5174` |
| `npm run sandbox:build` | `tsc --noEmit -p sandbox/tsconfig.json`, then Vite output in `sandbox/dist` |
| `npm run sandbox:preview` | Standalone local build at `http://127.0.0.1:4174` |
| `npm run sandbox:test` | Browser tests against auto-started preview, build first |
| `$env:WEP_SANDBOX_TEST_MODE='dev'; npm run sandbox:test; Remove-Item Env:WEP_SANDBOX_TEST_MODE` | Same checks against the auto-started development server (PowerShell) |
| `npm test` | Existing WEP 340 Vitest tests, 27 suites |
| `npm run build` | Existing WEP types and build to root `dist/index.html` |
| `npm run test:browser` | Existing WEP 31 Playwright browser tests, requires root build |

### Smoke evidence

Production diagnostic passed with external requests blocked by the browser test. WebGL 2.0, ANGLE on NVIDIA RTX 3050 (Direct3D 11); 2 real draw calls, center RGBA `[205,134,74,255]`. Rapier 0.21.0 simulated 180 fixed 1/60-second steps, resulting height `0.4999300539493561` m for a radius 0.5 m sphere and vertical velocity 0 m/s. The diagnostic ran `Create(Water, Quantity=1)` and `Print(Observe(W.Mass))` via the actual compiler and Machine, adding one entity and spending `1.8336293198189821` ME. The scene is a bounded static diagnostic, not gameplay.

Final sandbox Playwright runs completed successfully in both modes: **2/2 production preview, 2/2 development server**. The second test verifies each of the 20 locally served asset files, decoding PNG/WAV and checking GLB structure. The direct catalog audit found **52/52 signatures** in the integration table. All three multiline acceptance spells, plus the example creation and loop, compiled with the original WEP compiler.

Restricted Codex process isolation initially left the managed Playwright preview running after successful assertions and prevented a separately launched browser from reaching a dev server. The final two runs used an approved normal Windows process context and exited cleanly, including server shutdown. If this occurs in an agent's restricted environment, run the browser tests from its approved ordinary local terminal context.

Original WEP regression passed **340/340 Vitest**, **31/31 Playwright** and `npm run build`. Original application source was not modified. Root build remains a standalone HTML (571.10 kB). Sandbox build succeeds with a Vite conventional large-chunk warning (combined renderer, WASM and runtime, 4.94 MB raw / 1.80 MB gzip). This is acceptable for a local game; revisit only if startup measurement warrants it. npm emitted a notice about existing esbuild postinstall approval configuration; actual type-check and both Vite builds succeeded without changing it.

## Performance guidance for Phase B

- Target 60 FPS at 1080p on the inspected laptop (unmeasured for the game). Use `performance.now()` or Playwright data for a 30–60 second walk/cast stress sample, report median and worst frame/sample, count active Rapier bodies and draw calls. Make target evidence explicit in HANDOVER.
- Start at DPR `Math.min(devicePixelRatio, 1.5)`, no post-processing, modest far plane and fog. One hemispheric + directional light, disable or cap shadows. Batch static rock meshes using `InstancedMesh` where warranted; share geometry/material and reuse or dispose by reference count.
- Seed chunk generation with integer chunk coordinates. Initial suggestion 32 m chunks, 5×5 loaded neighborhood, 4–8 rocks per chunk (100–200 active rocks). Keep terrain colliders static and recycle chunks; deterministic slots and destruction tombstones. Keep a cap on active bodies (initial 256) and never recycle live supplied IDs. Bound particle counts (e.g. 256–512), pool effect meshes/sprites and use short lifetimes.
- Fixed nominal 60 Hz physics accumulator, clamp elapsed wall time (e.g. 0.1 s) and catch-up steps (max 4–6). Use Rapier sleeping, CCD selectively for fast meaningful projectiles. Treat excessively high or nonrepresentable spell requests as explicit host limitations before charging. Keep body mass correct; no every-frame mass or collider rebuild.
- Use 2–4 ms cast-work slice with instruction cap per frame and Machine's total budget. Bound world registry and list size; huge input/queries require a preflight limit and clear error. Avoid `run()` on player code. Compile when requested, don't perform compilation and scans every frame, and reuse actual WEP pricing. Use the existing world clock for ME even without live activations.
- Free created bodies and colliders, event queues/world on reset, input listeners, textures, materials, geometries and editor on teardown. Repeated Vite hot reload should not accumulate scenes. Verify memory/handle counts level off when revisiting chunks. Do not add a worker pool or complex ECS before measurements demand one.

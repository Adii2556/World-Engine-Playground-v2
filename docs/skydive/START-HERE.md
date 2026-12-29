# Start here — WEP 3D sandbox

**The sandbox is playable.** Read the [player guide](USER-GUIDE.md) for controls and spells and [Phase 3](PHASE-3.md) for current results, operation coverage and model limits. The historical preparation and implementation plans below document the earlier checkpoints.

- Repository `C:\Users\adity\Documents\ChatGPT\World Engine Playground`
- Branch `sandbox/3d-phase-a`, branched from `audit/milestones-0-16` at `8e279262d24cef2169dc215417b560fd1df7a90d`.
- From repository root (PowerShell), run `npm run sandbox:dev`. Open http://127.0.0.1:5174 and click Enter field.
- `npm run sandbox:build` type-checks and builds to `sandbox/dist/`.
- `npm run sandbox:test` tests the built sandbox via a managed local preview. Build first; stop any manual preview before testing.
- `npm run sandbox:preview` serves the built sandbox on http://127.0.0.1:4174.
- `npm test`, `npm run build`, `npm run test:browser` verify the original WEP (build before browser tests).

Dependencies are installed in root `node_modules`. If absent, run `npm ci` in the repository root. No CDN, backend or asset downloads are needed at gameplay time.

## Essential paths

| Location | Purpose |
|---|---|
| `sandbox/index.html`, `sandbox/src/main.ts` | Diagnostic entry and starting shell |
| `sandbox/src/` | Add the WEP/physics adapter and game modules here (e.g. `wep-adapter.ts`) |
| `sandbox/vite.config.ts`, `sandbox/tsconfig.json` | Isolated application build |
| `sandbox/public/assets/` | Small original local asset library |
| `sandbox/tests/` | Browser diagnostics; extend with gameplay tests |
| `src/language/catalog.ts`, `compiler.ts` | Complete DSL API and actual compiler |
| `src/engine/runtime.ts`, `native.ts`, `energy.ts`, `special.ts` | Runtime, operations and magical pricing |
| `src/world/simulation.ts`, `model.ts`, `stabilization.ts` | Clock, identities, physics seam and energy upkeep |
| `src/playground/editor.ts`, `src/scenarios/library.ts` | Reusable `SpellEditor` and real sample spells |

## Implementation order

P0: world, first-person movement/collisions, editor, genuine WEP spell affecting a physical rock, visible ME and error feedback. Next add chunk recycling, save/equip, creation and detection, temporary matter and effects. Refer to the integration plan before editing core code. The critical task is making Rapier the sole physical stepper while retaining the WEP clock and charging logic. The headless engine currently steps its own movement and collision solver, so a small explicit seam is needed.

- [Environment and technology](ENVIRONMENT.md)
- [WEP integration and operation map](WEP-INTEGRATION.md)
- [60-minute implementation plan](IMPLEMENTATION-PLAN.md)
- [Local assets](ASSET-MANIFEST.md)
- [Acceptance tests](ACCEPTANCE-TESTS.md)
- [Fill in this handover](HANDOVER.md)

Keep the original WEP build functional. Stop adding features at minute 55. Record actual results, unresolved issues and a local Git checkpoint. No push or deployment.

Preparation smoke checks passed on both dev and preview; no dependency or asset setup remains. The scaffold checkpoint is `0dbb1b7`. The final documentation checkpoint is the branch tip at the start of your session.

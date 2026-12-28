# Skydive to Codex: 3D sandbox handover

Implemented on sandbox/3d-phase-a on 2026-12-28. This is a playable WEP integration. Checkpoint and final regression results appear below.

## Launch and controls
From the repo root run `npm run sandbox:dev` and open http://127.0.0.1:5174. WASD, mouse, Space, Shift; E opens the editor, F casts, 1-4 cast slots, M mutes. Esc releases pointer lock. Original WEP: `npm run dev`.

## Architecture and scope
`sandbox/src/game-world.ts` bridges WEP and Rapier; `game-scene.ts` renders; `main.ts` handles UI and persistence. Rapier alone steps bodies; WEP compiler, Machine, costs, native operations, rules and clock remain authoritative.
Physics is read before every instruction and committed WEP diffs reconcile once. External-clock hooks avoid duplicate stepping. WEP [x,y,z] maps to Rapier {x,y:z,z:-y}.

`chunk-stream.ts` streams deterministic flat terrain and varied rocks with stable IDs and modified/destroyed state. Independent unloaded bodies pause; spell references and supplied/linked entities stay pinned and receive WEP upkeep.
Radius searches crossing the complete resident domain are rejected before payment. World/ME/archive snapshots auto-save locally every 10 seconds and on pagehide when idle; active VMs are not resumed. Spell library and four slots persist separately.

## Implemented gameplay and operation scope
First-person WASD, mouse look, sprint, jump, gravity and Rapier contacts; deterministic streaming, local persistent changes, editor with WEP compiler/runtime, errors/logs, bounded sliced execution and interruption. Spell library, four quick slots, particles and bounded audio pools are wired to real events.
Supported: Observe/Search and Print, Modify.Move, velocity and ApplyForce, Create Ground and Water, Destroy, ReleaseStabilization, bounded Transform, Condition, ApplyLoad and TransferEnergy, plus Bind/Unbind. WEP validates costs and laws. Unsupported or out-of-domain operations are rejected before mutation/payment. Water is a cohesive rigid proxy, not fluid simulation; structural failure has no fracture visual.

## Verification and limitations
Browser playtested movement, jump, contacts, editor, compilation errors, loop budget and interruption, movement/force acceptance spells, creation/release, destruction, transform, load, condition, transfer, spell slots and reload persistence.
Early movement spell spent 4.280 ME; force printed (2,0,0) and spent 1.109 ME. Later builds were also played. Reduced-viewport RTX 3050 spot check showed 141-144 fps, not a sustained stress test.
Full Vitest at 19:34: 35 files, 413 passed. Earlier original WEP browser regression 31/31 and sandbox browser 5/5 passed before later changes. Edge console showed a favicon 404; three messages were hidden. Production bundle is about 5.4 MB with a Vite chunk-size warning.
Archive and visited-set memory grow with exploration; localStorage quota may disable autosave. Unloaded independent bodies pause, searches without radius cover only residents, and active casts do not resume. Audio cues are wired but not audited by ear.
Execution slices at 160 instructions or about 3 ms per frame, capped at 20,000. Bound interruption follows WEP rules; previously committed operations remain on failure. HUD upkeep is cumulative stabilization, reinforcement and spacetime paid, not a rate.

## Continuation
Read START-HERE.md, WEP-INTEGRATION.md and ACCEPTANCE-TESTS.md. Run `npm test`, `npm run sandbox:build`, `npm run sandbox:test`, `npm run build`, and `npm run test:browser`. Reproduce manual spells before extending the bridge.
Priorities: test long travel, quota failure, supply loss, active-cast streaming, rotated shapes and high velocities. Profile sustained play, improve UI/audio, and extend WEP laws with preflight guards and oracle tests. Never enable WEP physics alongside Rapier.

## Final checkpoint
Implementation checkpoint: `1c8de56392e44561cd4fc08cada9a27438273fdf` on `sandbox/3d-phase-a`. Preexisting untracked `docs/skydive.zip` was left untouched.
Final regression: `npm test` 35 files, 415 passed; `npm run sandbox:build` and `npm run build` passed. `npm run sandbox:test` passed 5/5 and `npm run test:browser` passed 31/31. Whitespace-only test cleanup followed.
`rock-visuals.ts` is an unintegrated, unverified asset-loader experiment; the current scene uses procedural meshes. Supported operation/property allowlists and preflight limits are in `game-world.ts`. Default player mastery/control is 0.95/0.95.
Post-checkpoint browser: Ground creation plus TransferEnergy spent 4.226 ME; cumulative upkeep climbed from 5.14 to 10.68 ME as balance fell. TransferEnergy(0) and ReleaseStabilization removed the test object for 1.088 ME.
Deferred: permanent stabilization and reconstruction, fluid behavior, collision-driven structural failure and many WEP operations. Unsupported operations are rejected before mutation and payment.
Latest Edge console at all levels showed Vite connect messages and one 119 ms requestAnimationFrame violation; no visible runtime errors. Issues listed four form-field id/name warnings. The earlier favicon 404 was observed on a prior reload.
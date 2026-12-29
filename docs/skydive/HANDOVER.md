# Skydive to Codex: 3D sandbox handover

Implemented on sandbox/3d-phase-a on 2026-12-28. This is a playable WEP integration. Checkpoint and final regression results appear below.

For the current finalization, operation support and actual latest verification, see [Phase 3](PHASE-3.md) and the [player guide](USER-GUIDE.md). The following records the historical Skydive and recovery checkpoints.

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

## Recovery verification — magic particles

The interrupted particle task was already incorporated in `1c8de56`. `MagicFx` uses one instanced mesh, 128 reusable particle slots and four short, differently colored visual bursts. Its six original pool tests passed, including saturation, recycling and GPU resource disposal.

The initial integration emitted create and cast particles from sliced operation logs. Recovery now captures event positions at the successful WEP/Rapier reconciliation, including the last physical position of released or destroyed matter and material removed by loss of stabilization. Rapier collision starts with a positive solver impulse supply the impact position. Up to 32 pending events are held until `main.ts` drains them to `GameScene.emitMagicFx` before rendering. The particle pool and existing ring cue remain separately bounded.

Ten focused tests passed, including actual WEP creation, movement, release in one cast, failed creation without a visual event, clock-driven loss, queue saturation without lost world mutations, and a real Rapier impact without repeated resting-contact cues. These cues are cosmetic. Structural impact damage remains deferred.

## Recovery verification — Water representation

The interrupted standalone nonsolid visual helper is superseded by Skydive's integrated Water parcel. `SandboxWorld` uses the prepared WEP entity and Rapier body mass/shape, `GameScene.sync()` supplies the translucent Water mesh keyed by WEP identity, and the existing clock handles supplier charging and release. The geometry is rebuilt on paid transforms and disposed on replacement or removal. The shared Water material is disposed with the scene.

The recovery tests execute the unchanged `water_creation` library source, compare its fee with an independent WEP `Machine`, verify the 2 kg parcel and 0.002 m³ volume, then exercise a paid transform, upkeep and release through the existing mesh lifecycle. The renderer and texture loading are stubbed for this Node test; the Three scene, geometry, materials, WEP and Rapier are real. Seven targeted cases and both TypeScript configurations passed.

Corrected one gap: `SandboxWorld.validateAction()` now rejects ice and vapor creation before charging, using the active Water material's configured melting/boiling boundaries. The melting point belongs to the liquid phase and the boiling point belongs to the warmer phase, following WEP's transition convention. Air, Fire, Energy, thermal modification, and plane-shaped matter remain deferred. The supported Water parcel is a cohesive rigid approximation with gravity and contacts; fluid flow and phase-specific visuals remain deferred.

## Recovery verification — bridge transactions

The interrupted bridge suite was already incorporated in `1c8de56`. All 24 recovered cases passed, including rejected-operation snapshots, exact consecutive impulses/moves, paused casts, reserve/output failures and real collider/upkeep removal. Skydive had fixed the originally reproduced stale-body observation by mirroring Rapier before each instruction.

Additional testing reproduced a paid streamed creation throwing in `ChunkStream.update()` after committing at `Position=(Pow(10,20),0,3)`. Prepared spell positions are now checked against the streamed horizontal coordinate limit of ±65,536 m before WEP prepares payment, bounding single-precision spacing below 1 cm and keeping chunk coordinates valid. Four rejection cases and a successful boundary creation were added. The focused bridge/clock run passed all 55 tests, including 29 edge cases.

## Recovery verification — chunk streaming

Skydive had integrated the interrupted chunk module and archive, but fresh worlds still ran the original arena generator alongside the stream, producing duplicate `Ground sample` rocks. The stream is now the sole fresh-world generator. Existing snapshot records retain their allocated identities and history. The initial 3×3 neighborhood contains 36 rock slots and nine ground colliders, with a maximum of 80 live WEP entities including the player and supplied effects.

Streaming now runs after Rapier steps and committed WEP operations, including supply loss. Active machine references remain pinned until their casts finish. Three renders one ground tile per loaded collider with shared geometry and material, and recycles tiles on travel. Snapshot loading validates the slot history, active/dormant identity uniqueness and complete WEP state before attaching bodies. The editor shows the current complete detection radius; omitting Radius searches the resident registry.

All seven recovered chunk tests and four new host tests passed. The host tests cover 2,560 fixed Rapier ticks across positive and negative chunk boundaries, moved and destroyed identities, offscreen stabilization and release, live-cast pinning, invalid archives, and matching WEP/body/collider/mesh counts. Archived independent bodies retain their last synchronized state until loaded again; archive storage continues to grow with exploration.

## Recovery verification — spell management

The spell library and its eleven unit tests were already included in `1c8de56`. Kept the existing versioned localStorage schema, separate from the original WEP workspace, with up to 20 custom spells and four slots. The module owns saved source and draft management. The host continues to use the real WEP compiler and Machine for every cast.

Corrected the remaining host feedback gap: unassigned and busy quick-cast errors now appear in the visible cast HUD, which also displays the four slot assignments. Draft casts use the same guarded dispatcher as equipped and slot casts. The host shares the library's focused-input check for gameplay shortcuts.

The new browser regression verifies saving invalid source, reload persistence, slot assignment, canceled and accepted unsaved-draft switches, suppressed typing shortcuts, visible empty-slot feedback, actual compile rejection, a successful slot cast and deletion clearing the equipped and assigned references. The final recovery run passed 435 unit/integration tests, both production builds, all 31 original WEP browser cases and all six sandbox browser cases.

# 60-minute implementation plan

Use the new branch. Prioritize the P0 loop, keep Phase A smoke reproducible until replacing it with equivalent gameplay checks. All source changes should preserve the original desktop WEP. See [WEP integration](WEP-INTEGRATION.md) for the exact clock seam and operation table.

| Time | Deliverable | Exit check / fallback |
|---|---|---|
| 0–5 min | Launch diagnostic, scan START-HERE and integration map. Inspect `sandbox/src/main.ts`, `Machine`, `advance` and `SpellEditor`. | Diagnostic PASS. Do not spend time selecting stacks/assets. |
| 5–15 min | World: Three scene, camera, static terrain collider, seeded rock generation, visible ground/sky, basic lights. Map natural `Ground sample` entities to rock bodies (mass calculated by WEP). | Rocks begin at valid positions and settle on terrain. Use primitives with local textures or GLBs; one terrain tile first if necessary. |
| 15–25 min | Player: pointer lock, WASD, jump/sprint, gravity, capsule and colliders. Set Self position/direction from physics and camera. | Player cannot sink through ground/rocks; can push movable stones, look in all directions. Use dynamic capsule with locked rotations and movement velocity, or Rapier character controller with manual vertical motion. |
| 25–40 min | Runtime: stable dictionary and coordinate map, native-step reconciliation, shared-world ME and clock seam; real `Observe.Detect` + `Modify.ApplyForce`/`Modify.Move`, `Observe`/`Print`. | Cast actual library-derived spell at a rock, watch it move and ME debit; invalid spell shows diagnostic. Avoid full operation rewrite. Add Create/Destroy and upkeep after movement if time allows. |
| 40–50 min | Add CodeMirror `SpellEditor` or small textarea fallback with compile errors, source save/equip/cast; pause pointer lock while typing. Add visual cue after committed operations. Continue creation, disappearance, chunk recycling as feasible. | User can type and cast real source, edit saved spells; new temporary mass registers in WEP, Rapier, Three and is removed on release. If CodeMirror takes too long, a usable editor/textarea with compiler errors fulfills the basic interaction. |
| 50–55 min | Test P0 plus achieved P1 via [acceptance checklist](ACCEPTANCE-TESTS.md). Fix pointer lock, physics, ID, debit or editor blockers. | Representative real spell succeeds; loop limits do not freeze input; app launch remains stable. |
| 55–60 min | Stop adding features. Build both apps, run focused tests, record reproduction instructions, known limitations and local checkpoint. | Stable launch; no fabricated passes. Update HANDOVER with final commit hash and exact next tasks. |

## P0 — mandatory

- Game startup, first-person renderer, ground/rocks, controls, gravity and physical collisions.
- In-game source editor, valid/invalid WEP compilation, runtime `Machine` activation, at least one paid spell visibly interacting with a physical object, live ME and runtime feedback.
- Bounded cast work and stable application. Preserve root WEP.

## P1 — important

- Seeded terrain chunks load/unload, stable ID persistence, additional paid operations, temporary matter and faithful shared-clock upkeep.
- Save/edit/equip/cast spells, object detection with documented streaming boundary, basic effects, consistent geometry and material state.
- Clear errors and interrupt handling; bind semantics preserved. Prefer supporting the most natural operations rather than shallow support for advanced ones.

## P2 — optional

- Visual/audio improvements using manifest assets, structural impact damage, energy storage/reinforcement, advanced spacetime and biology when accurately supported. Defer unsupported operations with clear runtime errors before mutation/payment.

Definition of done for P0 is actual player-controlled movement and collision plus actual WEP-compiled spell visibly affecting a physical rock with normal energy validation. A diagnostic scene or hardcoded cast is insufficient. Definition of done for P1 includes playing in a continuing world, saved custom source, safe object lifecycle and demonstrated upkeep. If time is short, leave remaining operations accurately listed in HANDOVER and prioritize buildable end-to-end gameplay.

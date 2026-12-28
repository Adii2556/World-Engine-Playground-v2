# Acceptance tests for implementation

Run root tests and the scoped sandbox test command. The Phase A diagnostic has its own automated tests. The following are Phase B/C gameplay checks, currently pending. Mark exact results in HANDOVER and automate the most fragile interactions where time allows. Use ordinary default rules and report any test-only law adjustments. These spells use the real language catalog and existing example idioms.

## P0 mandatory

| Check | Procedure and expected result |
|---|---|
| Startup | `npm run sandbox:dev` then open 5174. No fatal page error; rendered player world, one terrain collider, visible rocks. Build/preview offline; block all non-loopback requests. |
| Ground and rocks | Start a fresh seed. Ground is flat, procedural rocks look varied and have distinct WEP IDs, consistent mass/density/dimensions. Rapier settles rocks above ground and no body falls indefinitely. |
| Movement and mouse | Click to acquire pointer lock. W/S move forward/back relative to view, A/D strafe, mouse rotates pitch/yaw, sprint faster than walk. Escape/editor releases capture; return to game works. |
| Gravity, jump, collisions | Jump from rest; apex and landing occur, no ground tunneling. Attempt to walk into a rock; no pass-through, movable rock responds appropriately. Throw one rock into another; both obey Rapier contact response. |
| Editor | Open editor, type, compile and cast; movement/pointer lock disabled while typing, then resume. Display compiler errors using location and runtime messages with source line. |
| Valid spell & detection | Run library entry `object_detection`. Its `Observe.Detect(Radius=10)` produces actual entity refs; Print count/identity matches nearby WEP registry and includes Self within radius. |
| Move rock and energy | Ensure `Ground sample` is within 10 m. Run the spell below. Target moves upward, velocity becomes nonzero and ME decreases by actual cast quote. On stepping, gravity returns it to ground. Compare physical ID and WEP Position/Velocity after physics. |
| Invalid spell | Library `identity_check` tries to assign `Self`. Compiler rejects, no change to world or ME. `Observe.Search(Name="No such rock").First` fails cleanly at runtime. |
| Infinite-loop safety | Cast `while true { x = 1 }` (or `while true { Print("loop") }`). Frame/input remains responsive, instruction budget or ME cap terminates; no runaway activations/logs. |
| Root regression | `npm test`, `npm run build`, `npm run test:browser`. Existing desktop WEP operates independently. |

Movement spell adapted from library `levitation`, targeting the same named natural stock used by `blueprint_copy`.

```text
R = Observe.Search(Name="Ground sample", Radius=10).First
Modify.Move(R, Up * 1.5)
Modify(R.Velocity, Up * 0.2)
Print(Observe(R.Position))
```

Additional force check adapted from `impulse_trial`, using a light rock or scale force to the test rock's mass.

```text
R = Observe.Search(Name="Ground sample", Radius=10).First
kg = Observe(R.Mass)
Modify.ApplyForce(R, Right * kg * 2, Duration=1)
Print(Observe(R.Velocity))
```

Use a rock light enough for the normal ME/output fee. Verify expected instantaneous change in WEP X velocity is +2 m/s before the next physics step and no double impulse. Natural collision/gravity may change the later reading.

## P1 — important after P0

| Check | Procedure and expected result |
|---|---|
| Chunk streaming | Walk across several 32 m boundaries then return. Ground adjacent remains seamless. Bounded active body count; revisited slots same seed, touched/destroyed objects maintain history. Instance/collider handles cleaned. |
| Creation and identity | Library `water_creation` uses `W = Create(Water, Quantity=20)`; adapt to explicit visible position if necessary. 2 kg ordinary temporary matter, corresponding visual, ID and ME charged. Create small Ground with `Create(Ground, Mass=1, Name="Test stone", Position=Observe(Self.Position)+Up*2)`; actual positive-mass body falls and collides. |
| Save/equip | Save custom source under a name, edit, equip, cast, reload and verify selection/source persisted separately from root workspace. Invalid source may be saved but cannot execute. |
| Temporary matter release | Test explicit release below. Entity, collider and visual disappear immediately; no later upkeep on removed ID. |
| Continuous ME / insufficient supply | Create a small temporary body and leave cast completed. In a controlled fixture set caster recovery to zero and balance near reserve, or increase target stabilization coefficient using validated rules. Step clock across a shortage, verify actual world seconds, paid ledger and disappearance or contribution shrink at deadline. Never change default costs to make regular gameplay tests pass. |
| Interruption | Start long-running valid spell and request withdraw. Unbound activation stops, previous effects and supplies remain. `Modify.Bind(Self)` prevents withdrawal until unbound; maintain host reset fallback. Test library `withdrawal` in a bound fixture. |
| Multiple casts | If supported, two overlapping machines operate on same live world and share caster output/reserve; deterministic order and no duplicate IDs. |
| Resource cleanup | Repeated creation/destruction and chunk traversal, open/close editor, reset. Track body/mesh/particle counts and verify no steadily rising detached objects or event listeners. |
| Offline packaged build | `npm run sandbox:build`, `npm run sandbox:test`, then `npm run sandbox:preview`. Resource URLs remain local. |

```text
T = Create(Ground, Mass=1, Name="Short-lived rock")
Print(Observe(T.Mass))
Modify.ReleaseStabilization(T)
```

## Deferred/P2 verification

- Thermal: library `thermal_exchange` modifies temperature, pays physical heat and phase change, and keeps the reported property consistent with visuals if enabled. Water/air/fire may be visual approximations only.
- Reconstruction: use a small compatible natural Ground sample and `Create(Ground, Mass=0.25, RawMaterials=[R])`; donor shrinks with same ID or disappears when exhausted; output is permanent. Compare WEP tests.
- Structural: `Modify.ApplyLoad` on a supported solid must match `structuralLoad` condition and temporary destruction. Rapier impacts change movement once and use WEP structural rules if integrated. Reinforcement supply tested with veteran scenario and existing test fixtures.
- Spatial/temporal: library `portal`, `local_time` and WEP tests demonstrate actual supplied effects. Verify world-clock shortage removes effect, position/time semantics, preserved identity and original ME ledger. Mark unimplemented functions explicitly as deferred.
- Software performance: walk/cast for at least 30 seconds at 1080p, record observed frame times, chunk count, active rigid bodies. Verify steady state and report any stutter; target 60 FPS is a goal only.

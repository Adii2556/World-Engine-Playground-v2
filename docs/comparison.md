# Comparative audit before implementation

The baseline is the local Codex WEP workspace. The reference is the supplied DesignArena v2 ZIP. Codex passed 57 Vitest cases and seven browser cases. DesignArena passed all 20 engine cases when its bundled test entry point was compiled in isolation and run under Node. Its UI findings below come from source inspection.

| Feature | Codex baseline | DesignArena evidence | Decision |
|---|---|---|---|
| Abs, Min, Max, Ceil, Floor, Round, Sqrt, Pow, Clamp | Missing | No DSL dispatch for these functions | Add typed finite-number helpers. |
| Len, Count, First, Last and indexing | Needs Improvement | AST Index floors fractional indexes. Codex has homogeneous literals, .Count and .First | Preserve properties, add checked zero-based indexing and typed helpers. |
| Filtering and iteration | Needs Improvement | Detect can narrow results. Repeat exposes an integer index. Codex while lacks element access beyond First | Add scoped iteration and filtered lists using existing bytecode budgets. |
| Variables, functions, conditions, loops, imports | Exists | Both interpret control flow. Reference def and material imports differ from typed fn and quoted modules | Keep Codex syntax and module resolution. |
| Named native parameters, vectors, units | Exists | Both use named arguments and 0.1 kg per quantity. Codex has XYZ vectors and geometry units | Preserve signatures and units. |
| Type validation, returns, diagnostics | Needs Improvement | Reference runtime checks declared returns. Codex checks types and paths but treats stop as an unconditional return even when bound | Fix the fallthrough and locate invalid indexes/domains. |
| Completion, highlighting, contextual help | Exists | CodeEditor has a gutter and suggestions. Codex CodeMirror uses a shared catalog, hover help and diagnostics | Extend the catalog and lexer styling with new language constructs. |
| Four core and two special classes | Exists | Both implement six families with different spatial/temporal transformations | Keep Codex local state and record semantics. |
| Detection, identification and scanning | Exists | Reference detects nearby objects and unlocks materials with Identify/Scan. Codex already returns identities and physical blueprints | Extend successful observations with discovery state. |
| Discovery and registry | Missing | Reference world tracks known materials and its inspector lists them | Add per-world discovery of optional definitions. Preserve built-in material tokens and legacy scans. |
| Blueprint creation and duplication | Exists | Reference scan describes a material. Codex recreates a physical snapshot with fresh identity, excluding energy and bindings | Keep Codex blueprints and import/export. |
| Force, velocity, movement, geometry | Needs Improvement | Reference models planar drift and direct placement. Codex integrates acceleration, supports transforms and derived dimensions, lacks a force operation | Add a mass-aware finite force operation with explicit duration. |
| Singular executor, read-only Self, alternative executors | Exists | Reference caster lives outside entity storage. Codex captures one executor per activation and supports paid handoff | Retain shared entity pools and immutable identity. |
| Transfer, storage, replenishment, output limits | Exists | Reference permits Drain/Rest. Codex checks reserves, both meters, loss and capacity | Preserve Codex accounting and clock-driven recovery. |
| Binding, withdrawal, partial execution | Exists | Reference reduces unaffordable effects and charges binding upkeep. Codex commits whole operations and binding restricts withdrawal | Preserve atomicity and make terminal partial status visible. |
| Complexity and experimental pricing | Needs Improvement | Reference exposes tier thresholds and price multipliers. Codex has weighted metrics and additive/scaled quotes, without thresholds | Add configurable descriptive tiers without changing existing fees. |
| Concurrent and long-running activations | Needs Improvement | Reference singular-casting switch can prohibit all concurrent work. Codex machines interleave correctly in tests, but UI drives one foreground spell | Expose concurrent casts with bounded deterministic stepping and shared meters. |
| Magical laws settings and coefficients | Needs Improvement | Reference uses labeled controls. Codex validates a JSON document | Add labeled law and threshold inputs alongside advanced JSON and support older saves. |
| Live energy breakdown | Needs Improvement | Reference EnergyPanel lists operation costs. Codex logs component quotes but shows only total spend in the monitor | Add committed component totals, principal and losses independent of bounded logs. |
| Interactive creation, inspection, modification | Needs Improvement | Reference has add/edit controls. Codex has detailed inspector and sandbox editing but requires DSL for creation | Add sandbox creation from registry defaults. |
| Configurable materials and defaults | Needs Improvement | Reference defines a fixed material table. Codex validates built-in defaults only | Validate extra definitions and connect them to discovery and creation. |
| Scenarios and spell management | Exists | Both provide editable examples and persistence. Codex supports named reset snapshots, scenario JSON and spell import/export | Keep existing formats and add executable examples. |
| Compilation feedback and execution console | Needs Improvement | Reference shows source lines and return values. Codex stores lines and values but hides lines in the ordinary console | Show line and resource failure details in the existing debugger. |
| Viewport movement trails and effects | Needs Improvement | Reference canvas shows thermal effects. Codex draws velocity projections, time/binding effects, portals and transfers | Add bounded position history with scenario reset. |
| Pause, step, stop, reset, speed | Exists | Both have transport controls. Codex separates instruction stepping from clock stepping | Preserve both control paths. |
| Responsive layout and rendering | Exists | Reference uses React panels and canvas. Codex uses responsive CSS, cached canvas symbols and bounded logs | Retain existing stack and measure the built file. |
| Tests and benchmarks | Exists | Reference's in-app suite tests its generator and rules. Codex has language, invariant, example, browser and redraw suites | Extend native suites; run benchmarks on the delivered build. |
| Automatic refunds, fractional commits, unrestricted property reads, binding discounts, step-based regeneration | Incompatible | These alter resource conservation, paid observation, atomic operations or deterministic clock behavior | Exclude. |
| Second runtime, alternate function grammar and embedded test runner | Unnecessary | Duplicate maintenance and bundle size without extending the simulation | Adapt compatible ideas within Codex. |

Audit paths in Codex include `src/language`, `src/engine`, `src/world`, `src/playground`, `src/scenarios`, `tests` and `scripts/benchmark.ts`. Reference counterparts are `src/engine/{lexer,parser,validator,interpreter,world,config,tests,examples}.ts`, `src/components/{CodeEditor,Panels,WorldView}.tsx` and `src/App.tsx`. The archive contains no license file. Changes use original implementations in the Codex tree.

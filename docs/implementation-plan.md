# Physical energy overhaul

Developer plan for the overhaul beginning at `b7757f2`. The original v2 delivery has its own [milestone record](milestones.md). For measurements, migration points and the next working step, see [implementation progress](implementation-progress.md).

Follow the numbered order. Each row has an observable exit condition. When a row needs several changes, checkpoint each working slice with its tests before continuing.

| Milestone | Work and acceptance check |
|---|---|
| 0 · Audit and baseline | Trace a paid operation, identify save and discovery boundaries, run both existing suites and the production build, measure the reference spell and benchmark, then checkpoint the plan on a development branch. |
| 1 · Registry and units | Extend the existing material definitions and settings validation. Add Wood and Iron behind discovery. Centralize the fixed 5,000 J per ME conversion. Test old and custom settings, unit conversions, invalid values and the five built-in language constants. |
| 2 · Geometry and mass | Reuse the six geometry measurements. Define precedence for mass, quantity, density and dimensions, including planes. Test creation, modification and blueprints for consistent mass, cubic scaling and rejected conflicts. Carry positive mass deltas into the pricing work in M3 and M6. |
| 3 · Physical energy accounting | Prepare one proposed state and component quote for execution, estimation and logs. Test executor efficiency, reserve and output limits, nonfinite results, and failure before debit or mutation. |
| 4 · Heat and phenomena | Add material-specific heat and supported phase transitions. Verify area scaling for fire, absolute temperature bounds, explicit handling of removed heat and rejection of unsupported extremes. |
| 5 · Motion | Price changes in kinetic energy and momentum across Create, Modify and ApplyForce. Compare equivalent paths, direction changes, braking, direct displacement and free coasting. Define the supported gravitational and rotational domains. |
| 6 · Temporary materialization | Record origin and supplier at creation. Document representative reference objects before deriving coefficients. Verify 10 ME for wood and 60 ME for iron at the reference sizes. |
| 7 · Stabilization | Debit world-owned obligations on simulated time, including after cast completion. Verify the reference rates of 0.05 and 0.5 ME/s, competing objects, time-step partitioning, interruptions, cleanup and save/load. |
| 8 · Permanent reconstruction | Validate compatible permanent inputs, composition and leftovers before committing the exchange. Test atomic consumption, lack of upkeep and rejection of temporary inputs. |
| 9 · Structural integrity | Combine material, geometry and condition to determine failure. Verify the default temporary strength factor of 0.775, progressive damage and the effect of changing geometry. |
| 10 · Physical interactions | Add bounded deterministic contact handling. Test once-per-impact damage, structural failure and retention of effects already delivered. |
| 11 · Advanced reinforcement | Verify mastery eligibility, ongoing expenditure, diminishing returns and removal independently of baseline stabilization and repair. Keep implementation details in developer records. |
| 12 · Biological boundaries | Track temporary origin through transformations and biological incorporation. Verify external interaction, disappearance and retention of prior damage. |
| 13 · Observation, complexity and precision | Price information and required precision. Compare equivalent spell forms and different observation tasks while preserving discovery. |
| 14 · Space and time | Add configurable fictional costs and ongoing obligations for supported effects. Exercise temporal restoration, portals and executor handoff against conservation tests. |
| 15 · Interface, guides and migration | Expose component costs, supplier obligations and condition through the existing inspector and settings. Exercise old v2 data across import, reload, reset and export. Document verified player-facing behavior. |
| 16 · Verification and balancing | Run regression, conservation, extreme-input, browser and scenario checks. Compare benchmark workloads with M0 and record remaining unsupported cases. |

The conversion rate, temporary versus permanent creation, and area scaling for phenomena are design laws. The reference costs are calibration targets. The fire temperature exponent, reference fire cost, material approximations, reference object dimensions and spatial or temporal coefficients require explicit decisions in their owning milestones. Preserve the distinction in settings, documentation and tests.

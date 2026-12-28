# World Engine Playground V2

**Open [dist/index.html](dist/index.html) in a desktop browser to launch the laboratory.** The production file contains the interpreter, world simulator, editor, icons and styles. You can copy it to another computer and open it offline. Chrome on Windows was used for end-to-end verification.

## First experiment

1. Open **Thermal exchange** in the default Elemental laboratory. Click **Compile**. Compilation reports the source span of an error or produces executable instructions.
2. Click **Estimate spell cost** in the toolbar for a bounded rehearsal on a copy of the world. The Inspector opens **Estimated breakdown** with joules by component and casting fees in ME. Expand the console receipt for per-operation detail and complexity.
3. Click **Run**. The console prints `100` and the entity count increases from four to five. Select the new Water entity to see its mass of 0.1 kg and temperature of 100 °C. The Modify log shows 33,600 J for heating and 226,000 J for vaporization.
4. Click **Variables** for the spell’s bindings or **Timeline** for individual instructions. **Step** advances one interpreter instruction. **Pause** suspends the interpreter and clock. **Stop** and **Withdraw** request voluntary termination. A bound executor can refuse. **Unbind** casts a separate, paid operation.
5. Open **Fire impulse**, run it, and use **Step clock** or **Play clock** below the viewport to advance the simulated world. Drag to pan, scroll to zoom and click an entity to select it. The temperature button toggles labels. **Fit world** recentres the projection.
6. **Reset** restores the scenario’s starting snapshot and its experimental settings. **Save** stores the world, reset snapshot, open spells, saved scenarios, font size and experimental settings in this browser profile.

## Working in the laboratory

- **Explorer** includes 20 editable spells. The experiments that depend on a particular scenario select it when opened. The identity-check example intentionally fails compilation. The exhaustion example intentionally terminates after earlier changes have taken effect.
- **All scenarios** opens nine starting worlds and saved scenarios. Save a named copy of the current world or start an empty laboratory with one executor. Exported scenario JSON includes its experimental rules, entity identities, transfer meters, portal links, clock and blueprint library.
- **Editor options** provides undo, redo, font size, spell import/export and blueprint import/export. Scanning the selected entity for export uses the interpreter and charges the active executor. Import a blueprint, then use `Create(Observe.Blueprint("Blueprint name"))`.
- **Language reference** lists the native signatures and units inside the app. Autocomplete is available with Ctrl+Space. Use Ctrl+F for find and replace, Ctrl+Enter to run and Ctrl+S to save.
- **Laboratory settings** provides labeled controls for casting fees, spatial and temporal work, recovery and tier thresholds. Choose a material under **Material energy and structural condition** to edit materialization, stabilization, thermal and structural coefficients or fire energy. Advanced JSON includes the full material definitions and classification weights. Apply changes, then use Save to retain them.
- **Mass survey** and **Impulse trial** demonstrate filtered lists, scoped iteration and force. After casting Impulse trial, play or step the clock to draw the sample’s movement trail.
- **Material registry** shows known and undiscovered materials. Enable sandbox editing, add a Basalt sample, then identify or scan it in a spell. Use `Create(Observe.Material("Basalt"))` to make another from the configured defaults. Save the workspace or export the scenario to retain discovery.
- **Spell processes** starts another cast from the current source with its own executor. Select a process to inspect its variables, timeline and consumption breakdown. Pause suspends all casts and the clock. Run resumes the focused cast. Step, Stop and Withdraw act on the focused cast. Reset clears the process list.
- **Inspector settings** enables sandbox property editing. Sandbox changes are direct experimental interventions. Ordinary DSL execution enforces observation and resource accounting.
- The **executor selector** chooses the owner of the next activation. The energy-storage laboratory includes a magician, crystal, instrument and autonomous storage spell. Execute the collective-transfer example once per contributor, then choose the receiving crystal for a new cast.

## Reading energy and upkeep

- The **Energy monitor** shows the executor's usable energy above its reserve, effective output, output already used this world second, casting fees and requested upkeep. Expand **Consumption breakdown** to see physical joules, ME fee components, dissipated energy and transfer principal. The fixed conversion is 5,000 J per ME. The required supply depends on the executor's efficiency.
- Select an entity to see its current condition, origin and temporary additions in **Properties**. Use **Effects** for spatial and temporal state. **Upkeep** shows the suppliers, supplied kilograms where applicable, delivered watts and requested ME/s for its effects. Selecting a supplier also lists the targets it sustains.
- Temporary matter, portals and local spatial or temporal effects can require continuous energy. Step or play the world clock to pay upkeep after a spell completes. A shortage ends the specific unfunded effect or removes the unfunded temporary matter. Reassigning the executor leaves existing upkeep with its recorded suppliers.
- The **Stabilization supplied**, **Additional supply paid** and **Spacetime supply paid** totals record world-clock ME spent by the selected executor. Requests are calculated at current efficiency and are subject to the remaining shared output and balance. Estimates cover the completed rehearsal prefix and stop at undiscovered material observations until live discovery.

Browser storage belongs to the current profile and origin. A file move, browser change or private browsing session can give you a different storage area. Export JSON when moving an experiment. Save captures the simulated world and source. Activation stacks and debugger history are session-local.

Original v2 scenarios and workspaces migrate on load. Legacy matter dimensions are reconciled to their saved mass and density where possible. Missing settings receive defaults, and existing saved values, including explicit zero coefficients, retain their meaning. Legacy matter without supplier history is marked `legacy`. Scenario imports without rules inherit the current laboratory rules at import. Save or export the migrated scenario to retain the updated format. See [save migration](docs/architecture.md#persistence-and-determinism).

## Source setup

Use Node.js 24 and npm. From this directory run:

```sh
npm ci
npm run dev
```

Open the loopback address printed by Vite, normally `http://127.0.0.1:5173`. Dependency installation requires network access on a fresh computer. Development, building, interpretation and world rendering work offline once dependencies are installed.

```sh
npm test
npm run build
npm run test:browser
npm run benchmark
```

The build type-checks the project and writes the self-contained production HTML. Browser tests and benchmarks use that build. Playwright uses installed Chrome or Edge at the standard Windows paths. On other platforms, install its Chromium once with `npx playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to your browser executable. `npm run preview` serves the production file on loopback if you prefer a stable HTTP origin.

## Documentation

- [Comprehensive user guide](docs/USER_GUIDE.md)
- [Spell programming cheatsheet and verified examples](docs/SPELL_CHEATSHEET.md)
- [Importable Guide laboratory](docs/examples/guide-laboratory.json)
- [Pre-change comparison matrix](docs/comparison.md)
- [Implementation decisions and verification](docs/implementation-report.md)
- [Language grammar, types and magical laws](docs/language.md)
- [Operation and parameter reference](docs/operations.md)
- [Runtime architecture, experimental policies and limitations](docs/architecture.md)
- [Material registry, energy units and settings](docs/material-registry.md)
- [Test and benchmark report](docs/verification.md)
- [Milestone acceptance record](docs/milestones.md)
- [Editable spell library and starting worlds](src/scenarios/library.ts)


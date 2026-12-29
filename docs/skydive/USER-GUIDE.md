# Groundworks — WEP 3D magic sandbox

## Launch

From the World Engine Playground repository in PowerShell, run `npm run sandbox:dev` and open `http://127.0.0.1:5174`. Click **Enter field**. The game uses only local runtime assets.

To play the production build, run `npm run sandbox:build`, then `npm run sandbox:preview` and open `http://127.0.0.1:4174`. To use the original WEP laboratory independently, run `npm run dev`.

| Control | Action |
| --- | --- |
| WASD | Move relative to your view |
| Mouse | Look and aim |
| Space / Shift | Jump / sprint |
| E | Spellbook |
| F / 1–4 | Cast equipped spell / assigned slot |
| M | Toggle audio |
| Escape | Release mouse capture or close spellbook |

Mouse sensitivity and world saving, loading, download and reset are under **World & controls** in the spellbook.

## Spells and targets

Compile checks the real WEP language. Cast executes it in the game, including WEP's energy pricing and physical rules. **Save & equip** assigns your spell to F. Save, equip, delete and quick-cast slots are independent spellbook controls. Import and export use the original laboratory's version-2 spell JSON format. Importing a spell does not guarantee all its operations are supported in the 3D field; see the [operation matrix](PHASE-3.md#operation-support-matrix).

The reticle identifies the aimed entity by name and identity. The spell language uses world coordinates `(Right, Forward, Up)`; `Forward` is world-space. Radius searches must stay within the complete loaded domain indicated in the editor. Searches without an explicit radius enumerate resident WEP entities, including pinned effects.

Try the supplied Lift & push example near the starting stone, or use the scripts below.

```text
T = Create(Ground, Mass=1, Position=Observe(Self.Position)+Forward*3+Up*2)
Modify(T.Velocity, Forward*4)
```

```text
Modify(Self.Velocity, Up*5)
```

The player rises and then returns under gravity. The movement controller preserves magical horizontal coasting until you steer. To produce stationary magical effects, try `Create(Fire)` or `Create(Energy)`. Air is a moving non-solid parcel, Water a rigid liquid parcel, and all physical matter retains its actual WEP mass and provenance.

```text
R=Observe.Search(Name="Ground sample",Radius=10).First
T=Create(Ground, Mass=0.25, RawMaterials=[R], Position=Observe(Self.Position)+Forward*2+Up)
```

Reconstructed material is permanent and its donor loses the corresponding mass. Ordinary temporary matter draws stabilization ME over world time even when its cast has finished. A shortage can remove supplied matter. Your HUD displays current storage, reserve, base recovery, requested upkeep and cumulative paid upkeep. Binding can prevent voluntary cast interruption; use the original `Modify.Unbind` command when it is safe to stop.

## Saving and recovery

The game autosaves every ten seconds and on page exit when browser storage is available. Save world now explicitly retries a failed save. A world file includes committed physical changes, temporary supplies, identities, world time and ME. Running VM instructions are session-local and do not resume after reload. Independent offscreen bodies pause until they return to the resident domain. Spellbook storage is separate.

Download a world before exploration or major experiments if you want an independent backup. Loading a world file or resetting the world requires confirmation. Reset preserves saved spells. If a saved world is unreadable, the game starts a fresh session with autosaving disabled and offers a download of the damaged save. Explicitly replace it only after recovering or exporting it as needed.

## Boundaries

The field uses bounded procedural streaming and Rapier's gravity, collisions and yaw rotation. The original WEP rules govern magical payment, supplied matter and structural condition. Water and gaseous effects are lightweight proxies, not fluid or heat transport simulations. Player biological transformation, full rotational orientation, spatial scale/isolation and local time-rate changes are deferred. See the [Phase 3 report](PHASE-3.md) for verified limits and performance.

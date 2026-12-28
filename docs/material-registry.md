# Material registry and energy units

Water, Fire, Ground, Air and Energy are language constants. The registry also ships Basalt, Wood and Iron. In the sandbox, add a sample named `Timber` using the Wood definition. A spell can then discover Wood and use its configured properties.

```text
sample = Observe.Detect(Name="Timber").First
Observe.Identify(sample)
piece = Create(Observe.Material("Wood"))
```

Identify and Scan record discovery in the current world after payment. Scenario export and workspace saves retain it.

## Material definitions

The keys in `src/world/materials.ts` identify the records. Laboratory settings expose their values in the advanced JSON editor. The existing creation fields are mass in kg, density in kg/m³, temperature in °C, category (`kind`) and default shape. The registry adds the following metadata.

| Fields | Interpretation |
|---|---|
| State, specific heat, conductivity | Reference phase and representative thermal properties at ordinary conditions. Specific heat uses J/(kg·K) and conductivity uses W/(m·K). |
| Melting and boiling points, fusion and vaporization energies | Reference transitions for Water and Iron at approximately atmospheric pressure. Points use °C and latent heats use J/kg. |
| Tensile strength, compressive strength, elastic modulus | Representative solid properties in Pa. The Wood record approximates loading along the grain. Species, grade, moisture and orientation can change these values considerably. |
| Materialization, stabilization, reconstruction | The general defaults are 5,000 J/kg, 5 W/kg and 1,000 J/kg. Wood and Iron have calibrated creation and stabilization coefficients. |
| Temporary strength factor | Dimensionless ordinary-matter default of 0.775. The permitted range is 0.75–0.80. |
| Phenomenon energy per area | Fire has a provisional reference value of 5,000 J/m². Its existing 0.1 kg default provides a separate mass for motion. |

The supplied values are simulation approximations. Ground represents a mixed material, so its record omits a melting point. Energy has its own category. New ordinary matter draws on the materialization coefficient. Custom matter without this coefficient uses the shared 5,000 J/kg default.

## Structural strength and condition

The static specimen model uses separate tensile, compressive, shear and flexural strength coefficients in Pa. The shipped solids have provisional simulation values for all four modes. Older registries inherit missing mode values for the same built-in solid. Explicit values, including zero strength, take precedence. Custom solids need a coefficient for each mode they support.

Ordinary effective strength is the selected coefficient times the origin factor times current `Condition`. World and reconstructed stock have an origin factor of 1. Temporary stock uses `TemporaryStrengthFactor` (default 0.775). A permanent body with temporary additions uses their mass fraction to interpolate between these factors. Unverified legacy bodies use the temporary strength factor conservatively and retain their material on failure. Materialized objects generally start weaker than their natural equivalents, but their structural limits can depend on more than the material itself. Material anisotropy is outside this model.

For a direct load, breaking force equals effective strength times the loaded cross-section. For bending it equals effective flexural strength times the section modulus divided by the lever arm. Rectangular section modulus is width × depth² / 6. Circular section modulus is π × radius³ / 4. Each receipt reports the undamaged or previously damaged capacity immediately before that load.

At or above capacity, a positive load breaks the specimen immediately. Below capacity, let `r` be force divided by breaking force. Loads at or below `DamageThresholdRatio` (default 0.30) leave condition intact. Above that threshold, subtract `DamageCoefficient × ((r − threshold) / (1 − threshold))²` from condition, with a floor of zero. The default coefficient is 0.15. Both parameters are configurable per material. Damage accrues once per applied load cycle. The updated condition persists in saved worlds and reduces the next breaking point. A fully temporary specimen disappears on failure. Permanent material remains at zero condition, losing any temporary additions.

Explicit magical load control costs `Force × cost.loadJPerN` joules in addition to the cast's overhead, before executor efficiency is applied. The default 0.1 J/N is a fictional control calibration for one supported load cycle. It makes high-force spells require an appropriately larger energy draw while preserving the existing structural failure calculation and passive collision model.

## Reference swords

The reference objects use solid, volume-equivalent cuboids for game pricing. The dimensions define the simulated volume, and the registry density determines mass.

| Reference | Cuboid L × W × H (m) | Density (kg/m³) | Mass (kg) | Initial materialization | Materialization coefficient (J/kg) |
|---|---|---:|---:|---:|---:|
| Wooden sword | 1 × 0.04 × 0.020 | 600 | 0.480 | 50,000 J / 10 ME | 50,000 / 0.480 ≈ 104,167 |
| Iron sword | 1 × 0.04 × 0.005 | 7,870 | 1.574 | 300,000 J / 60 ME | 300,000 / 1.574 ≈ 190,597 |

The registry derives each coefficient from the unrounded reference mass. Every kilogram of that material uses the same rate, including newly added mass. A half-volume cuboid at the same density takes half the materialization work. Custom densities change the mass at fixed dimensions, and the advanced material settings can override either coefficient.

For a discovered material, run one of these casts in the laboratory.

```text
Create(Observe.Material("Wood"),Geometry=Cuboid(1,0.04,0.020))
Create(Observe.Material("Iron"),Geometry=Cuboid(1,0.04,0.005))
```

At rest, at the registry temperature and full executor efficiency, the initial materialization components are 10 ME and 60 ME. The reference cuboid creation task adds 1.60 ME of casting overhead when the caster has no other active supply obligations. Its receipts therefore show 11.60 ME and 61.60 ME respectively. Material lookup has its own receipt. The estimate and live cast use the same coefficients.

### Stabilization on the world clock

At full supplier efficiency the Wood reference requires **0.05 ME/s** (250 W), and Iron requires **0.5 ME/s** (2,500 W). Their `StabilizationWPerKg` values are derived from 250 / 0.480 and 2,500 / 1.574 respectively. The registry exposes these as editable material properties. Each positive elapsed interval draws `temporary kg × W/kg × seconds / (5,000 × supplier efficiency)` ME. For example, keeping both references for one simulated minute draws 33 ME at full efficiency. Changing the mass, supplier efficiency or active laboratory rules changes the next interval's draw.

The inspector's **Stabilization supplied** is the cumulative world-clock expenditure by the active executor. The Upkeep tab lists the selected entity's supplier, mass share, delivered watts and requested ME/s. Select a supplier to see all its current obligations, including additional supply and spacetime effects, with their cumulative paid totals in the Energy monitor when it is the active executor. Replenishment and one-time casting fees have separate accounting. Stepping or playing the world clock advances upkeep after a cast finishes. Pausing the clock suspends both motion and upkeep.

## Permanent reconstruction recipes

`ReconstructionJPerKg` sets the assembly work per kilogram of finished matter. The general default is 1,000 J/kg. A stationary 0.25 kg Water sample reconstructed at its current temperature needs 250 J (0.05 ME at full efficiency) plus casting overhead. Conditioning and motion changes are computed separately for each consumed portion using its source material, temperature and velocity. The ordinary placement rules apply to the new entity.

Every ordinary material accepts permanent stock of its own material name. An optional `ReconstructionInputs` object can also specify ingredient materials by mass fraction. For example, a configured `Composite` with `{"Ground":0.75,"Wood":0.25}` needs 1.5 kg of Ground and 0.5 kg of Wood to make 2 kg. Matching Composite stock is used first. The fractions apply to the remaining mass. Leftover ingredients keep their identities and physical state.

Recipes name registered ordinary materials without recipes of their own. Fractions must be positive and sum to one within floating-point precision. Compatibility is a registry rule at material granularity. The engine does not infer substitutions, chemical reactions or elemental transmutations.

## Thermal settings

The inclusive `MinTemperatureC` and `MaxTemperatureC` bounds define the range supported by each simulation profile. They are configurable modeling limits. Older settings that omit them inherit the matching shipped material's range. Other profiles default to −100…400 °C. The engine accepts configured bounds within −273.15…4,000 °C.

| Material | Default range (°C) |
|---|---:|
| Water | −100…400 |
| Air | −100…500 |
| Ground | −100…300 |
| Basalt | −100…800 |
| Wood | −50…150 |
| Iron | −100…3,200 |
| Fire | 200…2,500 |

Ordinary matter uses its configured specific heat across that range. A temperature change of positive mass requires a positive specific heat. Crossing a configured transition also requires the corresponding latent heat. `CoolingWorkRatio` sets the work spent per joule extracted, with a default of 0.25. The surroundings act as a heat sink. The current model uses fixed transition temperatures and complete transitions, with no pressure dependence or mixed-phase fractions.

Fire uses `PhenomenonJPerM2` at a reference temperature of 873.15 K and a configurable `PhenomenonTemperatureExponent` greater than one. The defaults are 5,000 J/m² and 2. A 0.2 m radius sphere at 600 °C therefore costs about 2,513 J (0.503 ME at full efficiency) in physical work, plus casting overhead. This calibration is provisional. Biological and energy-storage entities have no thermal transition model.

## Physical energy conversion

`src/world/units.ts` owns the fixed rate of **5,000 J per ME**. `meToJoules(me)` returns the physical equivalent. `joulesToME(joules, efficiency = 1)` returns the supply required. For example, 5,000 J requires 1 ME at full efficiency and 4 ME at 25% efficiency. Both helpers accept finite, nonnegative amounts. Efficiency must be positive and at most one. Conversion rejects results outside the representable range. Calling either helper leaves energy accounts untouched.

## Version 2 settings

Loading settings without `materialRegistryVersion` upgrades the registry to revision 3. For a shipped name with the same category, missing metadata comes from the preset and saved values take precedence, including zero. A custom name or changed category keeps its own definition. Missing Wood and Iron records receive fresh defaults.

Revision 1 Wood and Iron records with the former default of exactly 5,000 J/kg receive the creation calibration. Revision 1 and 2 records with the former stabilization default of exactly 5 W/kg receive the new upkeep calibration. These old revisions store no flag distinguishing a deliberately entered former default. Other saved coefficients, explicit zeroes, absent optional fields and deleted materials are preserved. Revision 3 accepts both former defaults as explicit overrides. The five language constants remain required. Entity dimensions and matter provenance have their own migration rules in the [architecture guide](architecture.md).

In **Laboratory settings**, open **Material energy and structural condition** and choose a material. The displayed coefficients apply to the selected definition. Blank optional fields inherit the engine's fallback when one exists. You can enter an explicit zero where the model permits it. The **Laboratory configuration** JSON remains available for complete definitions, custom materials, reconstruction recipes and other advanced settings. Saving or exporting a migrated scenario preserves its rules and active supply assignments.

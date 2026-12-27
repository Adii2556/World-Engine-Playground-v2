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
| Materialization, stabilization, reconstruction | Experimental matter defaults are 5,000 J/kg, 5 W/kg and 1,000 J/kg respectively. These starting values await object-specific calibration in Milestone 6. |
| Temporary strength factor | Dimensionless ordinary-matter default of 0.775. The permitted range is 0.75–0.80. |
| Phenomenon energy per area | Fire has a provisional reference value of 5,000 J/m². Its existing 0.1 kg default provides a separate mass for motion. |

The supplied values are simulation approximations. Ground represents a mixed material, so its record omits a melting point. Energy has its own category. New ordinary matter draws on the materialization coefficient. Custom matter without this coefficient uses the shared 5,000 J/kg default.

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

Loading settings without `materialRegistryVersion` upgrades the registry to revision 1. For a shipped name with the same category, missing metadata comes from the preset and saved values take precedence, including zero. A custom name or changed category keeps its own definition. Missing Wood and Iron records receive fresh defaults. Migration preserves the discovery list and custom pricing.

The five language constants remain required. Revision 1 settings preserve intentional omissions of optional records or properties when reloaded. Entity dimensions have their own migration rule described in the [architecture guide](architecture.md).

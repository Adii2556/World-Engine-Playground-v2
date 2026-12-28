# Developer-only: verified hidden operation examples

These 5 internal fixtures are executed by the guide checker. They are excluded from the player-facing cheatsheet and its coverage counts.

<a id="modify-transferenergy-06"></a>

**6. Mastery-gated reinforcement 1** — Veteran magician. Casting cost: 4.371 ME. Expected console: `0.2`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.2,Precision=0.2))
```

<a id="modify-transferenergy-07"></a>

**7. Mastery-gated reinforcement 2** — Veteran magician. Casting cost: 4.571 ME. Expected console: `0.4`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.4,Precision=0.2))
```

<a id="modify-transferenergy-08"></a>

**8. Mastery-gated reinforcement 3** — Veteran magician. Casting cost: 4.771 ME. Expected console: `0.6`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.6,Precision=0.2))
```

<a id="modify-transferenergy-09"></a>

**9. Mastery-gated reinforcement 4** — Veteran magician. Casting cost: 4.971 ME. Expected console: `0.8`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=0.8,Precision=0.2))
```

<a id="modify-transferenergy-10"></a>

**10. Mastery-gated reinforcement 5** — Veteran magician. Casting cost: 5.598 ME. Expected console: `1`.

```text
S=Create(Ground,Geometry=Cube(0.1))
Print(Modify.TransferEnergy(Target=S,Amount=1,Precision=0.2))
Modify.TransferEnergy(Target=S,Amount=0,Precision=0.2)
```

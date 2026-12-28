import { beforeAll, expect, it } from 'vitest'
import RAPIER from '@dimforge/rapier3d-compat'
import { SandboxWorld } from '../sandbox/src/game-world'
import { Machine } from '../src/engine/runtime'
import { compile } from '../src/language/compiler'

beforeAll(async () => { await RAPIER.init() })
function cast(game: SandboxWorld, source: string) { const vm = game.createMachine(source); for (let i = 0; i < 21000 && vm.active; i++) game.stepMachine(vm); return vm }

it('executes the movement acceptance spell through WEP and Rapier', () => {
    const game = new SandboxWorld()
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
    const before = rock.Position[2]
    const energy = game.player.Energy!.Current
    const source = 'R = Observe.Search(Name="Ground sample", Radius=10).First\nModify.Move(R, Up * 1.5)\nModify(R.Velocity, Up * 0.2)\nPrint(Observe(R.Position))'
    const oracle = new Machine(compile(source), structuredClone(game.world), game.playerId).run()
    const vm = cast(game, source)
    expect(vm.state, vm.reason).toBe('finished')
    expect(oracle.state, oracle.reason).toBe('finished')
    expect(vm.spent).toBeCloseTo(oracle.spent, 10)
    expect(energy - game.player.Energy!.Current).toBeCloseTo(vm.spent, 10)
    expect(rock.Position[2]).toBeCloseTo(before + 1.5)
    expect(rock.Velocity[2]).toBeCloseTo(0.2)
    expect(game.bindings.get(rock.Identity)!.body.translation().y).toBeCloseTo(before + 1.5)
    expect(game.bindings.get(rock.Identity)!.body.linvel().y).toBeCloseTo(0.2)

})

it('applies the force spell once, with WEP energy accounting', () => {
    const game = new SandboxWorld()
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
    const energy = game.player.Energy!.Current
    const source = 'R = Observe.Search(Name="Ground sample", Radius=10).First\nkg = Observe(R.Mass)\nModify.ApplyForce(R, Right * kg * 2, Duration=1)\nPrint(Observe(R.Velocity))'
    const oracle = new Machine(compile(source), structuredClone(game.world), game.playerId).run()
    const vm = cast(game, source)
    expect(vm.state, vm.reason).toBe('finished')
    expect(oracle.state, oracle.reason).toBe('finished')
    expect(vm.spent).toBeCloseTo(oracle.spent, 10)
    expect(energy - game.player.Energy!.Current).toBeCloseTo(vm.spent, 10)
    expect(rock.Velocity[0]).toBeCloseTo(2)
    expect(game.bindings.get(rock.Identity)!.body.linvel().x).toBeCloseTo(2)
    const x = rock.Position[0]
    game.step(1 / 60)
    expect(rock.Position[0]).toBeGreaterThan(x)

})

it('rejects unsupported mass edits before mutation or payment', () => {
    const game = new SandboxWorld()
    const baseline = new SandboxWorld()
    const prefix = 'R = Observe.Search(Name="Ground sample", Radius=10).First'
    const paid = cast(baseline, prefix)
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
    const mass = rock.Mass; const bodyMass = game.bindings.get(rock.Identity)!.body.mass()
    const vm = cast(game, prefix + '\nModify(R.Mass, 1.1)')
    expect(vm.reason).toMatch(/not supported/i)
    expect(vm.spent).toBeCloseTo(paid.spent, 10)
    expect(game.player.Energy!.Current).toBeCloseTo(baseline.player.Energy!.Current, 10)
    expect(rock.Mass).toBe(mass)
    expect(game.bindings.get(rock.Identity)!.body.mass()).toBeCloseTo(bodyMass, 10)
})

it('creates, simulates, maintains and destroys temporary Ground', () => {
    const game = new SandboxWorld();
    game.player.Energy!.Replenishment = 0;
    const vm = cast(game, 'Create(Ground, Mass=1, Name="Test stone", Position=Observe(Self.Position)+Right*4+Up*2)');
    expect(vm.state, vm.reason).toBe('finished');
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Test stone')!;
    expect(rock).toBeDefined();
    expect(game.bindings.has(rock.Identity)).toBe(true);
    const z = rock.Position[2];
    const energy = game.player.Energy!.Current;
    for (let i = 0; i < 30; i++) game.step(1 / 60);
    expect(rock.Position[2]).toBeLessThan(z);
    expect(game.player.Energy!.Current).toBeLessThan(energy);
    const destroy = cast(game, 'R = Observe.Search(Name="Test stone", Radius=20).First\nDestroy(R)');
    expect(destroy.state, destroy.reason).toBe('finished');
    expect(game.world.entities[rock.Identity]).toBeUndefined();
    expect(game.bindings.has(rock.Identity)).toBe(false);
})

it('moves, sprints, jumps and lands under Rapier gravity', () => {
    const walk = new SandboxWorld(false);
    const sprint = new SandboxWorld(false);
    for (let i = 0; i < 30; i++) { walk.step(1 / 60); sprint.step(1 / 60); }
    expect(walk.grounded).toBe(true);
    const ground = walk.player.Position[2];
    walk.step(1 / 60, { x: 0, z: 0, sprint: false, jump: true });
    for (let i = 0; i < 15; i++) walk.step(1 / 60);
    expect(walk.player.Position[2]).toBeGreaterThan(ground + 0.3);
    for (let i = 0; i < 120; i++) walk.step(1 / 60);
    expect(Math.abs(walk.player.Position[2] - ground)).toBeLessThan(0.05);
    const move = { x: 1, z: 0, sprint: false, jump: false };
    for (let i = 0; i < 60; i++) { walk.step(1 / 60, move); sprint.step(1 / 60, { ...move, sprint: true }); }
    expect(walk.player.Position[0]).toBeGreaterThan(2);
    expect(sprint.player.Position[0]).toBeGreaterThan(walk.player.Position[0] + 1);
})

it('physically collides with and pushes a created rock', () => {
    const game = new SandboxWorld(false);
    const vm = cast(game, 'Create(Ground, Mass=1, Geometry=Sphere(0.5), Name="Obstacle", Position=Right*3+Up*0.5)');
    expect(vm.state, vm.reason).toBe('finished');
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Obstacle')!;
    expect(rock).toBeDefined();
    for (let i = 0; i < 30; i++) game.step(1 / 60);
    const x = rock.Position[0];
    for (let i = 0; i < 90; i++) game.step(1 / 60, { x: 1, z: 0, sprint: false, jump: false });
    expect(rock.Position[0]).toBeGreaterThan(x + 0.1);
    expect(game.player.Position[0]).toBeLessThan(rock.Position[0] + 0.9);
})

it('slices and eventually halts an infinite loop without freezing physics', () => {
    const game = new SandboxWorld(false);
    const vm = game.createMachine('while true { x = 1 }');
    game.slice(vm);
    expect(vm.active).toBe(true);
    expect(vm.steps).toBeLessThanOrEqual(160);
    for (let i = 0; i < 2000 && vm.active; i++) {
        game.slice(vm);
        game.step(1 / 60);
    }
    expect(vm.active).toBe(false);
    expect(vm.reason).toMatch(/budget/i);
    expect(game.world.time).toBeGreaterThan(0);
})

it('releases temporary matter and removes its collider and upkeep', () => {
    const game = new SandboxWorld(false);
    game.player.Energy!.Replenishment = 0;
    const created = cast(game, 'Create(Ground, Mass=1, Name="Short-lived rock", Position=Observe(Self.Position)+Up*2)');
    expect(created.state, created.reason).toBe('finished');
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Short-lived rock')!;
    expect(rock).toBeDefined();
    expect(game.bindings.has(rock.Identity)).toBe(true);
    const released = cast(game, 'R = Observe.Search(Name="Short-lived rock", Radius=20).First\nModify.ReleaseStabilization(R)');
    expect(released.state, released.reason).toBe('finished');
    expect(game.world.entities[rock.Identity]).toBeUndefined();
    expect(game.bindings.has(rock.Identity)).toBe(false);
    const energy = game.player.Energy!.Current;
    for (let i = 0; i < 60; i++) game.step(1 / 60);
    expect(game.player.Energy!.Current).toBeCloseTo(energy, 8);
})

it('streams modifications and destroyed identities across a round trip', () => {
    const game = new SandboxWorld()
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
    const id = rock.Identity; const start = rock.Position[0]
    const moved = cast(game, `R = Observe.Search(Identity="${id}", Radius=10).First\nModify.Move(R, Right * 1)`)
    expect(moved.state, moved.reason).toBe('finished')
    const x = game.world.entities[id].Position[0]
    expect(x).toBeCloseTo(start + 1, 5)
    game.playerBody.setTranslation({ x: 200, y: 1, z: 0 }, true)
    game.streamAround()
    expect(game.world.entities[id]).toBeUndefined()
    expect(game.bindings.has(id)).toBe(false)
    game.playerBody.setTranslation({ x: 0, y: 1, z: 0 }, true)
    game.streamAround()
    expect(game.world.entities[id].Position[0]).toBeCloseTo(x, 5)
    expect(game.bindings.has(id)).toBe(true)
    const destroyed = cast(game, `R = Observe.Search(Identity="${id}", Radius=10).First\nDestroy(R)`)
    expect(destroyed.state, destroyed.reason).toBe('finished')
    game.playerBody.setTranslation({ x: 200, y: 1, z: 0 }, true)
    game.streamAround()
    game.playerBody.setTranslation({ x: 0, y: 1, z: 0 }, true)
    game.streamAround()
    expect(game.world.entities[id]).toBeUndefined()
    expect(game.bindings.has(id)).toBe(false)
    expect(game.bindings.size).toBe(Object.keys(game.world.entities).length)
    game.dispose()
})

it('creates, maintains and releases a physical Water parcel', () => {
    const game = new SandboxWorld()
    game.player.Energy!.Replenishment = 0
    const source = 'W = Create(Water, Quantity=20, Name="Water parcel", Position=Observe(Self.Position)+Right*4+Up*2)\nPrint(Observe(W.Mass))'
    const oracle = new Machine(compile(source), structuredClone(game.world), game.playerId).run()
    const vm = cast(game, source)
    expect(vm.state, vm.reason).toBe('finished')
    expect(oracle.state, oracle.reason).toBe('finished')
    expect(vm.spent).toBeCloseTo(oracle.spent, 9)
    const water = Object.values(game.world.entities).find(e => e.Name === 'Water parcel')!
    expect(water.Material).toBe('Water')
    expect(water.Mass).toBeCloseTo(2, 5)
    const binding = game.bindings.get(water.Identity)!
    expect(binding.body.mass()).toBeCloseTo(water.Mass, 4)
    const z = water.Position[2], energy = game.player.Energy!.Current
    for (let i = 0; i < 30; i++) game.step(1 / 60)
    expect(water.Position[2]).toBeLessThan(z)
    expect(game.player.Energy!.Current).toBeLessThan(energy)
    const release = cast(game, 'W = Observe.Search(Name="Water parcel", Radius=20).First\nModify.ReleaseStabilization(W)')
    expect(release.state, release.reason).toBe('finished')
    expect(game.world.entities[water.Identity]).toBeUndefined()
    expect(game.bindings.has(water.Identity)).toBe(false)
    game.dispose()
})

it('transforms WEP matter into a matching Rapier collider', () => {
    const game = new SandboxWorld()
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
    const source = 'R = Observe.Search(Name="Ground sample", Radius=10).First\nModify.Transform(R, Cube(0.3))'
    const oracle = new Machine(compile(source), structuredClone(game.world), game.playerId).run()
    const vm = cast(game, source)
    expect(vm.state, vm.reason).toBe('finished'); expect(vm.spent).toBeCloseTo(oracle.spent, 9); expect(rock.Geometry.shape).toBe('Cube')
    const binding = game.bindings.get(rock.Identity)!; expect(binding.collider.halfExtents()!.x).toBeCloseTo(0.15, 5); expect(binding.body.mass()).toBeCloseTo(rock.Mass, 4); game.dispose()
})

it('rejects transforming the player before payment', () => {
    const game = new SandboxWorld()
    const before = game.player.Energy!.Current
    const vm = cast(game, 'Modify.Transform(Self, Cube(0.3))')
    expect(vm.reason).toMatch(/player capsule/i)
    expect(vm.spent).toBe(0)
    expect(game.player.Energy!.Current).toBe(before)
    game.dispose()
})

it('rejects oversized transforms before mutation or extra payment', () => {
    const game = new SandboxWorld()
    const baseline = new SandboxWorld()
    const prefix = 'R = Observe.Search(Name="Ground sample", Radius=10).First'
    const paid = cast(baseline, prefix)
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!
    const geometry = structuredClone(rock.Geometry)
    const collider = game.bindings.get(rock.Identity)!.collider; const vm = cast(game, prefix + '\nModify.Transform(R, Cube(3))')
    expect(vm.reason).toMatch(/dimensions/i)
    expect(vm.spent).toBeCloseTo(paid.spent, 10)
    expect(rock.Geometry).toEqual(geometry)
    expect(game.bindings.get(rock.Identity)!.collider).toBe(collider)
    game.dispose(); baseline.dispose()
})

it('restores a transformed streamed rock and energy from a snapshot', () => {
    const game = new SandboxWorld();
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Ground sample')!;
    const id = rock.Identity;
    const vm = cast(game, 'R = Observe.Search(Name="Ground sample", Radius=10).First\nModify.Transform(R, Cube(0.3))');
    expect(vm.state, vm.reason).toBe('finished');
    game.playerBody.setTranslation({ x: 200, y: 1, z: 0 }, true);
    game.streamAround();
    expect(game.world.entities[id]).toBeUndefined();
    const energy = game.player.Energy!.Current;
    const restored = new SandboxWorld(true, JSON.parse(JSON.stringify(game.snapshot())));
    expect(restored.player.Energy!.Current).toBeCloseTo(energy, 9);
    restored.playerBody.setTranslation({ x: 0, y: 1, z: 0 }, true);
    restored.streamAround();
    expect(restored.world.entities[id].Geometry.shape).toBe('Cube');
    expect(restored.bindings.get(id)!.collider.halfExtents()!.x).toBeCloseTo(0.15, 4);
    game.dispose(); restored.dispose();
})

it('applies WEP structural load and removes a failed temporary body', () => {
    const game = new SandboxWorld();
    const created = cast(game, 'T = Create(Ground, Name="Load sample", Geometry=Cube(0.04), Position=Observe(Self.Position)+Forward*2+Up)');
    expect(created.state, created.reason).toBe('finished');
    const sample = Object.values(game.world.entities).find(e => e.Name === 'Load sample')!;
    const id = sample.Identity;
    const source = 'T = Observe.Search(Name="Load sample", Radius=10).First\nModify.ApplyLoad(T, 1400, "Tension")';
    const oracleWorld = structuredClone(game.world);
    const oracle = new Machine(compile(source), oracleWorld, game.playerId).run();
    const vm = cast(game, source);
    expect(vm.state, vm.reason).toBe('finished');
    expect(oracle.state, oracle.reason).toBe('finished');
    expect(vm.spent).toBeCloseTo(oracle.spent, 9);
    expect(game.world.entities[id]).toBeUndefined();
    expect(oracleWorld.entities[id]).toBeUndefined();
    expect(game.bindings.has(id)).toBe(false);
    game.dispose();
})
it('edits structural condition with WEP accounting and guards the player', () => {
    const game = new SandboxWorld();
    const created = cast(game, 'T = Create(Ground, Name="Condition sample")');
    expect(created.state, created.reason).toBe('finished');
    const sample = Object.values(game.world.entities).find(e => e.Name === 'Condition sample')!;
    const source = 'R = Observe.Search(Name="Condition sample", Radius=10).First\nModify(R.Condition, 0.5)';
    const oracleWorld = structuredClone(game.world);
    const oracle = new Machine(compile(source), oracleWorld, game.playerId).run();
    const vm = cast(game, source);
    expect(vm.state, vm.reason).toBe('finished');
    expect(vm.spent).toBeCloseTo(oracle.spent, 9);
    expect(game.world.entities[sample.Identity].Condition).toBeCloseTo(oracleWorld.entities[sample.Identity].Condition, 9);
    const rejected = cast(game, 'Modify(Self.Condition, 0)');
    expect(rejected.state).toBe('failed');
    expect(rejected.spent).toBe(0);
    game.dispose();
});
it('keeps offscreen temporary matter supplied across streaming', () => {
    const game = new SandboxWorld();
    game.player.Energy!.Replenishment = 0;
    const vm = cast(game, 'T = Create(Ground, Mass=1, Name="Distant temporary")');
    expect(vm.state, vm.reason).toBe('finished');
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Distant temporary')!;
    const id = rock.Identity;
    game.playerBody.setTranslation({ x: 200, y: 1, z: 0 }, true);
    game.streamAround();
    expect(game.world.entities[id]).toBeDefined();
    expect(game.bindings.has(id)).toBe(true);
    const energy = game.player.Energy!.Current;
    for (let i = 0; i < 60; i++) game.step(1 / 60);
    expect(game.player.Energy!.Current).toBeLessThan(energy);
    expect(game.world.entities[id]).toBeDefined();
    game.dispose();
});
it('reinforces matter using WEP energy and keeps its upkeep live offscreen', () => {
    const game = new SandboxWorld()
    game.player.Energy!.Replenishment = 0
    expect(cast(game, 'T = Create(Ground, Mass=1, Name="Reinforce specimen")').state).toBe('finished')
    const rock = Object.values(game.world.entities).find(e => e.Name === 'Reinforce specimen')!
    const source = 'R = Observe.Search(Name="Reinforce specimen", Radius=10).First\nModify.TransferEnergy(R, 1)'
    const oracle = new Machine(compile(source), structuredClone(game.world), game.playerId).run()
    const vm = cast(game, source)
    expect(vm.state, vm.reason).toBe('finished')
    expect(oracle.state, oracle.reason).toBe('finished')
    expect(vm.spent).toBeCloseTo(oracle.spent, 9)
    expect(rock.reinforcement).toEqual(oracle.world.entities[rock.Identity].reinforcement)
    expect(rock.reinforcement).toBeDefined()
    game.playerBody.setTranslation({ x: 200, y: 1, z: 0 }, true)
    game.streamAround()
    expect(game.bindings.has(rock.Identity)).toBe(true)
    const energy = game.player.Energy!.Current
    for (let i = 0; i < 60; i++) game.step(1 / 60)
        expect(game.player.Energy!.Current).toBeLessThan(energy)
    game.dispose()
})
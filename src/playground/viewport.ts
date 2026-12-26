import type { World, Vec } from '../world/model'
import { drawingTools, drawSymbol, symbolTile } from './symbols'
type P = [number, number]
const colors: Record<string, string> = {
  Water: '#69c8ff',
  Ground: '#a0b59d',
  Crystal: '#b197ff',
  Human: '#63e5c4',
  Fire: '#ffad64',
  Air: '#b9e0db',
  Energy: '#e8cd83',
  Instrument: '#e2ba72',
}
export class Viewport {
  temperatures = false
  grid = true
  showTrails = true
  zoom = 1
  pan: P = [0, 0]
  private symbols = new Map<string, HTMLCanvasElement>()
  private trailWorld?: World
  private trails = new Map<string, Vec[]>()
  private hits: { id: string; x: number; y: number; r: number }[] = []
  private center: Vec = [0, 0, 0]
  private span = 6
  private mouse?: {
    x: number
    y: number
    px: number
    py: number
    moved: boolean
  }
  constructor(
    private canvas: HTMLCanvasElement,
    private world: () => World,
    private selected: () => string,
    private select: (id: string) => void,
  ) {
    new ResizeObserver(() => this.draw()).observe(canvas.parentElement!)
    canvas.onpointerdown = (e) => {
      this.mouse = {
        x: e.clientX,
        y: e.clientY,
        px: this.pan[0],
        py: this.pan[1],
        moved: false,
      }
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove = (e) => {
      const m = this.mouse
      if (!m) return
      const dx = e.clientX - m.x,
        dy = e.clientY - m.y
      if (Math.hypot(dx, dy) > 3) m.moved = true
      if (m.moved) {
        this.pan = [m.px + dx, m.py + dy]
        this.draw()
      }
    }
    canvas.onpointerup = (e) => {
      if (!this.mouse?.moved) {
        const box = canvas.getBoundingClientRect()
        const x = e.clientX - box.left,
          y = e.clientY - box.top
        const hit = this.hits
          .slice()
          .reverse()
          .find((p) => Math.hypot(x - p.x, y - p.y) < p.r)
        if (hit) this.select(hit.id)
      }
      this.mouse = undefined
    }
    canvas.onpointercancel = () => (this.mouse = undefined)
    canvas.onwheel = (e) => {
      e.preventDefault()
      this.zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1)
    }
    canvas.ondblclick = () => this.fit()
  }
  zoomBy(n: number) {
    this.zoom = Math.max(0.18, Math.min(5, this.zoom * n))
    this.draw()
  }
  fit() {
    this.pan = [0, 0]
    this.zoom = 1
    const es = Object.values(this.world().entities)
    if (es.length) {
      const axes = [0, 1, 2].map((i) => es.map((e) => e.Position[i]))
      this.center = axes.map(
        (a) => (Math.max(...a) + Math.min(...a)) / 2,
      ) as Vec
      this.span = Math.max(
        6,
        ...axes.map((a) => Math.max(...a) - Math.min(...a) + 1),
      )
    }
    this.draw()
  }
  draw() {
    const canvas = this.canvas,
      w = this.world(),
      width = canvas.clientWidth,
      height = canvas.clientHeight
    if (width < 2 || height < 2) return
    const dpr = Math.min(devicePixelRatio || 1, 2)
    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
    }
    const c = canvas.getContext('2d')!
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    const bg = c.createRadialGradient(
      width * 0.5,
      height * 0.48,
      1,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72,
    )
    bg.addColorStop(0, '#15232a')
    bg.addColorStop(0.7, '#101a22')
    bg.addColorStop(1, '#0c131b')
    c.fillStyle = bg
    c.fillRect(0, 0, width, height)
    const s =
      Math.min(width / (this.span * 1.9), height / (this.span * 1.46)) *
      this.zoom
    const ox = width * 0.5 + this.pan[0],
      oy = height * 0.52 + this.pan[1]
    const project = (x: number, y: number, z = 0): P => [
      ox + (x - this.center[0] + (y - this.center[1])) * s * 0.84,
      oy +
        (x - this.center[0] - (y - this.center[1])) * s * 0.43 -
        (z - this.center[2]) * s * 0.95,
    ]
    const { path, line } = drawingTools(c)
    if (this.grid) {
      const stride = Math.max(1, 2 ** Math.ceil(Math.log2(12 / s))),
        extent = Math.min(320, Math.ceil((width + height) / s / stride) * 2),
        cx = Math.floor(this.center[0] / stride),
        cy = Math.floor(this.center[1] / stride)
      for (let i = -extent; i <= extent; i++) {
        const x = (cx + i) * stride,
          y = (cy + i) * stride
        line(
          project(x, (cy - extent) * stride),
          project(x, (cy + extent) * stride),
          x === 0 ? '#30504f' : i % 5 === 0 ? '#25353e' : '#1e2b34',
          0.7,
        )
        line(
          project((cx - extent) * stride, y),
          project((cx + extent) * stride, y),
          y === 0 ? '#30434b' : i % 5 === 0 ? '#25353e' : '#1e2b34',
          0.7,
        )
      }
    }
    const base = project(0, 0)
    const size = 4.25
    const corners = [
      project(-size, -size),
      project(-size, size),
      project(size, size),
      project(size, -size),
    ]
    path(corners, '#39565b66', '#19323421', 1, true)
    for (const [x, y] of [
      [-size, -size],
      [-size, size],
      [size, size],
      [size, -size],
    ]) {
      line(project(x - 0.12, y), project(x + 0.12, y), '#6f9694')
      line(project(x, y - 0.12), project(x, y + 0.12), '#6f9694')
    }
    c.font = '9px Consolas, monospace'
    c.fillStyle = '#678487'
    c.fillText('0, 0', base[0] + 5, base[1] + 10)
    for (const link of [
      ...w.links,
      ...w.transfers.filter((t) => w.time - t.time < 3),
    ]) {
      const a = w.entities[link.a],
        b = w.entities[link.b]
      if (!a || !b) continue
      c.setLineDash([4, 4])
      line(
        project(...a.Position),
        project(...b.Position),
        'amount' in link ? '#dcba79' : '#ae8af0',
        2,
      )
      c.setLineDash([])
    }
    if (this.trailWorld !== w) {
      this.trails.clear()
      this.trailWorld = w
    }
    for (const id of this.trails.keys()) if (!Object.hasOwn(w.entities, id)) this.trails.delete(id)
    this.hits = []
    const ordered = Object.values(w.entities).sort(
      (a, b) => project(...a.Position)[1] - project(...b.Position)[1],
    )
    for (const e of ordered) {
      const [x, y] = project(...e.Position),
        ground = project(e.Position[0], e.Position[1], 0)
      const col = colors[e.Material] ?? '#a5becd'
      const history = this.trails.get(e.Identity)
      if (!history) this.trails.set(e.Identity, [[...e.Position]])
      else {
        const last = history[history.length - 1]
        if (e.Position.some((value, i) => value !== last[i])) {
          if (history.length >= 24) history.shift()
          history.push([...e.Position])
        }
        if (this.showTrails && history.length > 1) path(history.map(p => project(...p)), col + '88', undefined, 1.5)
      }
      const chosen = e.Identity === this.selected(),
        scale =
          Math.min(2.4, Math.max(0.27, s / 35)) *
          Math.max(
            0.65,
            Math.min(
              1.6,
              Math.cbrt(
                (e.Geometry.dims.Radius ?? e.Geometry.dims.Length ?? 0.5) / 0.5,
              ),
            ),
          )
      const radius = 25 * scale
      if (e.Position[2] !== 0) {
        c.setLineDash([2, 4])
        line([x, y], ground, col + '88')
        c.setLineDash([])
      }
      if (e.Velocity.some((n) => n !== 0)) {
        const to = e.Position.map((n, i) => n + e.Velocity[i]) as Vec
        c.setLineDash([3, 4])
        line([x, y], project(...to), col)
        c.setLineDash([])
      }
      const portal = w.links.some(
        (l) => l.a === e.Identity || l.b === e.Identity,
      )
      if (ordered.length <= 12) {
        c.save()
        c.translate(x, y)
        c.scale(scale, scale)
        drawSymbol(c, e, col, chosen, portal)
        c.restore()
      } else {
        const key = JSON.stringify([
          e.Material,
          e.kind,
          e.Geometry.shape,
          e.bound,
          e.TimeRate !== 1,
          chosen,
          portal,
        ])
        let tile = this.symbols.get(key)
        if (!tile) {
          tile = symbolTile(e, col, chosen, portal)
          if (this.symbols.size >= 96) this.symbols.clear()
          this.symbols.set(key, tile)
        }
        c.drawImage(
          tile,
          x - 52 * scale,
          y - 65 * scale,
          104 * scale,
          104 * scale,
        )
      }
      this.hits.push({
        id: e.Identity,
        x,
        y: y - 15 * scale,
        r: Math.max(radius, 17),
      })
      if (ordered.length > 32 && !chosen && !this.temperatures) continue
      const label =
        e.Name +
        (this.temperatures
          ? ' · ' + Number(e.Temperature.toFixed(1)) + ' °C'
          : '')
      const ly = y + Math.max(17, 22 * scale)
      c.font = '10px ui-monospace, Consolas, monospace'
      const tw = c.measureText(label).width + 19
      c.fillStyle = chosen ? '#15302d' : '#131d26'
      c.strokeStyle = chosen ? '#3a7466' : '#35434c'
      c.lineWidth = 1
      c.beginPath()
      c.roundRect(x - tw / 2, ly, tw, 17, 3)
      c.fill()
      c.stroke()
      c.fillStyle = col
      c.fillRect(x - tw / 2 + 5, ly + 7, 3, 3)
      c.fillStyle = chosen ? '#abebd4' : '#bfccd0'
      c.fillText(label, x - tw / 2 + 12, ly + 12)
    }
    const ax = width - 33,
      ay = height - 30
    c.font = '9px Consolas, monospace'
    for (const [dx, dy, col, label] of [
      [16, 7, '#b98687', 'X'],
      [14, -8, '#7da89b', 'Y'],
      [0, -18, '#829dc4', 'Z'],
    ] as const) {
      line([ax, ay], [ax + dx, ay + dy], col, 1.2)
      c.fillStyle = col
      c.fillText(label, ax + dx - 3, ay + dy + (dy > 0 ? 9 : -3))
    }
  }
}

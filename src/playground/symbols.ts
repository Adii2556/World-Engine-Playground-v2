import type { Entity } from '../world/model'
type P = [number, number]
export function drawingTools(c: CanvasRenderingContext2D) {
  const path = (
    pts: P[],
    stroke: string,
    fill?: string,
    lw = 1,
    close = false,
  ) => {
    c.beginPath()
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
    if (close) c.closePath()
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = lw
      c.stroke()
    }
  }
  const line = (a: P, b: P, col: string, lw = 1) =>
    path([a, b], col, undefined, lw)
  return { path, line }
}
export function symbolTile(
  e: Entity,
  col: string,
  chosen: boolean,
  portal: boolean,
) {
  const tile = document.createElement('canvas')
  tile.width = 208
  tile.height = 208
  const c = tile.getContext('2d')!
  c.setTransform(2, 0, 0, 2, 104, 130)
  drawSymbol(c, e, col, chosen, portal)
  return tile
}
export function drawSymbol(
  c: CanvasRenderingContext2D,
  e: Entity,
  col: string,
  chosen: boolean,
  portal: boolean,
) {
  const { path, line } = drawingTools(c)
  const halo = c.createRadialGradient(0, -13, 1, 0, -13, 48)
  halo.addColorStop(0, col + (chosen ? '38' : '23'))
  halo.addColorStop(1, col + '00')
  c.fillStyle = halo
  c.fillRect(-48, -61, 96, 96)
  const ellipse = (
    rx: number,
    ry: number,
    fill: string,
    stroke = '',
    yy = 0,
    lw = 1,
  ) => {
    c.beginPath()
    c.ellipse(0, yy, rx, ry, 0, 0, Math.PI * 2)
    if (fill) {
      c.fillStyle = fill
      c.fill()
    }
    if (stroke) {
      c.lineWidth = lw
      c.strokeStyle = stroke
      c.stroke()
    }
  }
  ellipse(23, 10, '#070e14aa')
  if (portal) {
    c.save()
    c.translate(0, -17)
    c.rotate(-0.13)
    ellipse(19, 32, '#9282dc0e', '#9784d4', 0, 1.4)
    ellipse(22, 35, '', '#8c78bc77')
    c.restore()
  }
  if (chosen || e.bound || e.TimeRate !== 1) {
    const hue = e.bound ? '#e8ac69' : e.TimeRate !== 1 ? '#b397f2' : col
    ellipse(31, 14, hue + '0f', hue + 'a0', 0)
    c.setLineDash([3, 4])
    ellipse(36, 17, '', hue + '70')
    c.setLineDash([])
    for (const sign of [-1, 1]) {
      line([sign * 32, 0], [sign * 40, 0], hue)
      line([0, sign * 14], [0, sign * 19], hue)
    }
  }
  // Each silhouette is projected from its entity's actual world position.
  const poly = (pts: P[], fill: string, stroke: string = '') =>
    path(pts, stroke, fill, 0.85, true)
  if (e.kind === 'living') {
    ellipse(14, 6, '#23423f', '#5c9a87', -1)
    poly(
      [
        [-12, -3],
        [-6, -22],
        [-4, -31],
        [4, -32],
        [9, -21],
        [13, -4],
        [3, 1],
      ],
      '#2a7166',
      '#6fc6ae',
    )
    poly(
      [
        [-12, -3],
        [-6, -20],
        [0, -24],
        [-2, -2],
      ],
      '#438e7a',
    )
    poly(
      [
        [0, -24],
        [5, -27],
        [9, -15],
        [11, -4],
        [0, -1],
      ],
      '#245448',
    )
    poly(
      [
        [-11, -18],
        [-5, -30],
        [2, -32],
        [7, -27],
        [1, -23],
        [-2, -18],
      ],
      '#78bba3',
    )
    poly(
      [
        [-6, -31],
        [0, -44],
        [7, -32],
        [3, -26],
        [-3, -26],
      ],
      '#75c6af',
      '#a4e5c7',
    )
    poly(
      [
        [-4, -32],
        [1, -36],
        [5, -32],
        [2, -28],
        [-2, -28],
      ],
      '#122f31',
    )
    line([-0.5, -31], [2, -31], '#bee4bd', 1)
    line([12, -2], [17, -34], '#beb198', 2)
    line([8, -20], [14, -17], '#67a58d', 3)
    poly(
      [
        [14, -36],
        [18, -42],
        [20, -36],
        [17, -31],
      ],
      '#89f6d8',
      '#b1ffe7',
    )
  } else if (e.kind === 'crystal' || e.Material === 'Energy') {
    const shard = (dx: number, dy: number, h: number, r: number) => {
      poly(
        [
          [dx - r, dy - h * 0.68],
          [dx + 1, dy - h],
          [dx + 2, dy],
          [dx - r * 0.72, dy - 3],
        ],
        '#9272d5',
        '#b49ced',
      )
      poly(
        [
          [dx + 1, dy - h],
          [dx + r, dy - h * 0.66],
          [dx + r * 0.68, dy - 3],
          [dx + 2, dy],
        ],
        '#6853a8',
        '#a48bcf',
      )
      poly(
        [
          [dx - r, dy - h * 0.68],
          [dx + 1, dy - h],
          [dx + r, dy - h * 0.66],
          [dx, dy - h * 0.52],
        ],
        '#c7b1f0',
        '#ddcaff',
      )
    }
    shard(-9, -1, 23, 7)
    shard(0, 0, 42, 9)
    shard(10, 2, 18, 6)
  } else if (e.Material === 'Water' && e.Geometry.shape === 'Sphere') {
    ellipse(17, 7, '#173c55', '#568caf', -1)
    const g = c.createRadialGradient(-6, -23, 1, 3, -16, 18)
    g.addColorStop(0, '#bef0ff')
    g.addColorStop(0.25, '#73c9ef')
    g.addColorStop(0.65, '#3c87b4')
    g.addColorStop(1, '#1e4d78')
    c.beginPath()
    c.arc(0, -17, 15, 0, Math.PI * 2)
    c.fillStyle = g
    c.fill()
    c.strokeStyle = '#7dccf4'
    c.stroke()
    c.beginPath()
    c.ellipse(0, -17, 14.4, 6, -0.3, 0.1, Math.PI * 1.65)
    c.strokeStyle = '#b4e8ff88'
    c.stroke()
  } else if (e.Material === 'Fire') {
    poly(
      [
        [-12, -3],
        [-15, -17],
        [-7, -14],
        [-5, -36],
        [1, -25],
        [7, -41],
        [9, -22],
        [15, -13],
        [11, -3],
        [1, 1],
      ],
      '#dc8548',
      '#f8af66',
    )
    poly(
      [
        [-5, -3],
        [-7, -14],
        [-1, -11],
        [3, -24],
        [8, -8],
        [4, 0],
      ],
      '#ffda86',
    )
  } else if (
    e.Geometry.shape === 'Cube' ||
    e.Geometry.shape === 'Cuboid' ||
    e.Material === 'Ground'
  ) {
    poly(
      [
        [-19, -13],
        [-3, -22],
        [18, -13],
        [1, -4],
      ],
      '#829584',
      '#9aafa0',
    )
    poly(
      [
        [-19, -13],
        [1, -4],
        [1, 6],
        [-19, -3],
      ],
      '#586b64',
      '#83978c',
    )
    poly(
      [
        [1, -4],
        [18, -13],
        [18, -3],
        [1, 6],
      ],
      '#3c514e',
      '#74887a',
    )
    line([-11, -15], [6, -8], '#a4b2a2')
    line([-6, -18], [12, -11], '#a4b2a2')
    line([-10, -9], [-10, 0], '#748578')
    line([9, -8], [9, 1], '#60766a')
  } else if (e.Geometry.shape === 'Cone') {
    poly(
      [
        [-15, 0],
        [0, -31],
        [15, 0],
      ],
      col + '99',
      col,
    )
    ellipse(15, 5, col + 'aa', col)
  } else if (e.Geometry.shape === 'Plane') {
    poly(
      [
        [-22, -4],
        [-4, -13],
        [20, 0],
        [2, 9],
      ],
      col + '77',
      col,
    )
  } else if (e.Geometry.shape === 'Cylinder') {
    c.fillStyle = col + '88'
    c.fillRect(-13, -22, 26, 22)
    ellipse(13, 5, col + 'aa', col, -22)
    ellipse(13, 5, col + '77', col)
  } else {
    ellipse(15, 15, col + '77', col, -15)
    ellipse(18, 6, '', col + '77', -13)
  }
}

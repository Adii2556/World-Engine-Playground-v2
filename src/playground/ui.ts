import {
  Box,
  Boxes,
  FlaskConical,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Code2,
  Activity,
  ChevronDown,
  ChevronRight,
  Plus,
  FileCode2,
  Search,
  Folder,
  Braces,
  Play,
  Pause,
  StepForward,
  Square,
  RotateCcw,
  Save,
  Terminal,
  Clock3,
  Focus,
  Minus,
  Maximize2,
  Grid2X2,
  Orbit,
  Zap,
  UserRound,
  Diamond,
  Mountain,
  Droplet,
  Flame,
  CircleDot,
  SlidersHorizontal,
  ArrowUpRight,
  X,
  Download,
  Upload,
  Trash2,
  Unplug,
  Link2,
  ScanLine,
  GitBranch,
  TriangleAlert,
  CheckCheck,
  MoreHorizontal,
  Undo2,
  Redo2,
  createElement,
} from 'lucide'
const icons = {
  Box,
  Boxes,
  FlaskConical,
  BookOpen,
  PanelLeftClose,
  PanelLeftOpen,
  Settings2,
  Code2,
  Activity,
  ChevronDown,
  ChevronRight,
  Plus,
  FileCode2,
  Search,
  Folder,
  Braces,
  Play,
  Pause,
  StepForward,
  Square,
  RotateCcw,
  Save,
  Terminal,
  Clock3,
  Focus,
  Minus,
  Maximize2,
  Grid2X2,
  Orbit,
  Zap,
  UserRound,
  Diamond,
  Mountain,
  Droplet,
  Flame,
  CircleDot,
  SlidersHorizontal,
  ArrowUpRight,
  X,
  Download,
  Upload,
  Trash2,
  Unplug,
  Link2,
  ScanLine,
  GitBranch,
  TriangleAlert,
  CheckCheck,
  MoreHorizontal,
  Undo2,
  Redo2,
}
export type Icon = keyof typeof icons
const iconMarkup = new Map<string, string>()
export function ic(key: Icon, size = 15) {
  const id = key + '-' + size
  const cached = iconMarkup.get(id)
  if (cached) return cached
  const svg = createElement(icons[key], {
    width: String(size),
    height: String(size),
    'stroke-width': '1.65',
    'aria-hidden': 'true',
  }).outerHTML
  iconMarkup.set(id, svg)
  return svg
}
export const esc = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  )
export const btn = (
  key: string,
  icon: Icon,
  label: string,
  classes = '',
  iconOnly = false,
) =>
  '<button type="button" data-act="' +
  key +
  '" title="' +
  esc(label) +
  '" aria-label="' +
  esc(label) +
  '" class="' +
  classes +
  (iconOnly ? ' icon-btn' : '') +
  '">' +
  ic(icon) +
  (iconOnly ? '' : '<span>' + esc(label) + '</span>') +
  '</button>'
export const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
export function dialog(title: string, body: string, wide = false) {
  const d = el<HTMLDialogElement>('dialog')
  d.className = wide ? 'wide' : ''
  d.innerHTML =
    '<div class="modal-head"><h2>' +
    esc(title) +
    '</h2>' +
    btn('close-dialog', 'X', 'Close', '', true) +
    '</div><div class="modal-body">' +
    body +
    '</div>'
  if (!d.open) d.showModal()
}
export const format = (n: number) =>
  Number(n.toFixed(2)).toLocaleString('en-US', { maximumFractionDigits: 2 })

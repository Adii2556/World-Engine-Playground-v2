import { Fault, type Token } from './ast'
export function tokenize(source: string): Token[] {
  const out: Token[] = []
  let offset = 0,
    line = 1,
    column = 1
  const pattern =
    /(?:[ \t\r]+|\n|#[^\n]*|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"|(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_][A-Za-z_0-9]*|==|!=|>=|<=|&&|\|\||[{}()[\].,:;+*/=!<>-])/y
  while (offset < source.length) {
    pattern.lastIndex = offset
    const raw = pattern.exec(source)?.[0]
    const at = { offset, line, column }
    if (!raw)
      throw new Fault(
        at,
        'Unexpected character ' + source[offset],
        'Check punctuation and close strings with double quotes.',
      )
    offset += raw.length
    column += raw.length
    if (raw === '\n') {
      line++
      column = 1
    }
    if (/^[ \t\r#]/.test(raw) || raw.startsWith('//')) continue
    const kind =
      raw === '\n' || raw === ';'
        ? 'end'
        : raw[0] === '"'
          ? 'string'
          : /^[\d.]\d|^\d/.test(raw)
            ? 'number'
            : /^\w/.test(raw)
              ? 'name'
              : 'symbol'
    out.push({ ...at, kind, text: raw })
  }
  out.push({ offset, line, column, kind: 'eof', text: '' })
  return out
}

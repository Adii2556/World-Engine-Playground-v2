export type Loc = { line: number; column: number; offset: number }
export type Token = Loc & {
  kind: 'name' | 'number' | 'string' | 'symbol' | 'end' | 'eof'
  text: string
}
export class Fault extends Error {
  constructor(
    readonly at: Loc,
    message: string,
    readonly hint = '',
  ) {
    super(message)
  }
}
export type Expr = { at: Loc } & (
  | { k: 'literal'; value: string | number | boolean }
  | { k: 'name'; name: string }
  | { k: 'list' | 'vector'; items: Expr[] }
  | { k: 'index'; base: Expr; index: Expr }
  | { k: 'comprehension'; name: string; list: Expr; value: Expr; condition?: Expr }
  | { k: 'field'; base: Expr; field: string }
  | { k: 'call'; name: string; args: { name?: string; expr: Expr }[] }
  | { k: 'unary'; op: string; expr: Expr }
  | { k: 'binary'; op: string; left: Expr; right: Expr }
)
export type Stmt = { at: Loc } & (
  | { k: 'for'; name: string; list: Expr; body: Stmt[] }
  | { k: 'set'; name: string; mode: string; value: Expr }
  | { k: 'expr'; value: Expr }
  | { k: 'if' | 'while'; condition: Expr; body: Stmt[]; other: Stmt[] }
  | {
      k: 'fn'
      name: string
      params: { name: string; type: string }[]
      type: string
      body: Stmt[]
    }
  | { k: 'try'; body: Stmt[]; error: string; other: Stmt[] }
  | { k: 'return'; value?: Expr }
  | { k: 'stop' }
  | { k: 'import'; module: string }
)
export type Op = { code: string; at: Loc; arg?: any }
export type Routine = { code: Op[]; params: string[]; result: string }
export type Program = {
  code: Op[]
  functions: Map<string, Routine>
  classes: string[]
  ast: Stmt[]
}

import ts from "typescript";
import { functionValue } from "./function.js";

// Annotate only the build copy. The browser imports unmodified named exports.
export function mark(source: string, path: string) {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  const lines = [source];
  function add(fn: ts.FunctionLikeDeclaration, id: ts.BindingName | undefined, isDefault: boolean) {
    const body = fn.body;
    if (!body || !ts.isBlock(body)) return;
    const first = body.statements[0];
    if (!first || !ts.isExpressionStatement(first) || !ts.isStringLiteral(first.expression) ||
      first.expression.text !== "use client") return;
    if (!id || !ts.isIdentifier(id) || fn.asteriskToken ||
        ts.getModifiers(fn)?.some(mod => mod.kind === ts.SyntaxKind.AsyncKeyword)) {
      throw Error(path + ' needs a named, synchronous "use client" function.');
    }
    const key = JSON.stringify([path, isDefault ? "default" : id.text]);
    lines.push(';Object.defineProperty(' + id.text + ',Symbol.for("ralts.client"),{value:' + key + '});');
  }
  for (const node of file.statements) {
    if (!ts.canHaveModifiers(node)) continue;
    const mods = ts.getModifiers(node) ?? [];
    if (!mods.some(m => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    if (ts.isFunctionDeclaration(node)) add(node, node.name, mods.some(m => m.kind === ts.SyntaxKind.DefaultKeyword));
    if (ts.isVariableStatement(node)) for (const decl of node.declarationList.declarations) {
      const fn = functionValue(decl.initializer);
      if (fn) add(fn, decl.name, false);
    }
  }
  return lines.join("\n");
}

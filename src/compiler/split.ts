import ts from "typescript";
import { functionValue } from "./function.js";

// esbuild assigns all exports of one module to the same chunk. Separate
// independent function declarations only. Keep modules with shared state,
// side effects, or references to sibling declarations intact.
export function isolate(source: string, name: string, path: string) {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
  const functions = new Map<string, ts.Statement>();
  const imports: string[] = [];
  for (const node of file.statements) {
    if (ts.isImportDeclaration(node)) {
      imports.push(node.getText(file));
    } else if (ts.isFunctionDeclaration(node) && node.name) {
      functions.set(node.name.text, node);
    } else if (ts.isVariableStatement(node) && node.declarationList.declarations.length === 1) {
      const decl = node.declarationList.declarations[0];
      if (!ts.isIdentifier(decl.name) || !functionValue(decl.initializer)) return;
      functions.set(decl.name.text, node);
    } else if (!(ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node))) return;
  }
  const target = functions.get(name);
  if (!target) return;
  function referencesSibling(node: ts.Node): boolean {
    if (ts.isIdentifier(node) && node.text !== name && functions.has(node.text)) return true;
    return !!ts.forEachChild(node, referencesSibling);
  }
  if (referencesSibling(target)) return;
  return [...imports, target.getText(file)].join("\n");
}

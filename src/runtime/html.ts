import { jsx, renderComponent } from "@lumeland/ssx/jsx-runtime";
import { isNode } from "./tree.js";

// Keep the SSX serializer entirely in the build graph.
function convert(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(convert);
  if (isNode(value) && typeof value.type === "string") {
    const props = { ...value.props };
    for (const [key, val] of Object.entries(props)) {
      if (key === "children") props.children = convert(val);
      else if (typeof val === "string") props[key] = val.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    }
    return jsx(value.type, props);
  }
  if (value == null || typeof value === "boolean") return "";
  if (typeof value === "number" || typeof value === "string") return value;
  throw Error("Invalid child. Render a primitive, an element or a list.");
}
export function html(tree: unknown) { return renderComponent(convert(tree)); }

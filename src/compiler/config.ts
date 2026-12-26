/** Convert one real input file to a TSX module. Paths are relative to the project root. */
export type Loader = (text: string, file: string) => string | Promise<string>;

export interface Budgets {
  initial: number;
  deferred: number;
}

export interface Sizes {
  /** Gzipped bytes required before any deferred activation. */
  initial: number;
  /** Additional gzip bytes for each deferred import, relative to the initial graph. */
  deferred: number[];
  /** Unique gzip bytes across the complete route. */
  total: number;
}

export type BasePath = "/" | `/${string}/`;

export interface Config {
  /** Deployment prefix, for example /project/. Defaults to /. */
  base?: BasePath;
  /** Maximum gzip bytes for initial JS and each additional deferred import. */
  budgets?: Partial<Budgets>;
  /** Convert a project file to TSX once per build. */
  loaders?: Record<`.${string}`, Loader>;
}

export interface BuildOptions extends Config {
  /** Project directory, defaulting to the current working directory. */
  root?: string;
}

export interface PageReport extends Sizes {
  route: string;
}

export interface BuildResult {
  output: string;
  pages: PageReport[];
}

export function basePath(value: string): BasePath {
  if (!/^\/(?:[\w-]+\/)*$/.test(value)) throw Error("Expected a base such as / or /my-repo/.");
  return value as BasePath;
}

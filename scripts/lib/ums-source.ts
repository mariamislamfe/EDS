/**
 * The full catalogue of umsdental.com, put together the way their own site does it: a list built into the
 * site's code, changed by /api/products ("overrides": edits, additions and deletions).
 */
const SITE = "https://www.umsdental.com";
type Raw = { id: string | number; name?: string; _deleted?: boolean };

/** The text of a JS template literal starting right after its opening backtick. */
export function readTemplate(code: string, at: number) {
  const escapes: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f", v: "\v", "0": "\0" };
  const out: string[] = [];
  for (let i = at; i < code.length && code[i] !== "`"; i++) {
    if (code[i] !== "\\") { out.push(code[i]); continue; }
    const c = code[++i];
    if (c === "u") { out.push(String.fromCharCode(parseInt(code.slice(i + 1, i + 5), 16))); i += 4; }
    else if (c === "x") { out.push(String.fromCharCode(parseInt(code.slice(i + 1, i + 3), 16))); i += 2; }
    else out.push(escapes[c] ?? c);
  }
  return out.join("");
}

export function merge<T extends Raw>(base: T[], overrides: Record<string, T>) {
  const edited = Object.values(overrides).filter((p) => p?.id && p.name?.trim());
  const byId = new Map(base.map((p) => [String(p.id), p]));
  // the ones edited on their site first, in the order of the first import: a link shared by two products stays with the same one
  const first = edited.map((p) => ({ ...byId.get(String(p.id)), ...p }));
  const done = new Set(first.map((p) => String(p.id)));
  const rest = base.filter((p) => !done.has(String(p.id))).map((p) => ({ ...p, ...overrides[String(p.id)] }));
  const all = [...first, ...rest] as T[];
  return { live: all.filter((p) => !p._deleted), deleted: all.filter((p) => p._deleted) };
}

export async function fetchUms<T extends Raw>() {
  const get = async (path: string) => {
    const r = await fetch(SITE + path, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`UMS ${path}: ${r.status}`);
    return r;
  };
  const [home, api] = await Promise.all([get("/").then((r) => r.text()), get(`/api/products?_=${Date.now()}`).then((r) => r.json() as Promise<{ overrides: Record<string, T> }>)]);
  const script = home.match(/src="(\/assets\/index-[^"]+\.js)"/)?.[1];
  if (!script) throw new Error("UMS changed its site: its code file wasn't found");
  const code = await (await get(script)).text();
  const start = code.search(/JSON\.parse\(`\[\{"id":\d+,"name":/);
  if (start < 0) throw new Error("UMS changed its site: its built-in product list wasn't found");
  return merge(JSON.parse(readTemplate(code, start + "JSON.parse(`".length)) as T[], api.overrides);
}

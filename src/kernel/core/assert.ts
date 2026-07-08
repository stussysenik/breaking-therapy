// assertNever — the single sanctioned throw site in the domain. Reached only if
// a `kind`-tagged union grows a variant a switch forgot to handle; the `never`
// parameter makes that a compile error first, and a runtime guard second.

export function assertNever(x: never): never {
  throw new Error(`unreachable: unhandled variant ${JSON.stringify(x)}`);
}

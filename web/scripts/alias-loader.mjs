// Node module hooks for running TypeScript tests with `node --test`: resolves the
// "@/..." path alias (tsconfig "paths") to src/, adding the ".ts" extension that the
// bundler normally infers. Registered by scripts/register-alias.mjs.

const SRC = new URL("../src/", import.meta.url);

export async function resolve(specifier, context, nextResolve) {
  if (specifier === "./ru-plurals" && context.parentURL === new URL("i18n/index.ts", SRC).href) {
    return nextResolve("./ru-plurals.ts", context);
  }
  if (specifier.startsWith("@/")) {
    const base = new URL(specifier.slice(2), SRC).href;
    for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) {
      try {
        return await nextResolve(candidate, context);
      } catch {
        // try the next candidate
      }
    }
  }
  return nextResolve(specifier, context);
}

// Mirror the bundler's locale imports for the static demo tests.
export function load(url, context, nextLoad) {
  if (url.startsWith(new URL("i18n/locales/", SRC).href) && url.endsWith(".json")) {
    return nextLoad(url, { ...context, importAttributes: { type: "json" } });
  }
  return nextLoad(url, context);
}

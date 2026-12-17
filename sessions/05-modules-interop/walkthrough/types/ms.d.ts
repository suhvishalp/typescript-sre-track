// Types for the `ms` package, which ships none (and @types/ms isn't installed).
// No import or export at the top level: this file is a global script, so `declare module 'ms'`
// declares the whole module 'ms' for every file in the project.

// STEP 2.4 — an ambient module declaration with two overloads, matching how ms behaves.
declare module 'ms' {
  /** '5m' → 300000. Returns undefined when the text isn't a duration. */
  function ms(value: string): number | undefined;
  /** 300000 → '5m'; with { long: true }, '5 minutes'. */
  function ms(value: number, options?: { long: boolean }): string;
  export default ms;
}

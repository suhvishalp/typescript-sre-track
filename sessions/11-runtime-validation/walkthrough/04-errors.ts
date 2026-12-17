/**
 * Session 11 · Code-along 4 — Error propagation: actionable messages, `cause`, never swallow
 *
 * Run it:    npm run lab -- 11 walk 4
 * Check it:  npm run typecheck
 *
 * Deep inside, failures are values (a Result, a safeParse result). At the edge of the program
 * they become one clear error: what failed, where, and the original error kept as `cause`.
 */
import { z } from 'zod';

// The schema and formatPath from code-along 3, written for you.
const ProbeConfigSchema = z.object({
  service: z.enum(['checkout-api', 'inventory-api', 'payments-api']),
  sloMs: z.number().int().positive(),
  endpoints: z.array(z.string().startsWith('/')).min(1),
});
type ProbeConfig = z.infer<typeof ProbeConfigSchema>;

function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const key of path) {
    if (typeof key === 'number') out += `[${key}]`;
    else out += out === '' ? String(key) : `.${String(key)}`;
  }
  return out === '' ? '(root)' : out;
}

// STEP 4.1 — an error class that carries the actionable details, not just a sentence.
// TODO: class ConfigError extends Error {
//         readonly issues: readonly string[];
//
//         constructor(message: string, issues: readonly string[], options?: ErrorOptions) {
//           super(message, options);
//           this.name = 'ConfigError';
//           this.issues = issues;
//         }
//       }

// STEP 4.2 — wrap low-level failures in one error type, and keep the original as `cause`.
// TODO: function loadProbeConfig(text: string, source: string): ProbeConfig {
//         let raw: unknown;
//         try {
//           raw = JSON.parse(text);
//         } catch (error) {
//           throw new ConfigError(`${source}: not valid JSON`, [], { cause: error });
//         }
//         const result = ProbeConfigSchema.safeParse(raw);
//         if (!result.success) {
//           const issues = result.error.issues.map(
//             (issue) => `${formatPath(issue.path)}: ${issue.message}`,
//           );
//           throw new ConfigError(`${source}: invalid probe config`, issues, {
//             cause: result.error,
//           });
//         }
//         return result.data;
//       }

// STEP 4.3 — the edge of the program decides: report every detail, set the exit code, rethrow the unexpected.
// TODO: function report(text: string, source: string): void {
//         try {
//           const config = loadProbeConfig(text, source);
//           console.log('4.3 loaded', source, '→', config.service, config.endpoints);
//         } catch (error) {
//           if (!(error instanceof ConfigError)) throw error;
//           console.log('4.3', error.message);
//           for (const issue of error.issues) console.log('4.3   -', issue);
//           if (error.cause instanceof SyntaxError) {
//             console.log('4.3   cause:', error.cause.message);
//           }
//           process.exitCode = 1;
//         }
//       }
//
//       report('{ "service": "checkout-api", "sloMs": 300, "endpoints": ["/health"] }', 'probes/checkout.json');
//       report('{ "service": "checkout-api", "sloMs": 300, }', 'probes/payments.json');
//       report('{ "service": "search-api", "sloMs": 0, "endpoints": [] }', 'probes/inventory.json');
// TRY 4.3a — inside the catch block, before the instanceof line: error TS18046, 'error' is of type 'unknown'.
// console.log(error.message);

// STEP 4.4 — the anti-pattern: this "works", hides the broken file, and pages nobody.
// function loadOrDefault(text: string): ProbeConfig {
//   try {
//     return loadProbeConfig(text, 'probe.json');
//   } catch {
//     return { service: 'checkout-api', sloMs: 300, endpoints: ['/health'] };
//   }
// }

// Delete these two lines once you have typed STEP 4.2.
export type { ProbeConfig };
void [ProbeConfigSchema, formatPath];

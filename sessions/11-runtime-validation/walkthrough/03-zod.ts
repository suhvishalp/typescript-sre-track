/**
 * Session 11 · Code-along 3 — The same checks with Zod: one schema, one source of truth
 *
 * Run it:    npm run lab -- 11 walk 3
 * Check it:  npm run typecheck
 *
 * A Zod schema is a runtime value that knows how to check data. z.infer turns it into a type,
 * so the check and the type can never drift apart.
 */
import { z } from 'zod';

// STEP 3.1 — describe the data once, as a schema.
// TODO: const ProbeConfigSchema = z.object({
//         service: z.enum(['checkout-api', 'inventory-api', 'payments-api']),
//         sloMs: z.number().int().positive(),
//         endpoints: z.array(z.string().startsWith('/')).min(1),
//         intervalSec: z.number().int().positive().default(30),
//       });

// STEP 3.2 — derive the type from the schema. Hover over ProbeConfig.
// TODO: type ProbeConfig = z.infer<typeof ProbeConfigSchema>;

// STEP 3.3 — safeParse never throws: it returns { success: true, data } or { success: false, error }.
const good: unknown = JSON.parse(
  '{ "service": "checkout-api", "sloMs": 300, "endpoints": ["/health"] }',
);
// TODO: const parsed = ProbeConfigSchema.safeParse(good);
//       if (parsed.success) {
//         const config: ProbeConfig = parsed.data;
//         console.log('3.3 ok:', config);
//       }

// STEP 3.4 — every issue carries a path: where in the data the problem is.
const bad: unknown = JSON.parse(
  '{ "service": "search-api", "sloMs": "300", "endpoints": ["/health", 42] }',
);
// TODO: const failed = ProbeConfigSchema.safeParse(bad);
//       if (!failed.success) {
//         for (const issue of failed.error.issues) {
//           console.log('3.4', issue.path, '·', issue.message);
//         }
//       }

// STEP 3.5 — turn a path into something a human can read: ['endpoints', 1] → 'endpoints[1]'.
// TODO: function formatPath(path: readonly PropertyKey[]): string {
//         let out = '';
//         for (const key of path) {
//           if (typeof key === 'number') out += `[${key}]`;
//           else out += out === '' ? String(key) : `.${String(key)}`;
//         }
//         return out === '' ? '(root)' : out;
//       }
//
//       if (!failed.success) {
//         const messages = failed.error.issues.map(
//           (issue) => `${formatPath(issue.path)}: ${issue.message}`,
//         );
//         console.log('3.5', messages);
//         // Zod ships a formatter too:
//         console.log(z.prettifyError(failed.error));
//       }

// STEP 3.6 — schemas can also convert: '250ms' in the file, 250 in your code.
// TODO: const TimeoutSchema = z
//         .string()
//         .regex(/^\d+ms$/, 'expected a duration like 250ms')
//         .transform((text) => Number.parseInt(text, 10));
//       type TimeoutInput = z.input<typeof TimeoutSchema>;
//       type Timeout = z.infer<typeof TimeoutSchema>;
//       const timeoutIn: TimeoutInput = '250ms';
//       const timeout: Timeout = TimeoutSchema.parse(timeoutIn);
//       console.log('3.6 timeout', timeoutIn, '→', timeout, typeof timeout);

// TRY 3.7 — z.strictObject rejects keys the schema doesn't know (z.object silently drops them).
// console.log(z.strictObject({ sloMs: z.number() }).safeParse({ sloMs: 1, slo: 2 }).error?.issues);

// TRY 3.8 — parse() throws a ZodError instead of returning a result.
// ProbeConfigSchema.parse(bad);

// Delete this line once you have typed STEP 3.4.
void [z, good, bad];

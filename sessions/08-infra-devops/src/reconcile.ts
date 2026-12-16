// Desired-state reconciliation: diff desired vs actual into a plan, then apply it.

export type SpecValue = string | number | boolean;
export type Spec = Readonly<Record<string, SpecValue>>;

export interface Resource {
  readonly name: string;
  readonly spec: Spec;
}

export type Change =
  | { readonly action: 'create'; readonly name: string; readonly spec: Spec }
  | {
      readonly action: 'update';
      readonly name: string;
      readonly from: Spec;
      readonly to: Spec;
      /** Keys whose value differs (or exists on one side only), sorted. */
      readonly fields: readonly string[];
    }
  | { readonly action: 'delete'; readonly name: string; readonly spec: Spec };

export interface Plan {
  /** Creates (by name), then updates (by name), then deletes (by name). */
  readonly changes: readonly Change[];
  /** Names that already match, sorted. */
  readonly unchanged: readonly string[];
}

export interface CloudApi {
  create(resource: Resource): Promise<void>;
  update(resource: Resource): Promise<void>;
  delete(name: string): Promise<void>;
}

export interface ApplyResult {
  readonly applied: readonly Change[];
  /** The first change that failed. Apply stops there; later changes are not attempted. */
  readonly failed?: { readonly change: Change; readonly error: string };
}

export function plan(
  desired: readonly Resource[],
  actual: readonly Resource[],
): Plan {
  // TODO: index both sides by name; throw an Error containing 'duplicate' on a repeated name.
  // TODO: in desired but not actual → create. In both and different → update with the sorted
  //       list of changed fields (compare with !==; a key on one side only counts). In both and
  //       equal → unchanged. In actual but not desired → delete.
  // TODO: order: creates, then updates, then deletes, each sorted by name. Sort `unchanged` too.
  // TODO: never modify `desired` or `actual` (sort copies).
  void actual;
  return {
    changes: desired.map((r) => ({
      action: 'create',
      name: r.name,
      spec: r.spec,
    })),
    unchanged: [],
  };
}

export async function apply(plan: Plan, api: CloudApi): Promise<ApplyResult> {
  // TODO: go through plan.changes in order:
  //       create → api.create({ name, spec }), update → api.update({ name, spec: to }),
  //       delete → api.delete(name). Await each one before the next.
  // TODO: on the first error, stop and return { applied, failed: { change, error: message } }.
  void api;
  return { applied: plan.changes.slice(0, 0) };
}

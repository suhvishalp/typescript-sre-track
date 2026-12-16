// A tiny metrics registry that renders the Prometheus text exposition format.
// https://prometheus.io/docs/instrumenting/exposition_formats/

export type Labels = Readonly<Record<string, string>>;

export interface Counter {
  /** Add `value` (default 1) to the series for `labels`. Negative values throw. */
  inc(labels?: Labels, value?: number): void;
  /** Current value of the series for `labels` (0 if never incremented). */
  get(labels?: Labels): number;
}

export interface Histogram {
  /** Record one observation, e.g. a request duration in milliseconds. */
  observe(value: number): void;
}

export class Registry {
  readonly #names: string[] = [];

  counter(name: string, help: string): Counter {
    // TODO: validate the name (/^[a-zA-Z_:][a-zA-Z0-9_:]*$/) and reject duplicates.
    // TODO: keep one value per label set. Sort label names so {a,b} and {b,a} are the same series.
    // TODO: inc() throws a RangeError for negative or non-finite values.
    // TODO: remember `help` so render() can print it.
    this.#names.push(`${name} ${help}`);
    return {
      inc: () => {},
      get: () => 0,
    };
  }

  histogram(name: string, help: string, buckets: readonly number[]): Histogram {
    // TODO: buckets must be non-empty, finite and strictly increasing (throw otherwise).
    // TODO: observe() adds to the first bucket whose bound is >= value, plus _sum and _count.
    this.#names.push(`${name} ${help} ${buckets.length}`);
    return {
      observe: () => {},
    };
  }

  /** Every metric in registration order: HELP, TYPE, then samples. Ends with a newline. */
  render(): string {
    // TODO: for each metric print `# HELP name help`, `# TYPE name counter|histogram`, then samples.
    //   counter:   `name 0` when unused, else `name{k="v",...} value` per label set
    //   histogram: cumulative `name_bucket{le="..."} n`, then le="+Inf", `name_sum`, `name_count`
    //   Escape \ and newline in help; \, " and newline in label values.
    return this.#names.length > 0 ? '# TODO\n' : '';
  }
}

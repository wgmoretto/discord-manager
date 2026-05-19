export interface MetricsClient {
  counter(name: string, labels?: Record<string, string>, value?: number): void;
  histogram(name: string, labels: Record<string, string>, value: number): void;
  gauge(name: string, labels: Record<string, string>, value: number): void;
}

export interface Logger {
  debug(msg: string, fields?: object): void;
  info(msg: string, fields?: object): void;
  warn(msg: string, fields?: object): void;
  error(msg: string | Error, fields?: object): void;
  child(bindings: Record<string, unknown>): Logger;
}

export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

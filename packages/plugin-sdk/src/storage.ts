export interface KvPage<T = unknown> {
  readonly items: ReadonlyArray<{ readonly key: string; readonly value: T }>;
  readonly cursor?: string;
}

export interface KvClient {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, opts?: { ttlSeconds?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list<T = unknown>(
    prefix: string,
    opts?: { limit?: number; cursor?: string },
  ): Promise<KvPage<T>>;
}

/**
 * SQL surface. WGM-18 picks schema-per-(tenant,plugin) vs row-level RLS; the
 * shape stays the same for plugins.
 */
export interface PluginSqlClient {
  query<T = unknown>(sql: string, params?: ReadonlyArray<unknown>): Promise<ReadonlyArray<T>>;
  exec(sql: string, params?: ReadonlyArray<unknown>): Promise<{ readonly affected: number }>;
}

export interface StorageClient {
  readonly kv: KvClient;
  readonly sql: PluginSqlClient;
}

export interface SecretsClient {
  get(key: string): Promise<string | null>;
  require(key: string): Promise<string>;
}

/**
 * Per-tenant policy: which channels each plugin is allowed to operate in.
 * Default deny — admin must opt-in explicitly in the dashboard.
 */
export interface ChannelPolicyResolver {
  allows(tenantId: string, pluginId: string, channelId: string): boolean;
}

export class InMemoryChannelPolicy implements ChannelPolicyResolver {
  private readonly allowed = new Map<string, Set<string>>();

  allow(tenantId: string, pluginId: string, channelId: string): void {
    const key = `${tenantId}|${pluginId}`;
    let set = this.allowed.get(key);
    if (!set) {
      set = new Set();
      this.allowed.set(key, set);
    }
    set.add(channelId);
  }

  allows(tenantId: string, pluginId: string, channelId: string): boolean {
    return this.allowed.get(`${tenantId}|${pluginId}`)?.has(channelId) ?? false;
  }
}

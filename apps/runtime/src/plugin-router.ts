import type {
  GatewayEvent,
  GatewayEventKind,
  PluginIntent,
  PluginManifest,
} from '@discord-manager/plugin-sdk';
import type { ChannelPolicyResolver } from './channel-policy.js';
import type { PluginHost } from './plugin-host.js';
import type { TenantResolver } from './tenant-resolver.js';

interface InstalledRecord {
  pluginId: string;
  tenantId: string;
  manifest: PluginManifest;
}

const EVENT_TO_INTENT: Record<GatewayEventKind, PluginIntent | null> = {
  'message.create': 'GuildMessages',
  'message.update': 'GuildMessages',
  'message.delete': 'GuildMessages',
  'reaction.add': 'GuildMessageReactions',
  'reaction.remove': 'GuildMessageReactions',
  'member.join': 'GuildMembers',
  'member.leave': 'GuildMembers',
  'member.update': 'GuildMembers',
  'voice.state': 'GuildVoiceStates',
  'interaction.command': null,
  'interaction.component': null,
};

function eventChannelId(event: GatewayEvent): string | null {
  switch (event.kind) {
    case 'message.create':
    case 'message.update':
      return event.message.channelId as unknown as string;
    case 'message.delete':
      return event.channelId as unknown as string;
    case 'reaction.add':
    case 'reaction.remove':
      return event.ref.channelId as unknown as string;
    case 'interaction.command':
    case 'interaction.component':
      return event.interaction.channelId as unknown as string;
    default:
      return null;
  }
}

/**
 * Resolves `guildId → tenantId`, matches each installed plugin in the tenant
 * against the event's intent and channel-policy, and forwards approved
 * events to the {@link PluginHost}. Drops anything blocked at the boundary.
 */
export class PluginRouter {
  private readonly installs: InstalledRecord[] = [];

  constructor(
    private readonly host: PluginHost,
    private readonly tenants: TenantResolver,
    private readonly channelPolicy: ChannelPolicyResolver,
  ) {}

  register(pluginId: string, tenantId: string, manifest: PluginManifest): void {
    this.installs.push({ pluginId, tenantId, manifest });
  }

  /**
   * Apply intent + channel-policy filters and forward to the plugin host.
   * Returns the recipients we actually dispatched to (for tests / metrics).
   */
  route(guildId: string, event: GatewayEvent): ReadonlyArray<InstalledRecord> {
    const tenantId = this.tenants.byGuild(guildId);
    if (!tenantId) return [];
    const intent = EVENT_TO_INTENT[event.kind];
    const channelId = eventChannelId(event);

    const delivered: InstalledRecord[] = [];
    for (const install of this.installs) {
      if (install.tenantId !== tenantId) continue;
      if (intent && !install.manifest.intents.includes(intent)) continue;
      if (
        channelId &&
        !this.channelPolicy.allows(install.tenantId, install.pluginId, channelId)
      ) {
        continue;
      }
      this.host.dispatchEvent(install.pluginId, install.tenantId, event);
      delivered.push(install);
    }
    return delivered;
  }
}

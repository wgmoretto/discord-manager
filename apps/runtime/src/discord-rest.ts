import type {
  BanOptions,
  Channel,
  ChannelCreateOptions,
  ChannelId,
  Emoji,
  InteractionId,
  InteractionResponse,
  Member,
  Message,
  MessageId,
  MessagePayload,
  MessageRef,
  PluginCapability,
  RoleId,
  UserId,
  VoiceSession,
} from '@discord-manager/plugin-sdk';
import {
  toChannelId,
  toMessageId,
} from '@discord-manager/plugin-sdk';

/**
 * Thin port over the actual discord.js REST surface. The runtime ships an
 * adapter that wraps `Client.rest`; tests inject an in-memory implementation.
 */
export interface DiscordRest {
  call(
    capability: PluginCapability,
    method: string,
    args: ReadonlyArray<unknown>,
    ctx: { tenantId: string; pluginId: string },
  ): Promise<unknown>;
}

/**
 * Records calls without touching the network. Suitable for unit tests and the
 * local "hello-world plugin posts to a configured channel" smoke.
 */
export interface RecordedCall {
  capability: PluginCapability;
  method: string;
  args: ReadonlyArray<unknown>;
  tenantId: string;
  pluginId: string;
}

export class FakeDiscordRest implements DiscordRest {
  readonly calls: RecordedCall[] = [];

  async call(
    capability: PluginCapability,
    method: string,
    args: ReadonlyArray<unknown>,
    ctx: { tenantId: string; pluginId: string },
  ): Promise<unknown> {
    this.calls.push({ capability, method, args, ...ctx });
    return synthesizeResponse(method, args);
  }
}

function synthesizeResponse(method: string, args: ReadonlyArray<unknown>): unknown {
  switch (method) {
    case 'messages.send': {
      const [channelId] = args as [ChannelId, MessagePayload];
      const ref: MessageRef = {
        channelId: toChannelId(channelId as unknown as string),
        messageId: toMessageId(`msg_${Date.now()}`),
      };
      return ref;
    }
    case 'messages.edit': {
      const [ref] = args as [MessageRef, MessagePayload];
      return ref;
    }
    case 'messages.delete':
      return undefined;
    case 'messages.fetch': {
      const [channelId, messageId] = args as [ChannelId, MessageId];
      const m: Message = {
        id: messageId,
        channelId,
        authorId: 'unknown' as UserId,
        content: '',
        createdAt: new Date().toISOString(),
        editedAt: null,
      };
      return m;
    }
    case 'reactions.add':
    case 'reactions.remove':
      return undefined;
    case 'members.fetch': {
      const [userId] = args as [UserId];
      const m: Member = {
        userId,
        guildId: 'unknown' as never,
        username: 'fake',
        displayName: null,
        roleIds: [],
        joinedAt: null,
      };
      return m;
    }
    case 'members.kick':
    case 'members.ban':
    case 'members.addRole':
    case 'members.removeRole':
      return undefined;
    case 'channels.fetch': {
      const [channelId] = args as [ChannelId];
      const ch: Channel = {
        id: channelId,
        guildId: 'unknown' as never,
        name: 'fake',
        type: 'text',
      };
      return ch;
    }
    case 'channels.create': {
      const [opts] = args as [ChannelCreateOptions];
      const ch: Channel = {
        id: `chan_${Date.now()}` as ChannelId,
        guildId: 'unknown' as never,
        name: opts.name,
        type: opts.type,
      };
      return ch;
    }
    case 'interactions.respond':
    case 'interactions.defer':
      return undefined;
    case 'voice.join': {
      const [channelId] = args as [ChannelId];
      const session: VoiceSession = {
        channelId,
        disconnect: async () => {},
      };
      return session;
    }
    default:
      return undefined;
  }
}

// Re-export argument types so consumers can build calls without spreading
// imports across files.
export type {
  BanOptions,
  ChannelCreateOptions,
  Emoji,
  InteractionId,
  InteractionResponse,
  MessageRef,
  MessagePayload,
  RoleId,
};

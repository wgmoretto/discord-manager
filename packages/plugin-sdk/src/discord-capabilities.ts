import type {
  Channel,
  Emoji,
  Member,
  Message,
  MessageRef,
} from './events.js';
import type {
  ChannelId,
  InteractionId,
  MessageId,
  RoleId,
  UserId,
} from './ids.js';

export interface MessagePayload {
  readonly content?: string;
  readonly embeds?: ReadonlyArray<Record<string, unknown>>;
  readonly allowedMentions?: {
    readonly parse?: ReadonlyArray<'users' | 'roles' | 'everyone'>;
    readonly users?: ReadonlyArray<UserId>;
    readonly roles?: ReadonlyArray<RoleId>;
  };
}

export interface BanOptions {
  readonly reason?: string;
  readonly deleteMessageSeconds?: number;
}

export interface ChannelCreateOptions {
  readonly name: string;
  readonly type: 'text' | 'voice' | 'category' | 'announcement';
  readonly parentId?: ChannelId;
}

export interface InteractionResponse {
  readonly content?: string;
  readonly ephemeral?: boolean;
  readonly embeds?: ReadonlyArray<Record<string, unknown>>;
}

export interface VoiceSession {
  readonly channelId: ChannelId;
  disconnect(): Promise<void>;
}

export interface DiscordCapabilityClient {
  readonly messages: {
    send(channelId: ChannelId, payload: MessagePayload): Promise<MessageRef>;
    fetch(channelId: ChannelId, messageId: MessageId): Promise<Message>;
    edit(ref: MessageRef, payload: MessagePayload): Promise<MessageRef>;
    delete(ref: MessageRef): Promise<void>;
  };
  readonly reactions: {
    add(ref: MessageRef, emoji: Emoji): Promise<void>;
    remove(ref: MessageRef, emoji: Emoji, userId?: UserId): Promise<void>;
  };
  readonly members: {
    fetch(userId: UserId): Promise<Member>;
    kick(userId: UserId, reason?: string): Promise<void>;
    ban(userId: UserId, opts?: BanOptions): Promise<void>;
    addRole(userId: UserId, roleId: RoleId): Promise<void>;
    removeRole(userId: UserId, roleId: RoleId): Promise<void>;
  };
  readonly channels: {
    fetch(channelId: ChannelId): Promise<Channel>;
    create(opts: ChannelCreateOptions): Promise<Channel>;
  };
  readonly interactions: {
    respond(interactionId: InteractionId, payload: InteractionResponse): Promise<void>;
    defer(interactionId: InteractionId): Promise<void>;
  };
  readonly voice: {
    join(channelId: ChannelId): Promise<VoiceSession>;
  };
}

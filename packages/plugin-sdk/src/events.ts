import type {
  ChannelId,
  GuildId,
  InteractionId,
  MessageId,
  RoleId,
  UserId,
} from './ids.js';

export interface MessageRef {
  readonly channelId: ChannelId;
  readonly messageId: MessageId;
}

export interface Emoji {
  readonly id?: string;
  readonly name: string;
  readonly animated?: boolean;
}

export interface MessageDTO {
  readonly id: MessageId;
  readonly channelId: ChannelId;
  readonly authorId: UserId;
  readonly content: string;
  readonly createdAt: string;
  readonly editedAt: string | null;
}

export interface MemberDTO {
  readonly userId: UserId;
  readonly guildId: GuildId;
  readonly username: string;
  readonly displayName: string | null;
  readonly roleIds: ReadonlyArray<RoleId>;
  readonly joinedAt: string | null;
}

export type Member = MemberDTO;

export type Message = MessageDTO;

export interface Channel {
  readonly id: ChannelId;
  readonly guildId: GuildId;
  readonly name: string;
  readonly type: 'text' | 'voice' | 'category' | 'thread' | 'announcement';
}

export interface CommandInteraction {
  readonly id: InteractionId;
  readonly channelId: ChannelId;
  readonly userId: UserId;
  readonly commandName: string;
  readonly options: ReadonlyArray<{
    readonly name: string;
    readonly value: string | number | boolean;
  }>;
}

export interface ComponentInteraction {
  readonly id: InteractionId;
  readonly channelId: ChannelId;
  readonly userId: UserId;
  readonly customId: string;
  readonly values?: ReadonlyArray<string>;
}

export type GatewayEvent =
  | { kind: 'message.create'; message: MessageDTO }
  | { kind: 'message.update'; message: MessageDTO; previous?: MessageDTO }
  | { kind: 'message.delete'; messageId: MessageId; channelId: ChannelId }
  | { kind: 'reaction.add'; ref: MessageRef; emoji: Emoji; userId: UserId }
  | { kind: 'reaction.remove'; ref: MessageRef; emoji: Emoji; userId: UserId }
  | { kind: 'member.join'; member: MemberDTO }
  | { kind: 'member.leave'; userId: UserId }
  | { kind: 'member.update'; member: MemberDTO; previous: MemberDTO }
  | { kind: 'voice.state'; userId: UserId; channelId: ChannelId | null }
  | { kind: 'interaction.command'; interaction: CommandInteraction }
  | { kind: 'interaction.component'; interaction: ComponentInteraction };

export type GatewayEventKind = GatewayEvent['kind'];

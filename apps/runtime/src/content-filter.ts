import type { MessagePayload } from '@discord-manager/plugin-sdk';

/**
 * MVP content filter: blocks messages containing any term in the blocklist.
 * Real policy ADR lands later (content-policy ADR).
 */
export interface ContentFilter {
  inspect(payload: MessagePayload): { allowed: true } | { allowed: false; reason: string };
}

export class AllowlistContentFilter implements ContentFilter {
  constructor(private readonly blocklist: ReadonlyArray<string> = []) {}

  inspect(payload: MessagePayload): { allowed: true } | { allowed: false; reason: string } {
    const text = payload.content ?? '';
    for (const banned of this.blocklist) {
      if (text.toLowerCase().includes(banned.toLowerCase())) {
        return { allowed: false, reason: `contains blocked term "${banned}"` };
      }
    }
    return { allowed: true };
  }
}

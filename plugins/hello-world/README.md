# hello-world plugin

Reference plugin used to validate the plugin contract (`PLUGIN_CONTRACT_VERSION = 1.0.0`).
Listens for `member.join` and posts a welcome message in a channel chosen by the tenant.

## Tenant config

```json
{
  "welcomeChannelId": "123456789012345678",
  "template": "Welcome, {user}!"
}
```

`{user}` is replaced with a mention of the new member.

## Capabilities

- `messages.send` — post the welcome message.
- `members.read` — declared for symmetry with the example; the current
  implementation only uses what arrives in the `member.join` DTO.

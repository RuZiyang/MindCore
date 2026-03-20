---
summary: "CLI reference for `mindcore agents` (list/add/delete/bindings/bind/unbind/set identity)"
read_when:
  - You want multiple isolated agents (workspaces + routing + auth)
title: "agents"
---

# `mindcore agents`

Manage isolated agents (workspaces + auth + routing).

Related:

- Multi-agent routing: [Multi-Agent Routing](/concepts/multi-agent)
- Agent workspace: [Agent workspace](/concepts/agent-workspace)

## Examples

```bash
mindcore agents list
mindcore agents add work --workspace ~/.mindcore/workspace-work
mindcore agents bindings
mindcore agents bind --agent work --bind telegram:ops
mindcore agents unbind --agent work --bind telegram:ops
mindcore agents set-identity --workspace ~/.mindcore/workspace --from-identity
mindcore agents set-identity --agent main --avatar avatars/mindcore.png
mindcore agents delete work
```

## Routing bindings

Use routing bindings to pin inbound channel traffic to a specific agent.

List bindings:

```bash
mindcore agents bindings
mindcore agents bindings --agent work
mindcore agents bindings --json
```

Add bindings:

```bash
mindcore agents bind --agent work --bind telegram:ops --bind discord:guild-a
```

If you omit `accountId` (`--bind <channel>`), MindCore resolves it from channel defaults and plugin setup hooks when available.

### Binding scope behavior

- A binding without `accountId` matches the channel default account only.
- `accountId: "*"` is the channel-wide fallback (all accounts) and is less specific than an explicit account binding.
- If the same agent already has a matching channel binding without `accountId`, and you later bind with an explicit or resolved `accountId`, MindCore upgrades that existing binding in place instead of adding a duplicate.

Example:

```bash
# initial channel-only binding
mindcore agents bind --agent work --bind telegram

# later upgrade to account-scoped binding
mindcore agents bind --agent work --bind telegram:ops
```

After the upgrade, routing for that binding is scoped to `telegram:ops`. If you also want default-account routing, add it explicitly (for example `--bind telegram:default`).

Remove bindings:

```bash
mindcore agents unbind --agent work --bind telegram:ops
mindcore agents unbind --agent work --all
```

## Identity files

Each agent workspace can include an `IDENTITY.md` at the workspace root:

- Example path: `~/.mindcore/workspace/IDENTITY.md`
- `set-identity --from-identity` reads from the workspace root (or an explicit `--identity-file`)

Avatar paths resolve relative to the workspace root.

## Set identity

`set-identity` writes fields into `agents.list[].identity`:

- `name`
- `theme`
- `emoji`
- `avatar` (workspace-relative path, http(s) URL, or data URI)

Load from `IDENTITY.md`:

```bash
mindcore agents set-identity --workspace ~/.mindcore/workspace --from-identity
```

Override fields explicitly:

```bash
mindcore agents set-identity --agent main --name "MindCore" --emoji "🦞" --avatar avatars/mindcore.png
```

Config sample:

```json5
{
  agents: {
    list: [
      {
        id: "main",
        identity: {
          name: "MindCore",
          theme: "space lobster",
          emoji: "🦞",
          avatar: "avatars/mindcore.png",
        },
      },
    ],
  },
}
```

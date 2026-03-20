---
summary: "CLI reference for `mindcore logs` (tail gateway logs via RPC)"
read_when:
  - You need to tail Gateway logs remotely (without SSH)
  - You want JSON log lines for tooling
title: "logs"
---

# `mindcore logs`

Tail Gateway file logs over RPC (works in remote mode).

Related:

- Logging overview: [Logging](/logging)

## Examples

```bash
mindcore logs
mindcore logs --follow
mindcore logs --json
mindcore logs --limit 500
mindcore logs --local-time
mindcore logs --follow --local-time
```

Use `--local-time` to render timestamps in your local timezone.

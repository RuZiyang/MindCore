---
summary: "CLI reference for `mindcore uninstall` (remove gateway service + local data)"
read_when:
  - You want to remove the gateway service and/or local state
  - You want a dry-run first
title: "uninstall"
---

# `mindcore uninstall`

Uninstall the gateway service + local data (CLI remains).

```bash
mindcore backup create
mindcore uninstall
mindcore uninstall --all --yes
mindcore uninstall --dry-run
```

Run `mindcore backup create` first if you want a restorable snapshot before removing state or workspaces.

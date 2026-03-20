---
summary: "CLI reference for `mindcore reset` (reset local state/config)"
read_when:
  - You want to wipe local state while keeping the CLI installed
  - You want a dry-run of what would be removed
title: "reset"
---

# `mindcore reset`

Reset local config/state (keeps the CLI installed).

```bash
mindcore backup create
mindcore reset
mindcore reset --dry-run
mindcore reset --scope config+creds+sessions --yes --non-interactive
```

Run `mindcore backup create` first if you want a restorable snapshot before removing local state.

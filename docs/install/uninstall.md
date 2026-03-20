---
summary: "Uninstall MindCore completely (CLI, service, state, workspace)"
read_when:
  - You want to remove MindCore from a machine
  - The gateway service is still running after uninstall
title: "Uninstall"
---

# Uninstall

Two paths:

- **Easy path** if `mindcore` is still installed.
- **Manual service removal** if the CLI is gone but the service is still running.

## Easy path (CLI still installed)

Recommended: use the built-in uninstaller:

```bash
mindcore uninstall
```

Non-interactive (automation / npx):

```bash
mindcore uninstall --all --yes --non-interactive
npx -y mindcore uninstall --all --yes --non-interactive
```

Manual steps (same result):

1. Stop the gateway service:

```bash
mindcore gateway stop
```

2. Uninstall the gateway service (launchd/systemd/schtasks):

```bash
mindcore gateway uninstall
```

3. Delete state + config:

```bash
rm -rf "${MINDCORE_STATE_DIR:-$HOME/.mindcore}"
```

If you set `MINDCORE_CONFIG_PATH` to a custom location outside the state dir, delete that file too.

4. Delete your workspace (optional, removes agent files):

```bash
rm -rf ~/.mindcore/workspace
```

5. Remove the CLI install (pick the one you used):

```bash
npm rm -g mindcore
pnpm remove -g mindcore
bun remove -g mindcore
```

6. If you installed the macOS app:

```bash
rm -rf /Applications/MindCore.app
```

Notes:

- If you used profiles (`--profile` / `MINDCORE_PROFILE`), repeat step 3 for each state dir (defaults are `~/.mindcore-<profile>`).
- In remote mode, the state dir lives on the **gateway host**, so run steps 1-4 there too.

## Manual service removal (CLI not installed)

Use this if the gateway service keeps running but `mindcore` is missing.

### macOS (launchd)

Default label is `ai.mindcore.gateway` (or `ai.mindcore.<profile>`; legacy `com.mindcore.*` may still exist):

```bash
launchctl bootout gui/$UID/ai.mindcore.gateway
rm -f ~/Library/LaunchAgents/ai.mindcore.gateway.plist
```

If you used a profile, replace the label and plist name with `ai.mindcore.<profile>`. Remove any legacy `com.mindcore.*` plists if present.

### Linux (systemd user unit)

Default unit name is `mindcore-gateway.service` (or `mindcore-gateway-<profile>.service`):

```bash
systemctl --user disable --now mindcore-gateway.service
rm -f ~/.config/systemd/user/mindcore-gateway.service
systemctl --user daemon-reload
```

### Windows (Scheduled Task)

Default task name is `MindCore Gateway` (or `MindCore Gateway (<profile>)`).
The task script lives under your state dir.

```powershell
schtasks /Delete /F /TN "MindCore Gateway"
Remove-Item -Force "$env:USERPROFILE\.mindcore\gateway.cmd"
```

If you used a profile, delete the matching task name and `~\.mindcore-<profile>\gateway.cmd`.

## Normal install vs source checkout

### Normal install (install.sh / npm / pnpm / bun)

If you used `https://mindcore.ai/install.sh` or `install.ps1`, the CLI was installed with `npm install -g mindcore@latest`.
Remove it with `npm rm -g mindcore` (or `pnpm remove -g` / `bun remove -g` if you installed that way).

### Source checkout (git clone)

If you run from a repo checkout (`git clone` + `mindcore ...` / `bun run mindcore ...`):

1. Uninstall the gateway service **before** deleting the repo (use the easy path above or manual service removal).
2. Delete the repo directory.
3. Remove state + workspace as shown above.

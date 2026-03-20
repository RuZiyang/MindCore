---
summary: "Updating MindCore safely (global install or source), plus rollback strategy"
read_when:
  - Updating MindCore
  - Something breaks after an update
title: "Updating"
---

# Updating

MindCore is moving fast (pre “1.0”). Treat updates like shipping infra: update → run checks → restart (or use `mindcore update`, which restarts) → verify.

## Recommended: re-run the website installer (upgrade in place)

The **preferred** update path is to re-run the installer from the website. It
detects existing installs, upgrades in place, and runs `mindcore doctor` when
needed.

```bash
curl -fsSL https://mindcore.ai/install.sh | bash
```

Notes:

- Add `--no-onboard` if you don’t want the setup wizard to run again.
- For **source installs**, use:

  ```bash
  curl -fsSL https://mindcore.ai/install.sh | bash -s -- --install-method git --no-onboard
  ```

  The installer will `git pull --rebase` **only** if the repo is clean.

- For **global installs**, the script uses `npm install -g mindcore@latest` under the hood.
- Legacy note: `clawdbot` remains available as a compatibility shim.

## Before you update

- Know how you installed: **global** (npm/pnpm) vs **from source** (git clone).
- Know how your Gateway is running: **foreground terminal** vs **supervised service** (launchd/systemd).
- Snapshot your tailoring:
  - Config: `~/.mindcore/mindcore.json`
  - Credentials: `~/.mindcore/credentials/`
  - Workspace: `~/.mindcore/workspace`

## Update (global install)

Global install (pick one):

```bash
npm i -g mindcore@latest
```

```bash
pnpm add -g mindcore@latest
```

We do **not** recommend Bun for the Gateway runtime (WhatsApp/Telegram bugs).

To switch update channels (git + npm installs):

```bash
mindcore update --channel beta
mindcore update --channel dev
mindcore update --channel stable
```

Use `--tag <dist-tag|version|spec>` for a one-off package target override.

For the current GitHub `main` head via a package-manager install:

```bash
mindcore update --tag main
```

Manual equivalents:

```bash
npm i -g github:mindcore/mindcore#main
```

```bash
pnpm add -g github:mindcore/mindcore#main
```

You can also pass an explicit package spec to `--tag` for one-off updates (for example a GitHub ref or tarball URL).

See [Development channels](/install/development-channels) for channel semantics and release notes.

Note: on npm installs, the gateway logs an update hint on startup (checks the current channel tag). Disable via `update.checkOnStart: false`.

### Core auto-updater (optional)

Auto-updater is **off by default** and is a core Gateway feature (not a plugin).

```json
{
  "update": {
    "channel": "stable",
    "auto": {
      "enabled": true,
      "stableDelayHours": 6,
      "stableJitterHours": 12,
      "betaCheckIntervalHours": 1
    }
  }
}
```

Behavior:

- `stable`: when a new version is seen, MindCore waits `stableDelayHours` and then applies a deterministic per-install jitter in `stableJitterHours` (spread rollout).
- `beta`: checks on `betaCheckIntervalHours` cadence (default: hourly) and applies when an update is available.
- `dev`: no automatic apply; use manual `mindcore update`.

Use `mindcore update --dry-run` to preview update actions before enabling automation.

Then:

```bash
mindcore doctor
mindcore gateway restart
mindcore health
```

Notes:

- If your Gateway runs as a service, `mindcore gateway restart` is preferred over killing PIDs.
- If you’re pinned to a specific version, see “Rollback / pinning” below.

## Update (`mindcore update`)

For **source installs** (git checkout), prefer:

```bash
mindcore update
```

It runs a safe-ish update flow:

- Requires a clean worktree.
- Switches to the selected channel (tag or branch).
- Fetches + rebases against the configured upstream (dev channel).
- Installs deps, builds, builds the Control UI, and runs `mindcore doctor`.
- Restarts the gateway by default (use `--no-restart` to skip).

If you installed via **npm/pnpm** (no git metadata), `mindcore update` will try to update via your package manager. If it can’t detect the install, use “Update (global install)” instead.

## Update (Control UI / RPC)

The Control UI has **Update & Restart** (RPC: `update.run`). It:

1. Runs the same source-update flow as `mindcore update` (git checkout only).
2. Writes a restart sentinel with a structured report (stdout/stderr tail).
3. Restarts the gateway and pings the last active session with the report.

If the rebase fails, the gateway aborts and restarts without applying the update.

## Update (from source)

From the repo checkout:

Preferred:

```bash
mindcore update
```

Manual (equivalent-ish):

```bash
git pull
pnpm install
pnpm build
pnpm ui:build # auto-installs UI deps on first run
mindcore doctor
mindcore health
```

Notes:

- `pnpm build` matters when you run the packaged `mindcore` binary ([`mindcore.mjs`](https://github.com/mindcore/mindcore/blob/main/mindcore.mjs)) or use Node to run `dist/`.
- If you run from a repo checkout without a global install, use `pnpm mindcore ...` for CLI commands.
- If you run directly from TypeScript (`pnpm mindcore ...`), a rebuild is usually unnecessary, but **config migrations still apply** → run doctor.
- Switching between global and git installs is easy: install the other flavor, then run `mindcore doctor` so the gateway service entrypoint is rewritten to the current install.

## Always Run: `mindcore doctor`

Doctor is the “safe update” command. It’s intentionally boring: repair + migrate + warn.

Note: if you’re on a **source install** (git checkout), `mindcore doctor` will offer to run `mindcore update` first.

Typical things it does:

- Migrate deprecated config keys / legacy config file locations.
- Audit DM policies and warn on risky “open” settings.
- Check Gateway health and can offer to restart.
- Detect and migrate older gateway services (launchd/systemd; legacy schtasks) to current MindCore services.
- On Linux, ensure systemd user lingering (so the Gateway survives logout).

Details: [Doctor](/gateway/doctor)

## Start / stop / restart the Gateway

CLI (works regardless of OS):

```bash
mindcore gateway status
mindcore gateway stop
mindcore gateway restart
mindcore gateway --port 18789
mindcore logs --follow
```

If you’re supervised:

- macOS launchd (app-bundled LaunchAgent): `launchctl kickstart -k gui/$UID/ai.mindcore.gateway` (use `ai.mindcore.<profile>`; legacy `com.mindcore.*` still works)
- Linux systemd user service: `systemctl --user restart mindcore-gateway[-<profile>].service`
- Windows (WSL2): `systemctl --user restart mindcore-gateway[-<profile>].service`
  - `launchctl`/`systemctl` only work if the service is installed; otherwise run `mindcore gateway install`.

Runbook + exact service labels: [Gateway runbook](/gateway)

## Rollback / pinning (when something breaks)

### Pin (global install)

Install a known-good version (replace `<version>` with the last working one):

```bash
npm i -g mindcore@<version>
```

```bash
pnpm add -g mindcore@<version>
```

Tip: to see the current published version, run `npm view mindcore version`.

Then restart + re-run doctor:

```bash
mindcore doctor
mindcore gateway restart
```

### Pin (source) by date

Pick a commit from a date (example: “state of main as of 2026-01-01”):

```bash
git fetch origin
git checkout "$(git rev-list -n 1 --before=\"2026-01-01\" origin/main)"
```

Then reinstall deps + restart:

```bash
pnpm install
pnpm build
mindcore gateway restart
```

If you want to go back to latest later:

```bash
git checkout main
git pull
```

## If you’re stuck

- Run `mindcore doctor` again and read the output carefully (it often tells you the fix).
- Check: [Troubleshooting](/gateway/troubleshooting)
- Ask in Discord: [https://discord.gg/clawd](https://discord.gg/clawd)

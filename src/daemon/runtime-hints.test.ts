import { describe, expect, it } from "vitest";
import { buildPlatformRuntimeLogHints, buildPlatformServiceStartHints } from "./runtime-hints.js";

describe("buildPlatformRuntimeLogHints", () => {
  it("renders launchd log hints on darwin", () => {
    expect(
      buildPlatformRuntimeLogHints({
        platform: "darwin",
        env: {
          MINDCORE_STATE_DIR: "/tmp/mindcore-state",
          MINDCORE_LOG_PREFIX: "gateway",
        },
        systemdServiceName: "mindcore-gateway",
        windowsTaskName: "MindCore Gateway",
      }),
    ).toEqual([
      "Launchd stdout (if installed): /tmp/mindcore-state/logs/gateway.log",
      "Launchd stderr (if installed): /tmp/mindcore-state/logs/gateway.err.log",
    ]);
  });

  it("renders systemd and windows hints by platform", () => {
    expect(
      buildPlatformRuntimeLogHints({
        platform: "linux",
        systemdServiceName: "mindcore-gateway",
        windowsTaskName: "MindCore Gateway",
      }),
    ).toEqual(["Logs: journalctl --user -u mindcore-gateway.service -n 200 --no-pager"]);
    expect(
      buildPlatformRuntimeLogHints({
        platform: "win32",
        systemdServiceName: "mindcore-gateway",
        windowsTaskName: "MindCore Gateway",
      }),
    ).toEqual(['Logs: schtasks /Query /TN "MindCore Gateway" /V /FO LIST']);
  });
});

describe("buildPlatformServiceStartHints", () => {
  it("builds platform-specific service start hints", () => {
    expect(
      buildPlatformServiceStartHints({
        platform: "darwin",
        installCommand: "mindcore gateway install",
        startCommand: "mindcore gateway",
        launchAgentPlistPath: "~/Library/LaunchAgents/com.mindcore.gateway.plist",
        systemdServiceName: "mindcore-gateway",
        windowsTaskName: "MindCore Gateway",
      }),
    ).toEqual([
      "mindcore gateway install",
      "mindcore gateway",
      "launchctl bootstrap gui/$UID ~/Library/LaunchAgents/com.mindcore.gateway.plist",
    ]);
    expect(
      buildPlatformServiceStartHints({
        platform: "linux",
        installCommand: "mindcore gateway install",
        startCommand: "mindcore gateway",
        launchAgentPlistPath: "~/Library/LaunchAgents/com.mindcore.gateway.plist",
        systemdServiceName: "mindcore-gateway",
        windowsTaskName: "MindCore Gateway",
      }),
    ).toEqual([
      "mindcore gateway install",
      "mindcore gateway",
      "systemctl --user start mindcore-gateway.service",
    ]);
  });
});

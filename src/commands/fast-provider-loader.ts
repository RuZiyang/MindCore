/**
 * Fast provider loader for QuickStart mode
 * 
 * This module provides a lightweight way to load provider information
 * directly from manifest files without loading the entire plugin system.
 * This is much faster than loadMindCorePlugins() for UI display purposes.
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { AuthChoiceOption } from "./auth-choice-options.static.js";
import type { AuthChoice, AuthChoiceGroupId } from "./onboard-types.js";

// Cache for loaded provider options
let cachedProviderOptions: AuthChoiceOption[] | null = null;
let cacheTimestamp = 0;
const CACHE_TTL_MS = 5000; // 5 seconds

interface ProviderManifest {
  id: string;
  providers?: string[];
  providerAuthChoices?: Array<{
    provider: string;
    method: string;
    choiceId: string;
    choiceLabel: string;
    choiceHint?: string;
    groupId: string;
    groupLabel: string;
    groupHint?: string;
    optionKey?: string;
    cliFlag?: string;
    cliOption?: string;
    cliDescription?: string;
  }>;
}

function getExtensionsDir(): string {
  const currentFile = fileURLToPath(import.meta.url);
  const srcDir = dirname(currentFile);
  const projectRoot = dirname(dirname(srcDir));
  return join(projectRoot, "extensions");
}

function loadManifestSync(manifestPath: string): ProviderManifest | null {
  try {
    const content = readFileSync(manifestPath, "utf-8");
    return JSON.parse(content) as ProviderManifest;
  } catch {
    return null;
  }
}

function manifestToAuthChoiceOptions(manifest: ProviderManifest): AuthChoiceOption[] {
  const options: AuthChoiceOption[] = [];
  
  if (manifest.providerAuthChoices) {
    for (const choice of manifest.providerAuthChoices) {
      options.push({
        value: `${manifest.id}-${choice.method}` as AuthChoice,
        label: choice.choiceLabel,
        ...(choice.choiceHint ? { hint: choice.choiceHint } : {}),
        groupId: choice.groupId as AuthChoiceGroupId,
        groupLabel: choice.groupLabel,
        ...(choice.groupHint ? { groupHint: choice.groupHint } : {}),
      });
    }
  }
  
  return options;
}

/**
 * Fast loading of provider options directly from manifest files
 * This is ~100x faster than loadMindCorePlugins()
 */
export function loadProviderOptionsFast(): AuthChoiceOption[] {
  // Check cache
  const now = Date.now();
  if (cachedProviderOptions && (now - cacheTimestamp) < CACHE_TTL_MS) {
    return cachedProviderOptions;
  }
  
  const extensionsDir = getExtensionsDir();
  const options: AuthChoiceOption[] = [];
  
  try {
    const entries = readdirSync(extensionsDir, { withFileTypes: true });
    
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      
      const manifestPath = join(extensionsDir, entry.name, "mindcore.plugin.json");
      if (!existsSync(manifestPath)) continue;
      
      const manifest = loadManifestSync(manifestPath);
      if (!manifest) continue;
      
      const manifestOptions = manifestToAuthChoiceOptions(manifest);
      options.push(...manifestOptions);
    }
  } catch {
    // Ignore errors, return empty list
  }
  
  // Update cache
  cachedProviderOptions = options;
  cacheTimestamp = now;
  
  return options;
}

/**
 * Clear the provider options cache
 */
export function clearProviderOptionsCache(): void {
  cachedProviderOptions = null;
  cacheTimestamp = 0;
}

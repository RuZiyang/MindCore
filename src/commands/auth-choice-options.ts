import type { AuthProfileStore } from "../agents/auth-profiles.js";
import type { MindCoreConfig } from "../config/config.js";
import { resolveManifestProviderAuthChoices } from "../plugins/provider-auth-choices.js";
import { resolveProviderWizardOptions } from "../plugins/provider-wizard.js";
import {
  CORE_AUTH_CHOICE_OPTIONS,
  type AuthChoiceGroup,
  type AuthChoiceOption,
  formatStaticAuthChoiceChoicesForCli,
} from "./auth-choice-options.static.js";
import { loadProviderOptionsFast } from "./fast-provider-loader.js";
import type { AuthChoice, AuthChoiceGroupId } from "./onboard-types.js";

// Provider display order (lower index = higher priority)
const PROVIDER_ORDER_PRIORITY: Record<string, number> = {
  openai: 1,
  anthropic: 2,
  google: 3,
  mistral: 4,
  xai: 5,
  together: 6,
  ollama: 7,
  litellm: 8,
  huggingface: 9,
  moonshot: 10,
  qwen: 11,
  minimax: 12,
  byteplus: 13,
  modelstudio: 14,
  volcengine: 15,
  "cloudflare-ai-gateway": 16,
  "ai-gateway": 17, // vercel
  vllm: 18,
  sglang: 19,
  copilot: 20,
  venice: 21,
  openrouter: 22,
  zai: 23,
  xiaomi: 24,
  qianfan: 25,
  opencode: 26,
  kilocode: 27,
  chutes: 28,
  synthetic: 29,
  custom: 30,
};

function getProviderPriority(groupId: string | undefined): number {
  if (!groupId) {
    return 999;
  }
  return PROVIDER_ORDER_PRIORITY[groupId] ?? 999;
}

function compareOptionLabels(a: AuthChoiceOption, b: AuthChoiceOption): number {
  return a.label.localeCompare(b.label);
}

function compareGroupLabels(a: AuthChoiceGroup, b: AuthChoiceGroup): number {
  const priorityA = getProviderPriority(a.value);
  const priorityB = getProviderPriority(b.value);
  if (priorityA !== priorityB) {
    return priorityA - priorityB;
  }
  return a.label.localeCompare(b.label);
}

function resolveManifestProviderChoiceOptions(params?: {
  config?: MindCoreConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): AuthChoiceOption[] {
  return resolveManifestProviderAuthChoices(params ?? {}).map((choice) => ({
    value: choice.choiceId as AuthChoice,
    label: choice.choiceLabel,
    ...(choice.choiceHint ? { hint: choice.choiceHint } : {}),
    ...(choice.groupId ? { groupId: choice.groupId as AuthChoiceGroupId } : {}),
    ...(choice.groupLabel ? { groupLabel: choice.groupLabel } : {}),
    ...(choice.groupHint ? { groupHint: choice.groupHint } : {}),
  }));
}

function resolveRuntimeFallbackProviderChoiceOptions(params?: {
  config?: MindCoreConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): AuthChoiceOption[] {
  return resolveProviderWizardOptions(params ?? {}).map((option) => ({
    value: option.value as AuthChoice,
    label: option.label,
    ...(option.hint ? { hint: option.hint } : {}),
    groupId: option.groupId as AuthChoiceGroupId,
    groupLabel: option.groupLabel,
    ...(option.groupHint ? { groupHint: option.groupHint } : {}),
  }));
}

export function formatAuthChoiceChoicesForCli(params?: {
  includeSkip?: boolean;
  includeLegacyAliases?: boolean;
  config?: MindCoreConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
}): string {
  const values = [
    ...formatStaticAuthChoiceChoicesForCli(params).split("|"),
    ...resolveManifestProviderChoiceOptions(params).map((option) => option.value),
  ];

  return [...new Set(values)].join("|");
}

export function buildAuthChoiceOptions(params: {
  store: AuthProfileStore;
  includeSkip: boolean;
  config?: MindCoreConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
  skipPlugins?: boolean;
}): AuthChoiceOption[] {
  void params.store;
  const optionByValue = new Map<AuthChoice, AuthChoiceOption>();
  for (const option of CORE_AUTH_CHOICE_OPTIONS) {
    optionByValue.set(option.value, option);
  }

  // Use fast provider loading for QuickStart mode (direct manifest reading)
  if (params.skipPlugins) {
    const fastOptions = loadProviderOptionsFast();
    for (const option of fastOptions) {
      optionByValue.set(option.value, option);
    }
    const options: AuthChoiceOption[] = Array.from(optionByValue.values()).toSorted(
      compareOptionLabels,
    );
    if (params.includeSkip) {
      options.push({ value: "skip", label: "Skip for now" });
    }
    return options;
  }

  // Load both manifest and runtime provider options concurrently
  // This reduces total load time when cache is cold
  const [manifestOptions, runtimeOptions] = [
    resolveManifestProviderChoiceOptions({
      config: params.config,
      workspaceDir: params.workspaceDir,
      env: params.env,
    }),
    resolveRuntimeFallbackProviderChoiceOptions({
      config: params.config,
      workspaceDir: params.workspaceDir,
      env: params.env,
    }),
  ];

  for (const option of manifestOptions) {
    optionByValue.set(option.value, option);
  }
  for (const option of runtimeOptions) {
    if (!optionByValue.has(option.value)) {
      optionByValue.set(option.value, option);
    }
  }

  const options: AuthChoiceOption[] = Array.from(optionByValue.values()).toSorted(
    compareOptionLabels,
  );

  if (params.includeSkip) {
    options.push({ value: "skip", label: "Skip for now" });
  }

  return options;
}

export function buildAuthChoiceGroups(params: {
  store: AuthProfileStore;
  includeSkip: boolean;
  config?: MindCoreConfig;
  workspaceDir?: string;
  env?: NodeJS.ProcessEnv;
  skipPlugins?: boolean;
}): {
  groups: AuthChoiceGroup[];
  skipOption?: AuthChoiceOption;
} {
  const options = buildAuthChoiceOptions({
    ...params,
    includeSkip: false,
  });
  const groupsById = new Map<AuthChoiceGroupId, AuthChoiceGroup>();

  for (const option of options) {
    if (!option.groupId || !option.groupLabel) {
      continue;
    }
    const existing = groupsById.get(option.groupId);
    if (existing) {
      existing.options.push(option);
      continue;
    }
    groupsById.set(option.groupId, {
      value: option.groupId,
      label: option.groupLabel,
      ...(option.groupHint ? { hint: option.groupHint } : {}),
      options: [option],
    });
  }
  const groups = Array.from(groupsById.values())
    .map((group) => ({
      ...group,
      options: [...group.options].toSorted(compareOptionLabels),
    }))
    .toSorted(compareGroupLabels);

  const skipOption = params.includeSkip
    ? ({ value: "skip", label: "Skip for now" } satisfies AuthChoiceOption)
    : undefined;

  return { groups, skipOption };
}

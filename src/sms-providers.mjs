import { createCustomSmsClient } from "./custom-sms.mjs";

export const SMS_PROVIDER_DEFINITIONS = [
  {
    id: "custom",
    name: "自定义接码",
    description: "批量粘贴手机号和对应的接码 API",
    fields: [
      {
        key: "entries",
        label: "手机号与接码 API",
        type: "textarea",
        placeholder: "+861871291167----https://example.com/messages/1871291167",
      },
    ],
  },
];

export function publicSmsProviderDefinitions() {
  return SMS_PROVIDER_DEFINITIONS.map((provider) => ({
    ...provider,
    fields: provider.fields.map((field) => ({ ...field })),
  }));
}

export function createSmsProvider(providerIdValue, configValue = {}, options = {}) {
  const providerId = String(providerIdValue || "").trim().toLowerCase();
  const config = configValue && typeof configValue === "object" ? configValue : {};

  if (providerId === "custom") {
    const client = createCustomSmsClient({
      entries: config.entries,
      fetchImpl: options.fetchImpl,
      acquireEntry: options.acquireCustomSmsEntry,
    });
    return {
      id: "custom",
      name: "自定义接码",
      apiKey: "",
      serviceLabel: `${client.entryCount} 个号码`,
      getNumber: () => client.getNumber(),
      getSms: (requestId) => client.getSms(requestId),
      release: (requestId) => client.release(requestId),
    };
  }

  throw new Error("请选择受支持的接码平台");
}

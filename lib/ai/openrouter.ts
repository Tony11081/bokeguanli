export type OpenRouterContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type OpenRouterMessage = {
  role: "system" | "user" | "assistant";
  content: string | OpenRouterContentPart[];
};

type OpenRouterChatOptions = {
  messages: OpenRouterMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
};

type OpenRouterConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
  appName?: string;
  siteUrl?: string;
  timeoutMs: number;
};

const DEFAULT_MODEL = "anthropic/claude-sonnet-4.5";

function getConfig(): OpenRouterConfig {
  const apiKey = process.env.OPENROUTER_API_KEY ?? "";
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is required");
  }
  return {
    apiKey,
    baseUrl: process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1",
    model: process.env.OPENROUTER_MODEL ?? DEFAULT_MODEL,
    appName: process.env.OPENROUTER_APP_NAME,
    siteUrl: process.env.OPENROUTER_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL,
    timeoutMs: Number(process.env.OPENROUTER_TIMEOUT_MS ?? 45000),
  };
}

function buildHeaders(config: OpenRouterConfig) {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
    "Content-Type": "application/json",
  };
  if (config.siteUrl) {
    headers["HTTP-Referer"] = config.siteUrl;
  }
  if (config.appName) {
    headers["X-Title"] = config.appName;
  }
  return headers;
}

export async function openRouterChat(options: OpenRouterChatOptions): Promise<string> {
  const config = getConfig();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: buildHeaders(config),
      body: JSON.stringify({
        model: options.model ?? config.model,
        messages: options.messages,
        temperature: options.temperature ?? 0.2,
        max_tokens: options.maxTokens ?? 600,
      }),
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => null)) as
      | { choices?: Array<{ message?: { content?: string } }>; error?: { message?: string } }
      | null;

    if (!response.ok) {
      const message = payload?.error?.message ?? "OpenRouter request failed";
      throw new Error(message);
    }

    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("OpenRouter response missing content");
    }
    return content;
  } finally {
    clearTimeout(timeout);
  }
}

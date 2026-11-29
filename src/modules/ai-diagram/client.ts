import { buildDiagramSystemPrompt, parseAiCompletionResponse } from './prompt';
import type { AiApiConfig, AiProviderPreset, DiagramGenerationResult } from './types';

export const AI_CONFIG_STORAGE_KEY = 'archcanvas:ai-config:v1';

export const DEFAULT_AI_CONFIG: AiApiConfig = {
  baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: '', temperature: 0.2,
};

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  { id: 'openai', label: 'OpenAI', baseUrl: DEFAULT_AI_CONFIG.baseUrl,
    defaultModel: DEFAULT_AI_CONFIG.model, requiresApiKey: true },
  { id: 'ollama', label: 'Ollama Local', baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2', requiresApiKey: false },
  { id: 'lm-studio', label: 'LM Studio', baseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model', requiresApiKey: false },
  { id: 'deepseek', label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat', requiresApiKey: true },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'openai/gpt-4o-mini', requiresApiKey: true },
];

function parseEndpoint(baseUrl: string): URL {
  let url: URL;
  try { url = new URL(baseUrl.trim()); } catch { throw new Error('Enter a valid HTTP or HTTPS base URL.'); }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('The base URL must use HTTP or HTTPS.');
  if (url.username || url.password) throw new Error('Enter credentials in the API key field instead of the base URL.');
  return url;
}

export function isLocalEndpoint(baseUrl: string): boolean {
  try {
    return ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'].includes(parseEndpoint(baseUrl).hostname);
  } catch { return false; }
}

export function normalizeChatCompletionsUrl(baseUrl: string): string {
  const url = parseEndpoint(baseUrl);
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path.endsWith('/chat/completions') ? path : path + '/chat/completions';
  url.hash = '';
  return url.href;
}

export function validateAiConfig(config: AiApiConfig): {
  valid: boolean;
  errors: Partial<Record<'baseUrl' | 'model' | 'apiKey', string>>;
} {
  const errors: ReturnType<typeof validateAiConfig>['errors'] = {};
  try { normalizeChatCompletionsUrl(config.baseUrl); }
  catch (error) { errors.baseUrl = error instanceof Error ? error.message : 'Enter a valid base URL.'; }
  if (!config.model.trim()) errors.model = 'Enter a model name.';
  if (!isLocalEndpoint(config.baseUrl) && !config.apiKey.trim()) errors.apiKey = 'Enter an API key for this endpoint.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function loadAiConfig(): AiApiConfig {
  try {
    const parsed: Partial<AiApiConfig> | null = JSON.parse(localStorage.getItem(AI_CONFIG_STORAGE_KEY) ?? 'null');
    return {
      baseUrl: typeof parsed?.baseUrl === 'string' ? parsed.baseUrl : DEFAULT_AI_CONFIG.baseUrl,
      model: typeof parsed?.model === 'string' ? parsed.model : DEFAULT_AI_CONFIG.model,
      apiKey: typeof parsed?.apiKey === 'string' ? parsed.apiKey : '',
      temperature: typeof parsed?.temperature === 'number' && Number.isFinite(parsed.temperature)
        ? parsed.temperature : DEFAULT_AI_CONFIG.temperature,
    };
  } catch { return { ...DEFAULT_AI_CONFIG }; }
}

export function saveAiConfig(config: AiApiConfig): boolean {
  try {
    localStorage.setItem(AI_CONFIG_STORAGE_KEY, JSON.stringify(config));
    return true;
  } catch { return false; }
}

export function clearAiApiKey(): AiApiConfig {
  const config = { ...loadAiConfig(), apiKey: '' };
  saveAiConfig(config);
  return config;
}

function isAbort(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}

export async function generateDiagramWithOpenAi(
  prompt: string, config: AiApiConfig, options: { signal?: AbortSignal; fetchImpl?: typeof fetch } = {},
): Promise<DiagramGenerationResult> {
  const input = prompt.trim();
  if (!input) throw new Error('Please enter architecture notes, TypeScript types, or a directory tree.');
  const { valid, errors } = validateAiConfig(config);
  if (!valid) throw new Error(Object.values(errors).join(' '));

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey.trim()) headers.Authorization = 'Bearer ' + config.apiKey.trim();
  let response: Response;
  try {
    response = await (options.fetchImpl ?? fetch)(normalizeChatCompletionsUrl(config.baseUrl), {
      method: 'POST', headers, signal: options.signal,
      body: JSON.stringify({
        model: config.model.trim(), temperature: config.temperature,
        messages: [{ role: 'system', content: buildDiagramSystemPrompt() }, { role: 'user', content: input }],
      }),
    });
  } catch (error) {
    if (isAbort(error) || options.signal?.aborted) throw error;
    throw new Error('Could not reach the AI endpoint' + (error instanceof Error ? ': ' + error.message : '.'), { cause: error });
  }

  let payload: { error?: { message?: unknown }; choices?: { message?: { content?: unknown } }[] } | null;
  try { payload = await response.json(); }
  catch (error) {
    if (isAbort(error) || options.signal?.aborted) throw error;
    if (response.ok) throw new Error('The AI endpoint returned invalid JSON.', { cause: error });
    payload = null;
  }
  if (!response.ok) {
    const detail = typeof payload?.error?.message === 'string' ? payload.error.message : response.statusText;
    throw new Error('AI endpoint returned HTTP ' + response.status + (detail ? ': ' + detail : '.'));
  }
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) throw new Error('The AI response was empty and contained no diagram.');
  const result = parseAiCompletionResponse(content, input);
  const { default: mermaid } = await import('mermaid');
  if (await mermaid.parse(result.mermaidCode, { suppressErrors: true })) return result;
  // If the model supplied both formats, its valid JSON can still produce a working diagram.
  const jsonBlocks = [...content.matchAll(/\x60{3}[ \t]*json[ \t]*\r?\n[\s\S]*?\x60{3}/gi)]
    .map(match => match[0]).join('\n');
  if (jsonBlocks) {
    try {
      const fallback = parseAiCompletionResponse(jsonBlocks);
      if (await mermaid.parse(fallback.mermaidCode, { suppressErrors: true })) {
        fallback.warnings.push('The AI Mermaid syntax was invalid; the diagram was rebuilt from its flow graph.');
        return fallback;
      }
    } catch { /* No usable JSON fallback. */ }
  }
  throw new Error('The AI response contained invalid Mermaid syntax and no usable flow graph.');
}

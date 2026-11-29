import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import {
  AI_PROVIDER_PRESETS,
  isLocalEndpoint,
  validateAiConfig,
} from './client';
import type { AiApiConfig, AiProviderPreset } from './types';

interface AiApiConfigPanelProps {
  config: AiApiConfig;
  open: boolean;
  showValidation: boolean;
  onToggleOpen: (open: boolean) => void;
  onChangeConfig: (next: AiApiConfig) => void;
  onClearApiKey: () => void;
}

export function AiApiConfigPanel({
  config,
  open,
  showValidation,
  onToggleOpen,
  onChangeConfig,
  onClearApiKey,
}: AiApiConfigPanelProps) {
  const baseUrlId = useId();
  const modelId = useId();
  const apiKeyId = useId();
  const baseUrlErrorId = useId();
  const modelErrorId = useId();
  const apiKeyErrorId = useId();
  const apiKeyHintId = useId();

  const [showKey, setShowKey] = useState(false);
  const [touched, setTouched] = useState<Record<'baseUrl' | 'model' | 'apiKey', boolean>>({
    baseUrl: false,
    model: false,
    apiKey: false,
  });

  const validation = validateAiConfig(config);
  const localEndpoint = isLocalEndpoint(config.baseUrl);
  const hasKey = config.apiKey.trim().length > 0;

  const baseUrlError = (touched.baseUrl || showValidation) ? validation.errors.baseUrl : undefined;
  const modelError = (touched.model || showValidation) ? validation.errors.model : undefined;
  const apiKeyError = (touched.apiKey || showValidation) ? validation.errors.apiKey : undefined;

  const applyPreset = (preset: AiProviderPreset) => {
    onChangeConfig({
      ...config,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel,
    });
  };

  return (
    <details
      className="ac-disclosure"
      open={open}
      onToggle={(event) => onToggleOpen(event.currentTarget.open)}
    >
      <summary>
        <span>Local OpenAI-Compatible API Config</span>
        <span
          className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-medium"
          style={{
            background: validation.valid ? 'var(--accent-soft)' : 'var(--bg-surface)',
            color: validation.valid ? 'var(--accent-primary)' : 'var(--text-secondary)',
          }}
        >
          {localEndpoint ? 'Localhost' : hasKey ? 'Key Saved' : 'Optional'}
        </span>
      </summary>

      <div
        className="flex flex-col gap-3 border-t px-3 py-3"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {/* Provider Presets */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            Quick Endpoint Presets
          </span>
          <div className="flex flex-wrap gap-1.5">
            {AI_PROVIDER_PRESETS.map((preset) => {
              const active = config.baseUrl.trim().replace(/\/+$/, '') === preset.baseUrl;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  aria-pressed={active}
                  className="ac-toolbar-btn rounded-lg border px-2 py-1 text-[11px] font-medium"
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Base URL */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor={baseUrlId}
            className="text-[11px] font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            API Base URL
          </label>
          <input
            id={baseUrlId}
            name="baseUrl"
            type="url"
            required
            value={config.baseUrl}
            onChange={(e) => onChangeConfig({ ...config, baseUrl: e.target.value })}
            onBlur={() => setTouched((prev) => ({ ...prev, baseUrl: true }))}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="https://api.openai.com/v1"
            aria-invalid={baseUrlError ? 'true' : 'false'}
            aria-describedby={baseUrlError ? baseUrlErrorId : undefined}
            className="ac-field-input rounded-lg px-2.5 py-1.5 font-mono text-xs"
          />
          {baseUrlError && (
            <p id={baseUrlErrorId} className="text-[11px]" style={{ color: 'var(--accent-rose)' }}>
              {baseUrlError}
            </p>
          )}
        </div>

        {/* Model */}
        <div className="flex flex-col gap-1">
          <label
            htmlFor={modelId}
            className="text-[11px] font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Model Name
          </label>
          <input
            id={modelId}
            name="model"
            type="text"
            required
            value={config.model}
            onChange={(e) => onChangeConfig({ ...config, model: e.target.value })}
            onBlur={() => setTouched((prev) => ({ ...prev, model: true }))}
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="gpt-4o-mini"
            aria-invalid={modelError ? 'true' : 'false'}
            aria-describedby={modelError ? modelErrorId : undefined}
            className="ac-field-input rounded-lg px-2.5 py-1.5 font-mono text-xs"
          />
          {modelError && (
            <p id={modelErrorId} className="text-[11px]" style={{ color: 'var(--accent-rose)' }}>
              {modelError}
            </p>
          )}
        </div>

        {/* API Key */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={apiKeyId}
              className="flex items-center gap-1 text-[11px] font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              <KeyRound className="h-3 w-3" aria-hidden="true" />
              <span>API Key {localEndpoint ? '(optional for localhost)' : ''}</span>
            </label>
            {hasKey && (
              <button
                type="button"
                onClick={onClearApiKey}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium hover:opacity-85"
                style={{ color: 'var(--accent-rose)' }}
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                Clear key
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              id={apiKeyId}
              name="apiKey"
              type={showKey ? 'text' : 'password'}
              value={config.apiKey}
              onChange={(e) => onChangeConfig({ ...config, apiKey: e.target.value })}
              onBlur={() => setTouched((prev) => ({ ...prev, apiKey: true }))}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={localEndpoint ? 'Optional for Ollama / LM Studio' : 'sk-...'}
              aria-invalid={apiKeyError ? 'true' : 'false'}
              aria-describedby={
                apiKeyError ? `${apiKeyHintId} ${apiKeyErrorId}` : apiKeyHintId
              }
              className="ac-field-input min-w-0 flex-1 rounded-lg px-2.5 py-1.5 font-mono text-xs"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-pressed={showKey}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              title={showKey ? 'Hide API key' : 'Show API key'}
              className="ac-toolbar-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
            >
              {showKey ? (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          </div>
          {apiKeyError && (
            <p id={apiKeyErrorId} className="text-[11px]" style={{ color: 'var(--accent-rose)' }}>
              {apiKeyError}
            </p>
          )}
          <p
            id={apiKeyHintId}
            className="flex items-start gap-1.5 text-[11px] leading-snug"
            style={{ color: 'var(--text-muted)' }}
          >
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--accent-emerald)' }} aria-hidden="true" />
            <span>
              Stored solely in this browser&apos;s <code className="font-mono">localStorage</code> and sent only to your configured endpoint.
            </span>
          </p>
        </div>
      </div>
    </details>
  );
}

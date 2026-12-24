type TranslationConfig = {
  country: string;
  provider: 'auto' | 'google' | 'mymemory' | 'libre';
  endpoint: string;
  apiKey: string;
};

function valid(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Empty translation');
  return value;
}

async function google(text: string, target: string) {
  const url = 'https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl='
    + encodeURIComponent(target) + '&q=' + encodeURIComponent(text);
  const response = await fetch(url);
  if (!response.ok) throw new Error('Google HTTP ' + response.status);
  const payload = await response.json();
  const first = payload?.[0];
  if (typeof first === 'string') return valid(first);
  if (typeof first?.[0] === 'string') return valid(first[0]);
  if (Array.isArray(first)) return valid(first.map(part => part?.[0] ?? '').join(''));
  throw new Error('Google returned no translation');
}

async function memory(text: string, target: string) {
  const url = 'https://api.mymemory.translated.net/get?langpair='
    + encodeURIComponent('autodetect|' + target) + '&q=' + encodeURIComponent(text);
  const response = await fetch(url);
  if (!response.ok) throw new Error('MyMemory HTTP ' + response.status);
  const payload = await response.json();
  if (Number(payload?.responseStatus) !== 200) throw new Error('MyMemory rejected translation');
  return valid(payload?.responseData?.translatedText);
}

export async function translate(text: string, config: TranslationConfig): Promise<string> {
  if (config.provider === 'libre') {
    if (!config.endpoint) throw new Error('Set your LibreTranslate server URL');
    const response = await fetch(config.endpoint.replace(/\/$/, '') + '/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: text, source: 'auto', target: config.country, format: 'text',
        ...(config.apiKey ? { api_key: config.apiKey } : {}),
      }),
    });
    if (!response.ok) throw new Error('LibreTranslate HTTP ' + response.status);
    return valid((await response.json()).translatedText);
  }
  if (config.provider === 'mymemory') return memory(text, config.country);
  if (config.provider === 'google') return google(text, config.country);
  try { return await google(text, config.country); }
  catch { return memory(text, config.country); }
}

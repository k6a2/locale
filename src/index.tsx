import { metro, patcher } from '@unbound-app/api';
import { settings } from '@unbound-app/settings';
import { transform } from './lib/text';

export function start() {
  const messages = metro.findByProps('sendMessage', 'receiveMessage');
  if (!messages) { logger.warn('Locale: sendMessage unavailable'); return; }
  patcher.instead(messages, 'sendMessage', ({args, original}) => {
    const message = args[1];
    if (!settings.enabled || typeof message?.content !== 'string' || !message.content.trim()) return original(...args);
    const config = { ...settings };
    const send = (content: string) => original(...[args[0], {...message, content}, ...args.slice(2)]);
    if (config.mode === 'format') return send(transform(message.content, config));
    return translate(message.content, config).then(text => send(transform(text, config))).catch(error => {
      logger.warn('Locale: translation failed; message not sent', error);
      throw error;
    });
  });
}

async function translate(text: string, config: any) {
  if (!config.endpoint) throw new Error('Configure a LibreTranslate endpoint first');
  const response = await fetch(config.endpoint.replace(/\/$/, '') + '/translate', {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({q:text, source:'auto', target:config.country, format:'text', ...(config.apiKey ? {api_key:config.apiKey} : {})})
  });
  if (!response.ok) throw new Error(`Translation HTTP ${response.status}`);
  const result = await response.json();
  if (typeof result.translatedText !== 'string' || !result.translatedText.trim()) throw new Error('Invalid translation');
  return result.translatedText;
}

import { metro, patcher, toasts } from '@unbound-app/api';
import { settings, useSetting } from '@unbound-app/settings';
import { Children, cloneElement, createElement, isValidElement } from 'react';
import { Pressable, Text, View } from 'react-native';

import { transform } from './lib/text';

type Config = Parameters<typeof transform>[1] & {
  mode: 'format' | 'translate';
  endpoint: string;
  apiKey: string;
};

function readConfig(): Config {
  return {
    mode: settings.mode,
    country: settings.country,
    lowercase: settings.lowercase,
    accents: settings.accents,
    romanize: settings.romanize,
    punctuation: settings.punctuation,
    endpoint: settings.endpoint,
    apiKey: settings.apiKey,
  };
}

function LocaleButton() {
  const enabled = useSetting('enabled');
  const country = useSetting('country');
  return createElement(Pressable, {
    accessibilityRole: 'switch',
    accessibilityLabel: enabled ? 'Disable Locale' : 'Enable Locale',
    accessibilityState: { checked: enabled },
    onPress: () => { settings.enabled = !settings.enabled; },
    hitSlop: 4,
    style: { width: 34, height: 32, alignItems: 'center', justifyContent: 'center' },
  }, createElement(Text, {
    style: { fontSize: 12, fontWeight: '700', color: enabled ? '#5865F2' : '#949BA4' },
  }, country.toUpperCase()));
}

function patchComposer() {
  const ios = metro.findByFilePath('modules/chat_input/native/action_buttons/ChatInputRightActions.tsx');
  const android = metro.findByFilePath('modules/chat_input/native/accessories/ChatInputSendButton.tsx');
  if (ios) {
    patcher.react.after(ios, 'default', ({ result }) => {
      if (!isValidElement<{ children?: React.ReactNode }>(result)) return result;
      return cloneElement(result, undefined,
        createElement(LocaleButton, { key: 'k6a2-locale' }),
        ...Children.toArray(result.props.children),
      );
    });
  } else if (android) {
    patcher.react.after(android, 'default', ({ result }) => {
      if (!result) return result;
      return createElement(View, { style: { flexDirection: 'row', alignItems: 'center' } },
        createElement(LocaleButton, { key: 'k6a2-locale' }), result);
    });
  } else {
    logger.warn('Locale: composer buttons unavailable');
  }
}

async function translate(text: string, config: Config): Promise<string> {
  if (!config.endpoint) throw new Error('Configure a LibreTranslate endpoint first');
  const response = await fetch(config.endpoint.replace(/\/$/, '') + '/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      q: text, source: 'auto', target: config.country, format: 'text',
      ...(config.apiKey ? { api_key: config.apiKey } : {}),
    }),
  });
  if (!response.ok) throw new Error(`Translation HTTP ${response.status}`);
  const result = await response.json();
  if (typeof result.translatedText !== 'string' || !result.translatedText.trim()) {
    throw new Error('Invalid translation');
  }
  return result.translatedText;
}

export function start() {
  const messages = metro.api.Messages;
  if (!messages || typeof messages.sendMessage !== 'function') {
    logger.warn('Locale: sendMessage unavailable');
    return;
  }

  patcher.instead(messages, 'sendMessage', ({ args, original, this: receiver }) => {
    const message = args[1];
    if (!settings.enabled || typeof message?.content !== 'string' || !message.content.trim()) {
      return original.apply(receiver, args);
    }
    const config = readConfig();
    const send = (content: string) => {
      const next = [...args] as typeof args;
      next[1] = { ...message, content };
      return original.apply(receiver, next);
    };
    if (config.mode === 'format') return send(transform(message.content, config));
    return translate(message.content, config).then(text => send(transform(text, config))).catch(error => {
      logger.warn('Locale: translation failed; message not sent', error);
      toasts.show({ title: 'Locale', content: 'Translation failed. Message not sent.' });
      throw error;
    });
  });
  patchComposer();
}

export function stop() {
  patcher.unpatchAll();
}

import { metro, patcher, toasts } from '@unbound-app/api';
import { settings, useSetting } from '@unbound-app/settings';
import { cloneElement, createElement, isValidElement } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { transform } from './lib/text';
import { translate } from './lib/translate';
import { runtime } from './lib/runtime';

type Config = Parameters<typeof transform>[1] & {
  mode: 'format' | 'translate';
  provider: 'auto' | 'google' | 'mymemory' | 'libre';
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
    provider: settings.provider,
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

function appendButton(result: React.ReactNode) {
  const key = 'k6a2-locale';
  const button = createElement(LocaleButton, { key });
  if (isValidElement<any>(result) && result.props.unboundComposerStack === true) {
    const p = result.props;
    if (p.keys?.includes(key)) return result;
    const count = p.draws?.length ?? 0;
    return cloneElement(result, {
      draws: [...(p.draws ?? []), () => button],
      keys: [...Array.from({ length: count }, (_, i) => p.keys?.[i]), key],
      details: [...Array.from({ length: count }, (_, i) => p.details?.[i]), undefined],
    });
  }
  return createElement(View, {
    style: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  }, button, result);
}

function patchComposer() {
  if (Platform.OS === 'ios') {
    const right = metro.findByFilePath('modules/chat_input/native/action_buttons/ChatInputRightActions.tsx')
      ?? metro.findByFilePath('ChatInputRightActions');
    if (right) {
      try {
        patcher.react.after(right, 'default', ({ result }) => {
          runtime.rightDraws++;
          return appendButton(result);
        });
        runtime.rightHook = true;
      } catch (error) {
        logger.warn('Locale: right-actions patch failed', error);
      }
    }
  }
  const send = metro.findByFilePath('modules/chat_input/native/accessories/ChatInputSendButton.tsx')
    ?? metro.findByFilePath('ChatInputSendButton');
  if (send) {
    try {
      patcher.react.after(send, 'default', ({ result }) => {
        runtime.sendDraws++;
        if (Platform.OS === 'ios' && runtime.rightDraws) return result;
        return appendButton(result);
      });
      runtime.sendHook = true;
    } catch (error) {
      logger.warn('Locale: send-button patch failed', error);
    }
  }
  if (!runtime.rightHook && !runtime.sendHook) logger.warn('Locale: composer buttons unavailable');
}

export function start() {
  patchComposer();
  const messages = metro.api.Messages ?? metro.findByProps('sendMessage', 'receiveMessage');
  if (!messages || typeof messages.sendMessage !== 'function') {
    logger.warn('Locale: sendMessage unavailable');
    return;
  }

  patcher.instead(messages, 'sendMessage', ({ args, original, this: receiver }) => {
    runtime.sendCalls++;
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
    return translate(message.content, config).catch(error => {
      logger.warn('Locale: translation failed; message not sent', error);
      toasts.show({ title: 'Locale', content: String(error instanceof Error ? error.message : error) + '. Message not sent.' });
      throw error;
    }).then(text => send(transform(text, config)));
  });
  runtime.messageHook = true;
}

export function stop() {
  patcher.unpatchAll();
}

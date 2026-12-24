import { toasts } from '@unbound-app/api';
import { runtime } from './lib/runtime';

export function reportRuntime() {
  const status = [
    'Message hook: ' + (runtime.messageHook ? 'installed' : 'missing') + ' (' + runtime.sendCalls + ' calls)',
    'Right actions: ' + (runtime.rightHook ? 'patched' : 'missing') + ' (' + runtime.rightDraws + ' renders)',
    'Send button: ' + (runtime.sendHook ? 'patched' : 'missing') + ' (' + runtime.sendDraws + ' renders)',
  ].join('\n');
  logger.log(status);
  toasts.show({ title: 'Locale runtime', content: status });
}

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import React from 'react';

const read = name => readFileSync(new URL('../dist/' + name, import.meta.url));
const bundle = read('index.js');
const manifest = JSON.parse(read('manifest.json'));
assert.equal(manifest.main, 'index.js');
const digests = JSON.parse(read('bytecode-digests.json'))['index.js'];
const sha = data => createHash('sha512').update(data).digest('hex');
assert.equal(digests.sha512, sha(bundle));
assert.ok(digests.bytecode?.['98'], 'missing Hermes 98 bytecode');
for (const [version, hash] of Object.entries(digests.bytecode ?? {}))
  assert.equal(sha(read(`index.${version}.hbc`)), hash);

function runtime(platform = 'ios', both = false) {
  let settings, sendHook, composerHook, fallbackHook, stopped = false, schema, request, fail = false, googleFail = false;
  const messages = { sendMessage() {} };
  const composer = { default() {} };
  const fallback = { default() {} };
  const logs = [], sent = [];
  const plugin = runInNewContext(bundle.toString(), {
    React, ReactNative: { Pressable: 'Pressable', Text: 'Text', View: 'View', Platform: { OS: platform } },
    addon: { id: manifest.id },
    logger: { warn: (...args) => logs.push(args), log: (...args) => logs.push(args) },
    fetch: async (url, options) => {
      request = { url, ...options };
      if (fail || (googleFail && url.includes('google.com'))) return {ok:false,status:500};
      return {ok:true,json:async()=>url.includes('google.com') ? [['BONJOUR!','en']] : url.includes('mymemory') ? {responseStatus:200,responseData:{translatedText:'BONJOUR!'}} : {translatedText:'BONJOUR!'}};
    },
    unbound: {
      i18n: { createLocales: messages => ({ messages, format: () => {}, useMessages: () => messages }) },
      storage: { define: definition => {
        schema = definition;
        settings = Object.fromEntries(Object.entries(schema.properties).map(([key, item]) => [key, item.default]));
        return { values: settings, useSetting: key => settings[key], reset: () => {} };
      } },
      ui: { SchemaPanel: 'SchemaPanel' },
      metro: {
        api: { Messages: messages },
        findByFilePath: path => path.includes(platform === 'ios' ? 'ChatInputRightActions' : 'ChatInputSendButton') ? composer : both && path.includes('ChatInputSendButton') ? fallback : undefined
      },
      patcher: {
        instead: (target, method, cb) => { assert.equal(target, messages); assert.equal(method, 'sendMessage'); sendHook = cb; },
        react: { after: (target, method, cb) => { assert.equal(method, 'default'); if (target === composer) composerHook = cb; else { assert.equal(target, fallback); fallbackHook = cb; } } },
        unpatchAll: () => { stopped = true; },
      },
      toasts: { show: (...args) => logs.push(args) },
    },
  }).__load();

  assert.equal(typeof plugin.start, 'function', 'missing start export');
  assert.equal(typeof plugin.stop, 'function', 'missing stop export');
  assert.equal(typeof plugin.SettingsPanel, 'function', 'missing settings export');
  const panel = plugin.SettingsPanel();
  assert.equal(panel.type, 'SchemaPanel');
  assert.equal(panel.props.pluginId, manifest.id);
  assert.equal(schema.properties.provider.default, 'auto');
  assert.equal(typeof panel.props.actions.reportRuntime, 'function');
  plugin.start();
  assert.equal(typeof sendHook, 'function');
  assert.equal(typeof composerHook, 'function');
  const original = React.createElement('View', null, React.createElement('Text', {key:'send'}, 'Send'));
  if (both) {
    assert.equal(typeof fallbackHook, 'function');
    const fallbackResult = fallbackHook({ props: {}, result: original });
    assert.equal(React.Children.toArray(fallbackResult.props.children).length, 2);
    const stack = React.createElement('Stack', { unboundComposerStack: true, draws: [() => 'existing'], keys: ['existing'] });
    const merged = composerHook({ props: {}, result: stack });
    assert.equal(merged.props.draws.length, 2);
    assert.equal(merged.props.keys[1], 'k6a2-locale');
    assert.strictEqual(fallbackHook({ props: {}, result: original }), original);
  }
  const result = composerHook({ props: {}, result: original });
  const children = React.Children.toArray(result.props.children);
  assert.equal(children.length, 2);
  const button = children[0].type();
  assert.equal(button.props.accessibilityState.checked, false);
  assert.equal(button.props.children.props.children, 'VI');
  assert.equal(settings.enabled, false);
  function send(text) {
    const receiver = {};
    const msg = { content: text, nonce: 'nonce' };
    const options = { flags: 4096 };
    return sendHook({ args: ['123', msg, options], this: receiver, original: function (...args) {
      assert.equal(this, receiver);
      assert.equal(args[0], '123'); assert.equal(args[1].nonce, 'nonce');
      assert.equal(args[2], options);
      sent.push(args[1].content);
      return args[1].content;
    } });
  }
  assert.equal(send('HELLO'), 'HELLO');
  button.props.onPress();
  assert.equal(settings.enabled, true);
  assert.equal(children[0].type().props.accessibilityState.checked, true);
  settings.accents = true;
  settings.punctuation = true;
  assert.equal(send('ĐI! `KEEP` <@123> https://EXAMPLE.COM/X'), 'di `KEEP` <@123> https://EXAMPLE.COM/X');
  settings.romanize = true;
  assert.equal(send('Привет!'), 'privet');
  return { plugin, settings, sent, send, logs, request: () => request, fail: () => { fail = true; }, googleFail: () => { googleFail = true; }, stopped: () => stopped };
}

for (const platform of ['ios', 'android']) {
  const r = runtime(platform, platform === 'ios');
  r.settings.mode = 'translate';
  r.settings.country = 'fr';
  assert.equal(await r.send('hello'), 'bonjour');
  assert.match(r.request().url, /clients5\.google\.com/);
  r.googleFail();
  assert.equal(await r.send('hello'), 'bonjour');
  assert.match(r.request().url, /mymemory\.translated\.net/);
  r.settings.provider = 'libre';
  r.settings.endpoint = 'https://example.invalid/';
  r.settings.apiKey = 'dummy-test-key';
  assert.equal(await r.send('hello'), 'bonjour');
  assert.equal(r.request().url, 'https://example.invalid/translate');
  assert.deepEqual(JSON.parse(r.request().body), {
    q: 'hello', source: 'auto', target: 'fr', format: 'text', api_key: 'dummy-test-key',
  });
  const before = r.sent.length;
  r.fail();
  await assert.rejects(r.send('hello'), /HTTP 500/);
  assert.equal(r.sent.length, before, 'failed translation must not send');
  r.plugin.stop();
  assert.equal(r.stopped(), true);
  console.log(platform + ': settings, composer toggle, formatting, translation, failure, cleanup OK');
}
console.log('Published bundle lifecycle, manifest, and digests verified.');

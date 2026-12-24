import { unbound } from '@unbound-app/cli/rollup';

const config = unbound(import.meta.url);

// The SDK's SWC minifier discards the bundle's returned lifecycle exports.
export default {
  ...config,
  preserveEntrySignatures: 'strict',
  plugins: config.plugins.filter(plugin => plugin.name !== 'swc-minify'),
};

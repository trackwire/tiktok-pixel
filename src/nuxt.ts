import { defineNuxtModule } from '@nuxt/kit';
import type {} from '@trackwire/nuxt';

export default defineNuxtModule({
  meta: {
    name: '@trackwire/tiktok-pixel',
  },
  moduleDependencies: {
    '@trackwire/nuxt': {},
  },
  setup(_, nuxt) {
    nuxt.hook('tracking:drivers', (manifest) => {
      manifest.trackingDriver('tiktok-pixel', { from: '@trackwire/tiktok-pixel', name: 'TikTokPixelDriver' });
    });
  },
});

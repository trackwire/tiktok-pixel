<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/trackwire/.github/master/profile/assets/images/logo/dark/logo.svg">
    <img alt="TrackWire" src="https://raw.githubusercontent.com/trackwire/.github/master/profile/assets/images/logo/light/logo.svg" width="230" height="60">
  </picture>
</p>

# @trackwire/tiktok-pixel

[![CI](https://github.com/trackwire/tiktok-pixel/actions/workflows/ci.yml/badge.svg)](https://github.com/trackwire/tiktok-pixel/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@trackwire/tiktok-pixel?color=0d9488)](https://www.npmjs.com/package/@trackwire/tiktok-pixel)
[![Bundle size](https://img.shields.io/bundlejs/size/@trackwire/tiktok-pixel?color=0d9488)](https://bundlejs.com/?q=@trackwire/tiktok-pixel)
[![Dependencies](https://img.shields.io/badge/dependencies-0-0d9488)](https://www.npmjs.com/package/@trackwire/tiktok-pixel?activeTab=dependencies)
[![TypeScript](https://img.shields.io/badge/types-included-0d9488?logo=typescript&logoColor=white)](https://www.npmjs.com/package/@trackwire/tiktok-pixel)
[![License](https://img.shields.io/badge/license-MIT-0d9488)](https://github.com/trackwire/tiktok-pixel/blob/master/LICENSE)

[TikTok Pixel](https://ads.tiktok.com/help/article/tiktok-pixel) driver for [TrackWire](https://github.com/trackwire/core).

```bash
npm install @trackwire/core @trackwire/tiktok-pixel
```

With Nuxt, add `'@trackwire/tiktok-pixel/nuxt'` to `modules`. Without a framework, register it yourself:

```ts
tracker.extend(TikTokPixelDriver);
```

## Config

```ts
drivers: {
  tiktokPixel: {
    driver: 'tiktok-pixel',
    pixelId: 'XXXXXXXXXXXXXXXXXXXX',
  },
}
```

| Option | Default | Description |
|---|---|---|
| `pixelId` | — | Required. The driver is skipped without it |
| `trackPageView` | `true` | Tracks a page view with `ttq.page()` on load |
| `category` | `'marketing'` | Consent category, also written to the script as `data-category` |

`ttq` is set up at boot; the script loads once the category is granted. When the category is granted or withdrawn later, the pixel's consent is updated with `ttq.grantConsent()` or `ttq.revokeConsent()`.

## Events

### Account

| Event | TikTok Pixel event |
|---|---|
| `auth.register` | `CompleteRegistration` |

### Content and community

| Event | TikTok Pixel event |
|---|---|
| `search.submit` | `Search` |
| `file.download` | `Download` |

### Products

| Event | TikTok Pixel event |
|---|---|
| `item.view` | `ViewContent` |
| `item.customize` | `CustomizeProduct` |
| `wishlist.add` | `AddToWishlist` |

### Cart and checkout

| Event | TikTok Pixel event |
|---|---|
| `cart.add` | `AddToCart` |
| `checkout.begin` | `InitiateCheckout` |
| `checkout.payment_info` | `AddPaymentInfo` |
| `checkout.purchase` | `Purchase` |

### Subscriptions

| Event | TikTok Pixel event |
|---|---|
| `subscription.begin` | `Subscribe` |
| `trial.begin` | `StartTrial` |

### Leads

| Event | TikTok Pixel event |
|---|---|
| `lead.submit` | `SubmitForm` |
| `application.submit` | `SubmitApplication` |
| `contact.begin` | `Contact` |
| `appointment.book` | `Schedule` |
| `location.find` | `FindLocation` |

### Other events

Other events, including custom events, are not sent. Commerce events send their `items`, or their `content` when there are no items, as `contents` and `content_ids`, and use `transactionId` as the deduplication `event_id`. The other events send `value` and `currency` when a `value` is given.

## Development

```bash
npm install
npm run build
npm test
npm run lint
npm run typecheck
```

Releases are managed with [Changesets](https://github.com/changesets/changesets): add a changeset with `npm run changeset`, and the release workflow publishes merged versions to npm.

## License

[MIT](https://github.com/trackwire/tiktok-pixel/blob/master/LICENSE)

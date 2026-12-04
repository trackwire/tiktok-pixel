import { afterEach, describe, expect, it } from 'vitest';
import { Tracker } from '@trackwire/core';
import type { TrackingDriverConfig } from '@trackwire/core';
import { FakeConsentDriver, FakeScriptLoader } from '@trackwire/core/testing';
import { TikTokPixelDriver } from '../src';

type Ttq = unknown[][] & {
  _i: Record<string, unknown[] & { _u?: string }>
  _t: Record<string, number>
  _o: Record<string, object>
  instance: (pixelId: string) => { track: (...args: unknown[]) => void }
};

type TtqWindow = Window & { TiktokAnalyticsObject?: string, ttq?: Ttq };

const target = window as TtqWindow;

function makeTracker(config: Partial<TrackingDriverConfig<'tiktok-pixel'>> = {}, accepted = ['necessary', 'marketing']) {
  const scripts = new FakeScriptLoader();
  const consent = new FakeConsentDriver(accepted);
  const tracker = new Tracker({
    currency: 'TRY',
    drivers: { tiktok: { driver: 'tiktok-pixel', pixelId: 'PIXEL1', ...config } },
  }, scripts).extend(TikTokPixelDriver);

  tracker.consent.extend('none', () => consent);
  tracker.boot();

  return { tracker, scripts, consent, ttq: target.ttq! };
}

describe('TikTokPixelDriver', () => {
  afterEach(() => {
    delete target.ttq;
    delete target.TiktokAnalyticsObject;
  });

  it('needs a pixel id', () => {
    expect(TikTokPixelDriver.create({ driver: 'tiktok-pixel', pixelId: undefined })).toBeNull();
  });

  it('queues the pixel setup before loading the script behind consent', () => {
    const { scripts, ttq } = makeTracker();

    const pixel = scripts.scripts.get('tiktokPixel')!;
    expect(pixel.script.src).toBe('https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=PIXEL1&lib=ttq');
    expect(pixel.script.attributes).toEqual({ 'crossorigin': false, 'data-category': 'marketing' });
    expect(pixel.trigger).toBeInstanceOf(Promise);
    expect(target.TiktokAnalyticsObject).toBe('ttq');
    expect([...ttq]).toEqual([['page']]);
    expect(ttq._i.PIXEL1!._u).toBe('https://analytics.tiktok.com/i18n/pixel/events.js');
    expect(ttq._t.PIXEL1).toEqual(expect.any(Number));
    expect(ttq._o).toEqual({ PIXEL1: {} });
  });

  it('queues calls to a pixel instance on the instance', () => {
    const { ttq } = makeTracker({ trackPageView: false });

    ttq.instance('PIXEL1').track('ViewContent');

    expect([...ttq._i.PIXEL1!]).toEqual([['track', 'ViewContent']]);
  });

  it('translates catalog events to standard events', () => {
    const { tracker, ttq } = makeTracker({ trackPageView: false });

    tracker.dispatch('auth.register', { method: 'email' });
    tracker.dispatch('search.submit', { term: 'concert' });
    tracker.dispatch('wishlist.add', { contentType: 'event', id: 9 });
    tracker.dispatch('checkout.purchase', {
      value: 300,
      quantity: 2,
      transactionId: 'order-1',
      content: { id: 12, title: 'Concert' },
    });
    tracker.dispatch('cart.add', { value: 150, quantity: 1, content: { title: 'Concert' } });

    expect([...ttq]).toEqual([
      ['track', 'CompleteRegistration', {}, undefined],
      ['track', 'Search', { search_string: 'concert' }, undefined],
      ['track', 'AddToWishlist', { content_ids: ['9'], contents: [{ content_id: '9' }], content_category: 'event' }, undefined],
      ['track', 'Purchase', {
        content_ids: ['12'],
        contents: [{ content_id: '12', content_name: 'Concert', quantity: 2 }],
        content_name: 'Concert',
        content_type: 'product',
        currency: 'TRY',
        value: 300,
        quantity: 2,
      }, { event_id: 'order-1' }],
      ['track', 'AddToCart', { content_name: 'Concert', content_type: 'product', currency: 'TRY', value: 150, quantity: 1 }, undefined],
    ]);
  });

  it('sends items as contents', () => {
    const { tracker, ttq } = makeTracker({ trackPageView: false });

    tracker.dispatch('checkout.begin', {
      value: 250,
      items: [
        { id: 'ticket-1', name: 'Front row', price: 150, quantity: 1 },
        { id: 'ticket-2', name: 'Balcony', price: 50, quantity: 2 },
      ],
    });

    expect([...ttq]).toEqual([
      ['track', 'InitiateCheckout', {
        content_ids: ['ticket-1', 'ticket-2'],
        contents: [
          { content_id: 'ticket-1', content_name: 'Front row', price: 150, quantity: 1 },
          { content_id: 'ticket-2', content_name: 'Balcony', price: 50, quantity: 2 },
        ],
        content_type: 'product',
        currency: 'TRY',
        value: 250,
      }, undefined],
    ]);
  });

  it('sends a value with the non-commerce events that carry one', () => {
    const { tracker, ttq } = makeTracker({ trackPageView: false });

    tracker.dispatch('item.customize', { id: 12 });
    tracker.dispatch('file.download', { fileName: 'ticket.pdf' });
    tracker.dispatch('trial.begin', { value: 0 });
    tracker.dispatch('lead.submit');
    tracker.dispatch('contact.begin', { method: 'phone' });

    expect([...ttq]).toEqual([
      ['track', 'CustomizeProduct', { content_ids: ['12'], contents: [{ content_id: '12' }] }, undefined],
      ['track', 'Download', {}, undefined],
      ['track', 'StartTrial', { currency: 'TRY', value: 0 }, undefined],
      ['track', 'SubmitForm', {}, undefined],
      ['track', 'Contact', {}, undefined],
    ]);
  });

  it('ignores events without a TikTok counterpart', () => {
    const { tracker, ttq } = makeTracker({ trackPageView: false });

    tracker.dispatch('auth.login', { method: 'email' });
    tracker.dispatch('content.share', { method: 'copy', contentType: 'event' });
    tracker.dispatch('cart.remove', { value: 0 });
    tracker.dispatch('order.refund', { value: 300, transactionId: 'order-1' });
    tracker.dispatch('donation.complete', { value: 25 });
    tracker.dispatch('story.open');

    expect([...ttq]).toEqual([]);
  });

  it('grants and revokes consent when marketing consent changes', () => {
    const { consent, ttq } = makeTracker({ trackPageView: false }, ['necessary']);

    consent.change(['necessary', 'marketing']);
    consent.change(['necessary', 'marketing', 'analytics']);
    consent.change(['necessary']);

    expect([...ttq]).toEqual([['grantConsent'], ['revokeConsent']]);
  });
});

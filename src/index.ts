import type {
  CatalogEvent,
  CatalogEventData,
  CatalogEventName,
  CommerceEventName,
  ConsentCategory,
  DriverContext,
  EventRegistrar,
  TrackingDriver,
  TrackingDriverConfig,
  TrackingEvent,
  TrackingParams,
} from '@trackwire/core';

declare module '@trackwire/core' {
  interface TrackingDriverConfigs {
    'tiktok-pixel': TikTokPixelConfig
  }
}

export interface TikTokPixelConfig {
  pixelId: string | undefined
  trackPageView?: boolean
}

const SCRIPT_URL = 'https://analytics.tiktok.com/i18n/pixel/events.js';

const METHODS = [
  'page',
  'track',
  'identify',
  'instances',
  'debug',
  'on',
  'off',
  'once',
  'ready',
  'alias',
  'group',
  'enableCookie',
  'disableCookie',
  'holdConsent',
  'revokeConsent',
  'grantConsent',
] as const;

type TtqQueue = unknown[][] & Record<typeof METHODS[number], (...args: unknown[]) => void>;

interface Ttq extends TtqQueue {
  methods: typeof METHODS
  setAndDefer: (queue: TtqQueue, method: typeof METHODS[number]) => void
  instance: (pixelId: string) => TtqQueue
  _i: Record<string, unknown[][] & { _u?: string }>
  _t: Record<string, number>
  _o: Record<string, object>
}

interface TtqWindow {
  TiktokAnalyticsObject?: string
  ttq?: Ttq
}

interface TrackOptions {
  event_id: string
}

interface TikTokContent {
  content_id: string
  content_name?: string
  price?: number
  quantity?: number
}

type TikTokCommerceEvent = Exclude<CommerceEventName, 'cart.remove' | 'cart.view' | 'checkout.shipping_info' | 'order.refund'>;

const COMMERCE_EVENTS: Record<TikTokCommerceEvent, string> = {
  'item.view': 'ViewContent',
  'cart.add': 'AddToCart',
  'checkout.begin': 'InitiateCheckout',
  'checkout.payment_info': 'AddPaymentInfo',
  'checkout.purchase': 'Purchase',
};

const PLAIN_EVENTS = {
  'file.download': 'Download',
  'subscription.begin': 'Subscribe',
  'trial.begin': 'StartTrial',
  'lead.submit': 'SubmitForm',
  'application.submit': 'SubmitApplication',
  'contact.begin': 'Contact',
  'appointment.book': 'Schedule',
  'location.find': 'FindLocation',
} satisfies Partial<Record<CatalogEventName, string>>;

type PlainEventName = keyof typeof PLAIN_EVENTS;

export class TikTokPixelDriver implements TrackingDriver {
  static readonly driver = 'tiktok-pixel';

  private granted = false;

  private constructor(
    readonly category: ConsentCategory,
    private readonly pixelId: string,
    private readonly trackPageView: boolean,
  ) {}

  static create({ category = 'marketing', pixelId, trackPageView = true }: TrackingDriverConfig<'tiktok-pixel'>): TikTokPixelDriver | null {
    return pixelId ? new TikTokPixelDriver(category, pixelId, trackPageView) : null;
  }

  boot({ consent, scripts }: DriverContext): void {
    scripts.load({
      key: 'tiktokPixel',
      src: `${SCRIPT_URL}?sdkid=${encodeURIComponent(this.pixelId)}&lib=ttq`,
      attributes: { 'crossorigin': false, 'data-category': this.category },
      beforeLoad: () => this.init(),
    }, consent.trigger(this.category));

    this.granted = consent.isGranted(this.category);
    consent.onUpdate(({ consent }) => this.syncConsent(consent.isGranted(this.category)));
  }

  subscribe(events: EventRegistrar): void {
    events.listen('auth.register', () => this.track('CompleteRegistration'));
    events.listen('search.submit', event => this.track('Search', { search_string: event.data.term }));
    events.listen('item.customize', event => this.track('CustomizeProduct', {
      content_ids: [String(event.data.id)],
      contents: [{ content_id: String(event.data.id) }],
    }));
    events.listen('wishlist.add', event => this.track('AddToWishlist', {
      content_ids: [String(event.data.id)],
      contents: [{ content_id: String(event.data.id) }],
      content_category: event.data.contentType,
    }));

    for (const [name, tiktokName] of Object.entries(COMMERCE_EVENTS) as Array<[TikTokCommerceEvent, string]>) {
      events.listen(name, event => this.commerce(tiktokName, event));
    }

    for (const [name, tiktokName] of Object.entries(PLAIN_EVENTS) as Array<[PlainEventName, string]>) {
      events.listen(name, event => this.track(tiktokName, valued(event)));
    }
  }

  private commerce(name: string, { data, currency }: CatalogEvent<TikTokCommerceEvent>): void {
    const contents = toContents(data);

    this.track(name, {
      ...(contents.length ? { content_ids: contents.map(content => content.content_id), contents } : {}),
      content_name: data.content?.title,
      content_type: 'product',
      currency,
      value: data.value,
      quantity: data.quantity,
    }, data.transactionId ? { event_id: data.transactionId } : undefined);
  }

  private track(name: string, properties: TrackingParams = {}, options?: TrackOptions): void {
    (window as Window & TtqWindow).ttq?.track(name, properties, options);
  }

  private syncConsent(granted: boolean): void {
    if (granted === this.granted) return;

    this.granted = granted;
    const ttq = (window as Window & TtqWindow).ttq;

    if (granted) ttq?.grantConsent();
    else ttq?.revokeConsent();
  }

  private init(): void {
    const ttq = createQueue(this.pixelId);

    if (this.trackPageView) ttq.page();
  }
}

function toContents({ items, content, quantity }: CatalogEventData<TikTokCommerceEvent>): TikTokContent[] {
  if (items?.length) {
    return items.map(item => ({ content_id: item.id, content_name: item.name, price: item.price, quantity: item.quantity }));
  }

  return content?.id ? [{ content_id: String(content.id), content_name: content.title, quantity }] : [];
}

function valued({ data, currency }: TrackingEvent): TrackingParams {
  return data.value === undefined ? {} : { currency, value: data.value };
}

function createQueue(pixelId: string): Ttq {
  const target = window as Window & TtqWindow;
  const ttq = [] as unknown as Ttq;

  ttq.methods = METHODS;
  ttq.setAndDefer = (queue, method) => {
    queue[method] = (...args: unknown[]) => void queue.push([method, ...args]);
  };

  for (const method of METHODS) ttq.setAndDefer(ttq, method);

  ttq.instance = (id) => {
    const queue = (ttq._i[id] ?? []) as TtqQueue;
    for (const method of METHODS) ttq.setAndDefer(queue, method);

    return queue;
  };

  ttq._i = { [pixelId]: Object.assign([], { _u: SCRIPT_URL }) };
  ttq._t = { [pixelId]: Date.now() };
  ttq._o = { [pixelId]: {} };

  target.TiktokAnalyticsObject = 'ttq';
  target.ttq = ttq;

  return ttq;
}

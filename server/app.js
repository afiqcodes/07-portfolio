import express from 'express';
import { fileURLToPath } from 'node:url';
import { createContactLimiter, createContactMailer, validateContactInquiry } from './contact.js';

export function createApp({
  sendContactEmail = createContactMailer(),
  appOrigin = process.env.APP_ORIGIN,
  trustedProxyIps = process.env.TRUSTED_PROXY_IPS,
  contactLimiter = createContactLimiter(),
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  const proxies = trustedProxyIps
    ?.split(',')
    .map((ip) => ip.trim())
    .filter(Boolean);
  if (proxies?.length) app.set('trust proxy', proxies);
  const canonicalOrigin = appOrigin ? new URL(appOrigin).origin : null;

  app.use((_req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.set('X-Frame-Options', 'DENY');
    next();
  });
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.post(
    '/api/public/contact',
    (req, res, next) => {
      const expectedOrigin = canonicalOrigin ?? `${req.protocol}://${req.get('host')}`;
      if (!req.get('origin') || req.get('origin') !== expectedOrigin) {
        return res.status(403).json({ error: 'Please send your message from this website.' });
      }
      if (!req.is('application/json')) {
        return res.status(415).json({ error: 'Request body must be JSON.' });
      }
      next();
    },
    express.json({ limit: '16kb' }),
    (req, res) => {
      const result = validateContactInquiry(req.body);
      if (result.error) return res.status(400).json({ error: result.error });
      if (!sendContactEmail) {
        return res
          .status(503)
          .json({ error: 'Email is unavailable right now. Please try again later.' });
      }
      contactLimiter(req, res, async () => {
        try {
          await sendContactEmail(result.value);
          res.json({ message: 'Your message has been sent. Thank you for reaching out!' });
        } catch (error) {
          if (error?.code === 'CONTACT_BUSY') {
            res.set('Retry-After', '15');
            return res
              .status(429)
              .json({ error: 'Email service is busy. Please try again shortly.' });
          }
          // Do not log visitor messages, addresses, or SMTP credentials.
          console.error('Contact email delivery failed.');
          res
            .status(503)
            .json({ error: 'Unable to send your message right now. Please try again later.' });
        }
      });
    },
  );

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found.' }));
  // Only the frontend is public; environment files and server sources stay outside this root.
  app.use(
    express.static(fileURLToPath(new URL('../frontend-web/', import.meta.url)), {
      dotfiles: 'deny',
    }),
  );
  app.use((error, _req, res, _next) => {
    const failures = {
      'entity.parse.failed': [400, 'Request body must be valid JSON.'],
      'entity.too.large': [413, 'Request body is too large.'],
      'charset.unsupported': [415, 'Request charset is unsupported.'],
      'encoding.unsupported': [415, 'Request encoding is unsupported.'],
    };
    const [status, message] = failures[error.type] ?? [
      500,
      'Something went wrong. Please try again.',
    ];
    res.status(status).json({ error: message });
  });
  return app;
}

import nodemailer from 'nodemailer';

const emailAddress = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
const hasControlCharacter = (value) => /[\u0000-\u001f\u007f]/u.test(value);

export const contactTopics = ['Project inquiry', 'Collaboration', 'Technical question', 'Other'];

export function validateContactInquiry(body) {
  const text = (key) => (typeof body?.[key] === 'string' ? body[key].trim() : '');
  const fullName = text('fullName');
  const email = text('email');
  const organization = text('organization');
  const topic = text('topic');
  const message = text('message');

  if (fullName.length < 2 || fullName.length > 120 || hasControlCharacter(fullName)) {
    return { error: 'Enter a name of 2 to 120 characters.' };
  }
  if (!emailAddress.test(email) || email.length > 254 || hasControlCharacter(email)) {
    return { error: 'Enter a valid email address.' };
  }
  if (organization.length < 2 || organization.length > 160 || hasControlCharacter(organization)) {
    return { error: 'Enter an organization of 2 to 160 characters (or Personal).' };
  }
  if (!contactTopics.includes(topic)) return { error: 'Choose a valid topic.' };
  if (message.length < 10 || message.length > 4000) {
    return { error: 'Enter a message of 10 to 4000 characters.' };
  }
  return { value: { fullName, email, organization, topic, message } };
}

// Same Gmail SMTP and app-password delivery as the API Marketplace.
export function createContactMailer({
  smtpUser = process.env.CONTACT_SMTP_USER,
  smtpAppPassword = process.env.CONTACT_SMTP_APP_PASSWORD,
  recipient = process.env.CONTACT_TO_EMAIL,
  transport,
} = {}) {
  if (
    !smtpAppPassword ||
    !emailAddress.test(smtpUser ?? '') ||
    !emailAddress.test(recipient ?? '')
  ) {
    return null;
  }
  const transporter =
    transport ??
    nodemailer.createTransport({
      service: 'gmail',
      auth: { user: smtpUser, pass: smtpAppPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });

  let activeSends = 0;
  return async ({ fullName, email, organization, topic, message }) => {
    if (activeSends >= 2) {
      const error = new Error('Contact mail capacity reached.');
      error.code = 'CONTACT_BUSY';
      throw error;
    }
    activeSends++;
    try {
      const result = await transporter.sendMail({
        from: { name: 'Afiq Portfolio', address: smtpUser },
        to: recipient,
        subject: `Portfolio inquiry: ${topic}`,
        text: [
          `Name: ${fullName}`,
          `Submitted email (unverified): ${email}`,
          `Organization: ${organization}`,
          `Topic: ${topic}`,
          '',
          'Message:',
          message,
        ].join('\n'),
      });
      if (!result.accepted?.includes(recipient)) {
        throw new Error('Contact email recipient was rejected.');
      }
    } finally {
      activeSends--;
    }
  };
}

// Bounded, per-process limits: five per IP and fifty sitewide every fifteen minutes.
export function createContactLimiter({ now = Date.now } = {}) {
  const windowMs = 15 * 60 * 1000;
  let resetsAt = 0;
  let total = 0;
  const clients = new Map();
  return (req, res, next) => {
    const time = now();
    if (time >= resetsAt) {
      resetsAt = time + windowMs;
      total = 0;
      clients.clear();
    }
    const count = clients.get(req.ip) ?? 0;
    if (count >= 5 || total >= 50) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((resetsAt - time) / 1000))));
      return res.status(429).json({ error: 'Too many inquiries. Please try again later.' });
    }
    total++;
    clients.set(req.ip, count + 1);
    next();
  };
}

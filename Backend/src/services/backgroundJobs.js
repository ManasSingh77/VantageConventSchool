import nodemailer from 'nodemailer';
import dns from 'node:dns';
import Student from '../models/Student.js';
import Payment from '../models/Payment.js';
import NotificationSettings from '../models/NotificationSettings.js';

function istDateParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(date);
  return Object.fromEntries(parts.map(part => [part.type, part.value]));
}

function istDayRange(date = new Date()) {
  const parts = istDateParts(date);
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return {
    day,
    start: new Date(`${day}T00:00:00+05:30`),
    end: new Date(`${day}T23:59:59.999+05:30`)
  };
}

function mailer() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  const smtpHost = process.env.SMTP_HOST;
  const baseOptions = {
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    family: 4,
    lookup(hostname, _options, callback) {
      dns.lookup(hostname, { family: 4, all: false }, callback);
    },
    connectionTimeout: Number(process.env.SMTP_CONNECTION_TIMEOUT_MS || 15000),
    greetingTimeout: Number(process.env.SMTP_GREETING_TIMEOUT_MS || 10000),
    dnsTimeout: Number(process.env.SMTP_DNS_TIMEOUT_MS || 10000),
    tls: { servername: smtpHost },
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  };
  return {
    smtpHost,
    baseOptions,
    async createTransport() {
      try {
        const ipv4 = await dns.promises.resolve4(smtpHost);
        if (ipv4?.[0]) {
          console.log('[mail] Resolved SMTP host to IPv4', { smtpHost, resolvedIp: ipv4[0] });
          return nodemailer.createTransport({ ...baseOptions, host: ipv4[0] });
        }
      } catch (error) {
        console.warn('[mail] IPv4 resolve failed, falling back to hostname', {
          smtpHost,
          message: error?.message,
          code: error?.code
        });
      }
      return nodemailer.createTransport({ ...baseOptions, host: smtpHost });
    }
  };
}

async function todaySummary() {
  const { day, start, end } = istDayRange();
  const [studentsAdded, payments] = await Promise.all([
    Student.countDocuments({ createdAt: { $gte: start, $lte: end }, active: { $ne: false } }),
    Payment.find({ createdAt: { $gte: start, $lte: end } }).populate('student', 'name admissionNumber className section').lean()
  ]);
  const academicCollection = payments.reduce((sum, payment) => sum + payment.allocations.filter(a => a.feeType === 'academic').reduce((inner, a) => inner + Number(a.amount || 0), 0), 0);
  const transportCollection = payments.reduce((sum, payment) => sum + payment.allocations.filter(a => a.feeType === 'transport').reduce((inner, a) => inner + Number(a.amount || 0), 0), 0);
  const collection = payments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
  return { day, studentsAdded, payments, collection, academicCollection, transportCollection };
}

function rupees(value) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
}

function paidOn(value) {
  return value ? new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(value)) : '-';
}

function summaryHtml(summary) {
  const rows = summary.payments.slice(0, 25).map(payment => `<tr><td>${payment.receiptNumber}</td><td>${payment.student?.name || 'Student'}</td><td>${payment.student?.className || ''}${payment.student?.section ? `-${payment.student.section}` : ''}</td><td>${paidOn(payment.paymentDate || payment.createdAt)}</td><td>${rupees(payment.amount)}</td><td>${payment.paymentMode?.toUpperCase() || ''}</td></tr>`).join('');
  return `<div style="font-family:Arial,sans-serif;color:#17231c">
    <h2>Vantage daily fee summary</h2>
    <p><b>Date:</b> ${summary.day} IST</p>
    <ul>
      <li>Students added today: <b>${summary.studentsAdded}</b></li>
      <li>Payments recorded today: <b>${summary.payments.length}</b></li>
      <li>Total collection: <b>${rupees(summary.collection)}</b></li>
      <li>Academic collection: <b>${rupees(summary.academicCollection)}</b></li>
      <li>Transport collection: <b>${rupees(summary.transportCollection)}</b></li>
    </ul>
    <h3>Recent receipts</h3>
    <table cellpadding="8" cellspacing="0" border="1" style="border-collapse:collapse;border-color:#ddd">
      <thead><tr><th>Receipt</th><th>Student</th><th>Class</th><th>Paid on</th><th>Amount</th><th>Mode</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="6">No payments today.</td></tr>'}</tbody>
    </table>
  </div>`;
}

function maskEmail(value = '') {
  const email = String(value || '');
  const at = email.indexOf('@');
  if (at <= 1) return '***';
  return `${email[0]}***${email.slice(at - 1)}`;
}

export async function sendDailySummaryEmail(force = false) {
  const startedAt = Date.now();
  const settings = await NotificationSettings.findOneAndUpdate({ key: 'default' }, { $setOnInsert: { key: 'default', dailyReportRecipients: [] } }, { upsert: true, new: true });
  const recipients = settings.dailyReportRecipients.filter(Boolean);
  console.log('[mail] Daily summary requested', {
    force,
    recipients: recipients.map(maskEmail),
    smtpHost: process.env.SMTP_HOST || null,
    smtpPort: Number(process.env.SMTP_PORT || 587),
    smtpSecure: process.env.SMTP_SECURE === 'true',
    smtpUser: maskEmail(process.env.SMTP_USER),
    nodeEnv: process.env.NODE_ENV || null
  });
  if (!recipients.length) return { skipped: true, reason: 'No daily report recipients configured' };
  const summary = await todaySummary();
  if (!force && settings.lastDailySummarySentOn === summary.day) return { skipped: true, reason: 'Already sent today' };
  const mailClient = mailer();
  if (!mailClient) return { skipped: true, reason: 'SMTP is not configured' };
  const transport = await mailClient.createTransport();
  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: recipients,
      subject: `Vantage daily fee summary - ${summary.day}`,
      html: summaryHtml(summary)
    });
    console.log('[mail] Daily summary sent', {
      recipients: recipients.map(maskEmail),
      durationMs: Date.now() - startedAt,
      day: summary.day
    });
  } catch (error) {
    console.error('[mail] Daily summary send failed', {
      message: error?.message,
      code: error?.code,
      command: error?.command,
      errno: error?.errno,
      syscall: error?.syscall,
      address: error?.address,
      port: error?.port,
      responseCode: error?.responseCode,
      response: error?.response,
      durationMs: Date.now() - startedAt,
      smtpHost: process.env.SMTP_HOST || null,
      smtpPort: Number(process.env.SMTP_PORT || 587),
      smtpSecure: process.env.SMTP_SECURE === 'true'
    });
    throw error;
  }
  settings.lastDailySummarySentOn = summary.day;
  await settings.save();
  return { sent: true, recipients: recipients.length, day: summary.day };
}

export function startBackgroundJobs({ port }) {
  const pingUrl = process.env.SELF_PING_URL || process.env.RENDER_EXTERNAL_URL || process.env.BACKEND_PUBLIC_URL || `http://localhost:${port}/api/health`;
  const pingEveryMs = Number(process.env.SELF_PING_INTERVAL_MS || 4 * 60 * 1000);
  setInterval(() => {
    fetch(pingUrl).catch(error => console.warn(`Self ping failed: ${error.message}`));
  }, pingEveryMs).unref();

  setInterval(async () => {
    const parts = istDateParts();
    if (parts.hour === '17' && parts.minute === '00') {
      const result = await sendDailySummaryEmail().catch(error => ({ error: error.message }));
      if (result?.error) console.error('Daily summary email failed:', result.error);
    }
  }, 60 * 1000).unref();
}

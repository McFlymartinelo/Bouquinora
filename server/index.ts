import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { createApp } from './app.ts';
import { openDatabase } from './db.ts';

const { PORT = '3000', HOST = '127.0.0.1', DATA_DIR = 'data', PUBLIC_URL = `http://localhost:${PORT}`, SMTP_URL, MAIL_FROM, CONTACT_EMAIL, MAX_ACCOUNTS = '500' } = process.env;
if (SMTP_URL && !MAIL_FROM) throw new Error('MAIL_FROM manque : adresse d’expédition des e-mails.');
if (!Number.isInteger(Number(MAX_ACCOUNTS))) throw new Error('MAX_ACCOUNTS doit être un nombre.');

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = openDatabase(path.join(DATA_DIR, 'bouquinora.db'));
const mailer = SMTP_URL ? nodemailer.createTransport(SMTP_URL) : null;
const server = createServer(createApp({
  db, site: path.join(import.meta.dirname, '../dist'), publicUrl: PUBLIC_URL.replace(/\/+$/, ''), contact: CONTACT_EMAIL || undefined, maxAccounts: Number(MAX_ACCOUNTS),
  sendMail: mailer ? async (to, subject, text) => void (await mailer.sendMail({ from: MAIL_FROM, to, subject, text })) : undefined,
}));
server.listen(Number(PORT), HOST, () => console.log(`Bouquinora sur le port ${PORT}. E-mails : ${mailer ? 'oui' : 'non, « mot de passe oublié » est masqué'}.`));

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 5000).unref();
  });

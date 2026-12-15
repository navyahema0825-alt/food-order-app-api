const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: { user: env.smtp.user, pass: env.smtp.pass },
    });
  }
  return transporter;
}

async function sendMail({ to, subject, text, html }) {
  if (!env.hasSmtp) {
    // Dev fallback: print to the console so the flow can be tested without SMTP
    console.log(`[mail:dev] to=${to} subject="${subject}"\n${text}`);
    return { dev: true };
  }
  return getTransporter().sendMail({ from: env.smtp.from, to, subject, text, html });
}

module.exports = { sendMail };

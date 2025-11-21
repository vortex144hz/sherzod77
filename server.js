// server.js
// Usage:
// 1) create .env with SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, TO_EMAIL (see example)
// 2) npm init -y
// 3) npm i express nodemailer cors helmet rate-limit body-parser dotenv morgan
// 4) node server.js

require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bodyParser = require('body-parser');
const morgan = require('morgan');

const app = express();
const PORT = process.env.PORT || 3000;

// Security + logging
app.use(helmet());
app.use(cors({ origin: true })); // adjust origin in production
app.use(morgan('tiny'));
app.use(bodyParser.json({ limit: '250kb' }));

// Rate limiting for /api/contact
const limiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 6, // max 6 requests per IP per minute
  message: 'Too many requests, please slow down'
});
app.use('/api/contact', limiter);

// Validate env
const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, TO_EMAIL } = process.env;
let transporter = null;
if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS }
  });
  // verify
  transporter.verify().then(()=> console.log('SMTP verified')).catch(err => console.warn('SMTP verify failed', err && err.message));
} else {
  console.warn('SMTP not configured — server will run in demo mode (no emails sent). Set SMTP_* env vars to enable.');
}

// Helper sanitize
function sanitize(s, max=2000){
  if(!s) return '';
  return String(s).replace(/<[^>]*>?/g,'').slice(0,max);
}

app.post('/api/contact', async (req, res) => {
  try {
    const { name, email, message } = req.body || {};
    if (!name || !email || !message) return res.status(400).json({ ok:false, error:'Missing fields' });
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ ok:false, error:'Invalid email' });

    const safeName = sanitize(name, 200);
    const safeEmail = sanitize(email, 200);
    const safeMessage = sanitize(message, 4000);

    if (!transporter) {
      // demo: log and return success
      console.log('[CONTACT DEMO] ', { name: safeName, email: safeEmail, message: safeMessage });
      return res.json({ ok:true, demo:true });
    }

    const mailOptions = {
      from: `"Website Contact" <${SMTP_USER}>`,
      to: TO_EMAIL || SMTP_USER,
      subject: `New contact from ${safeName}`,
      text: `Name: ${safeName}\nEmail: ${safeEmail}\n\n${safeMessage}`,
      html: `<p><strong>Name:</strong> ${safeName}</p><p><strong>Email:</strong> ${safeEmail}</p><div style="margin-top:12px;">${safeMessage.replace(/\n/g,'<br/>')}</div>`
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent:', info.messageId);
    return res.json({ ok:true });
  } catch(err) {
    console.error('Contact error', err);
    return res.status(500).json({ ok:false, error:'Server error' });
  }
});

// simple health
app.get('/health', (req,res)=> res.json({ ok:true, uptime: process.uptime() }));

app.listen(PORT, ()=> console.log(`Contact server running on port ${PORT}`));

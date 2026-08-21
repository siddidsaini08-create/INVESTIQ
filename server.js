const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');
const path = require('path');
const dotenv = require('dotenv');
const helmet = require('helmet');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

// Security Headers (XSS, clickjacking, MIME-sniffing protection)
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for inline scripts in index.html
  crossOriginEmbedderPolicy: false // Allow external resources (CDN scripts, images)
}));

// CORS — allow requests from the app itself and any localhost dev server (Live Server, etc.)
app.use(cors({
  credentials: true,
  origin: function(origin, callback) {
    // Allow requests with no origin (same-origin, Postman, curl)
    if (!origin) return callback(null, true);
    // In production, use CORS_ORIGIN env var
    if (process.env.CORS_ORIGIN) {
      const allowed = process.env.CORS_ORIGIN.split(',').map(s => s.trim());
      return callback(null, allowed.includes(origin));
    }
    // In development, allow any localhost/127.0.0.1 origin (any port)
    if (origin.match(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  }
}));
app.use(express.json({ limit: '10mb' }));
app.use(cookieParser());

// Serve static frontend files
app.use(express.static(__dirname));

// Rate Limiting
const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 3, // 3 requests per IP per window
  message: { error: 'Too many OTP requests from this IP, please try again after 5 minutes' }
});

// MongoDB Connection
if (process.env.MONGODB_URI) {
  mongoose.connect(process.env.MONGODB_URI, { family: 4 })
    .then(() => console.log('✅ Connected to MongoDB Atlas!'))
    .catch(err => console.error('❌ MongoDB Connection Error:', err.message));
} else {
  console.error('❌ MONGODB_URI missing in .env');
}

// Mongoose Schemas
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  pass: String
});
const User = mongoose.model('User', userSchema);

const userDataSchema = new mongoose.Schema({
  email: { type: String, unique: true },
  portfolio: mongoose.Schema.Types.Mixed,
  logs: mongoose.Schema.Types.Mixed
});
const UserData = mongoose.model('UserData', userDataSchema);

// In-memory OTP storage (for development/demo purposes)
const otpStore = new Map();

// Helper to get or create a Nodemailer transporter
let transporter = null;
async function getTransporter() {
  if (transporter) return transporter;
  
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    // Use real SMTP if configured
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: true,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  } else {
    // Fallback to Ethereal Email (free testing service)
    console.log('No SMTP credentials found in .env. Generating Ethereal test account...');
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: "smtp.ethereal.email",
      port: 587,
      secure: false, 
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
  }
  return transporter;
}

// Endpoint to send OTP
app.post('/api/auth/send-otp', otpLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }

  // Check if user exists before sending OTP
  const user = await User.findOne({ email });
  if (!user) {
    return res.status(404).json({ error: 'Email not registered. Please sign up first.' });
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes expiration

  otpStore.set(email, { otp, expiresAt });

  // Log to console for easy development
  console.log(`\n🔑 OTP generated for ${email}: ${otp}`);

  try {
    const mailer = await getTransporter();
    const info = await mailer.sendMail({
      from: '"INVESTIQ Simulator" <noreply@investiq.app>',
      to: email,
      subject: "Your INVESTIQ Login OTP",
      text: `Your OTP is: ${otp}. It will expire in 5 minutes.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #333; background: #0B0B0D; color: white;">
          <h2 style="color: #39FF14; text-align: center;">INVESTIQ</h2>
          <p>You requested a login code for the simulator.</p>
          <div style="background: #1A1A1A; padding: 15px; text-align: center; margin: 20px 0; border-radius: 5px;">
            <strong style="font-size: 24px; letter-spacing: 5px;">${otp}</strong>
          </div>
          <p style="font-size: 12px; color: #888;">This code will expire in 5 minutes. If you didn't request this, ignore this email.</p>
        </div>
      `,
    });

    let testUrl = null;
    if (info.messageId && nodemailer.getTestMessageUrl(info)) {
      testUrl = nodemailer.getTestMessageUrl(info);
      console.log(`📧 Test Email URL: ${testUrl}`);
    }

    // Only expose OTP in development mode (for demo/testing convenience)
    const response = { success: true, message: 'OTP sent successfully' };
    if (!IS_PROD) {
      response.otp = otp;
      response.testUrl = testUrl;
    }
    res.json(response);
  } catch (err) {
    console.error('Failed to send email:', err);
    res.status(500).json({ error: 'Failed to send OTP email' });
  }
});

// Endpoint to verify OTP
app.post('/api/auth/verify-otp', async (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    return res.status(400).json({ error: 'Email and OTP are required' });
  }

  const stored = otpStore.get(email);
  if (!stored) {
    return res.status(400).json({ error: 'No OTP requested for this email' });
  }

  if (Date.now() > stored.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ error: 'OTP has expired' });
  }

  if (stored.otp !== otp) {
    return res.status(400).json({ error: 'Invalid OTP' });
  }

  // Clear OTP after successful verification
  otpStore.delete(email);
  
  // Issue JWT Cookie
  const user = await User.findOne({ email });
  if (!user) return res.status(404).json({ error: 'User not found' });

  const token = jwt.sign({ email: user.email, id: user._id, name: user.name }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { 
    httpOnly: true, 
    secure: IS_PROD, 
    sameSite: IS_PROD ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });

  res.json({ success: true, message: 'Login successful', user: { name: user.name, email: user.email } });
});

// Endpoint for Signup
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { name, email, pass } = req.body;
    if (!name || !email || !pass) return res.status(400).json({ error: 'All fields required' });
    
    // Server-side input validation (never trust the frontend alone)
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Name must be between 2 and 100 characters' });
    }
    if (typeof email !== 'string' || !email.includes('@') || email.length > 254) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    if (typeof pass !== 'string' || pass.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    if (pass.length > 128) {
      return res.status(400).json({ error: 'Password must be 128 characters or fewer' });
    }
    
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ error: 'Email already registered' });
    
    const salt = await bcrypt.genSalt(10);
    const hashedPass = await bcrypt.hash(pass, salt);
    
    const newUser = new User({ name, email, pass: hashedPass });
    await newUser.save();
    
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Server error during signup' });
  }
});

// Endpoint to Logout
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ success: true });
});

// JWT Verification Middleware
function verifyToken(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized: No token provided' });
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    
    // Ensure the user is only requesting their own data!
    if (req.params.email && req.params.email !== decoded.email) {
      return res.status(403).json({ error: 'Forbidden: Cannot access other users data' });
    }
    next();
  } catch (err) {
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}

// Database API Endpoints (Protected)
app.get('/api/db/userdata/:email', verifyToken, async (req, res) => {
  try {
    const data = await UserData.findOne({ email: req.params.email });
    res.json(data ? { portfolio: data.portfolio, logs: data.logs } : { portfolio: null, logs: [] });
  } catch (err) {
    res.status(500).json({ error: 'DB Error' });
  }
});

app.post('/api/db/userdata/:email', verifyToken, async (req, res) => {
  try {
    const { portfolio, logs } = req.body;
    const update = {};
    if (portfolio !== undefined) update.portfolio = portfolio;
    if (logs !== undefined) update.logs = logs;
    
    await UserData.findOneAndUpdate(
      { email: req.params.email },
      { $set: update },
      { upsert: true }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'DB Error' });
  }
});

// Helper: Fetch the server-verified live price for a symbol
async function fetchServerPrice(symbol) {
  // Try Yahoo Finance first (most reliable)
  try {
    const yahooSym = symbol.match(/^[A-Z]+$/) && !['AAPL','MSFT','GOOGL','AMZN','TSLA','NVDA','META','BRK'].includes(symbol)
      ? `${symbol}.NS` : symbol; // Indian stocks need .NS suffix
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(yahooSym)}?range=1d&interval=1d`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.ok) {
      const data = await res.json();
      const meta = data?.chart?.result?.[0]?.meta;
      const rawPrice = meta?.regularMarketPrice;
      if (rawPrice && rawPrice > 0) {
        // Convert USD to INR for global stocks
        const currency = meta?.currency;
        return currency === 'USD' ? rawPrice * cachedRate.rate : rawPrice;
      }
    }
  } catch (e) { /* fall through */ }

  // Fallback: Finnhub
  try {
    const finnSym = symbol.match(/^[A-Z]+$/) && !['AAPL','MSFT','GOOGL','AMZN','TSLA','NVDA','META','BRK'].includes(symbol)
      ? `${symbol}.NS` : symbol;
    const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(finnSym)}&token=${process.env.FINNHUB_API_KEY}`;
    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (data.c && data.c > 0) return data.c;
    }
  } catch (e) { /* fall through */ }

  return null; // Could not verify price
}

// Server-Side Trading Endpoint
app.post('/api/trade', verifyToken, async (req, res) => {
  try {
    const { action, symbol, qty, price, log } = req.body;
    const email = req.user.email;
    
    // Input validation
    if (!['buy', 'sell'].includes(action)) return res.status(400).json({ error: 'Invalid action' });
    if (!symbol || typeof symbol !== 'string' || symbol.length > 20) return res.status(400).json({ error: 'Invalid symbol' });
    if (!Number.isFinite(qty) || qty <= 0) return res.status(400).json({ error: 'Invalid quantity' });
    if (!Number.isFinite(price) || price <= 0) return res.status(400).json({ error: 'Invalid price' });
    
    // Server-side price verification: prevent fake prices from DevTools
    let verifiedPrice = price; // Default to client price
    const livePrice = await fetchServerPrice(symbol);
    if (livePrice) {
      const deviation = Math.abs(price - livePrice) / livePrice;
      if (deviation > 0.10) { // More than 10% off from live price = suspicious
        console.warn(`⚠️ Price manipulation attempt: ${email} sent ${price} for ${symbol}, live price is ${livePrice}`);
        verifiedPrice = livePrice; // Use the server-fetched price instead
      }
    }
    // If we can't fetch a live price (API down), accept the client price (graceful degradation)
    
    // Load userdata
    let data = await UserData.findOne({ email });
    if (!data) data = new UserData({ email, portfolio: { cash: 50000, holdings: {}, trades: [] }, logs: [] });
    if (!data.portfolio) data.portfolio = { cash: 50000, holdings: {}, trades: [] };
    
    const total = qty * verifiedPrice;
    
    // Server-Side Validation & Logic
    if (action === 'buy') {
      if (data.portfolio.cash < total) return res.status(400).json({ error: 'Insufficient funds' });
      data.portfolio.cash -= total;
      
      data.portfolio.holdings[symbol] = data.portfolio.holdings[symbol] || { qty: 0, avgPrice: 0 };
      const h = data.portfolio.holdings[symbol];
      h.avgPrice = (h.qty * h.avgPrice + qty * verifiedPrice) / (h.qty + qty);
      h.qty += qty;
    } else if (action === 'sell') {
      const h = data.portfolio.holdings[symbol];
      if (!h || h.qty < qty) return res.status(400).json({ error: 'Insufficient holdings' });
      h.qty -= qty;
      data.portfolio.cash += total;
      if (h.qty <= 0.0001) delete data.portfolio.holdings[symbol];
    }
    
    const tradeObj = { symbol, action, qty, price: verifiedPrice, time: new Date().toISOString() };
    data.portfolio.trades.unshift(tradeObj);
    
    if (log) data.logs.unshift(log);
    
    // Save modifications
    data.markModified('portfolio');
    data.markModified('logs');
    await data.save();
    
    res.json({ success: true, portfolio: data.portfolio, logs: data.logs });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server trade error' });
  }
});

// ── Live USD/INR Exchange Rate (cached, refreshed every 30 min) ──
const cachedRate = { rate: 83, updatedAt: 0 };
const RATE_CACHE_MS = 30 * 60 * 1000; // 30 minutes

async function refreshExchangeRate() {
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (res.ok) {
      const data = await res.json();
      if (data?.rates?.INR) {
        cachedRate.rate = data.rates.INR;
        cachedRate.updatedAt = Date.now();
        console.log(`💱 USD/INR rate updated: ₹${cachedRate.rate}`);
      }
    }
  } catch (e) {
    console.error('Exchange rate fetch failed, using cached:', cachedRate.rate);
  }
}

// Fetch rate on startup and refresh every 30 minutes
refreshExchangeRate();
setInterval(refreshExchangeRate, RATE_CACHE_MS);

app.get('/api/exchange-rate', (req, res) => {
  res.json({ rate: cachedRate.rate, updatedAt: cachedRate.updatedAt });
});

// External API Proxies
app.use('/api/finnhub', async (req, res) => {
  try {
    // Determine exact Finnhub endpoint requested
    const endpoint = req.path; // e.g. "/stock/symbol"
    const queryParams = new URLSearchParams(req.query).toString();
    const url = `https://finnhub.io/api/v1${endpoint}?${queryParams}&token=${process.env.FINNHUB_API_KEY}`;
    
    const response = await fetch(url);
    if (!response.ok) return res.status(response.status).json({ error: 'Finnhub API error' });
    
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch from Finnhub' });
  }
});

app.get('/api/yahoo/quote', async (req, res) => {
  try {
    const symbol = req.query.symbol;
    if (!symbol) return res.status(400).json({ error: 'Symbol required' });

    // Directly fetch from Yahoo Finance (bypassing CORS since we are on the server)
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1d&interval=1d`;
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' // Avoid being blocked
      }
    });
    
    if (!response.ok) return res.status(response.status).json({ error: 'Yahoo API error' });
    
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch from Yahoo Finance' });
  }
});

app.post('/api/ai/chat', async (req, res) => {
  try {
    if (!process.env.GROQ_API_KEY) {
      return res.status(400).json({ error: 'GROQ_API_KEY is not configured on the server.' });
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify(req.body) // Forward the body exactly as received
    });
    
    if (!response.ok) {
      const errorText = await response.text();
      return res.status(response.status).json({ error: errorText });
    }
    
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch from Groq AI' });
  }
});

// Start the server
app.listen(PORT, () => {
  console.log(`\n================================`);
  console.log(`🚀 INVESTIQ Backend Running!`);
  console.log(`👉 Access the app at: http://localhost:${PORT}`);
  console.log(`================================\n`);
});

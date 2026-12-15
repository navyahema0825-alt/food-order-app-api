# food-order-app-api

Express + MongoDB + Socket.io API for the Quickbites food delivery app (customer, delivery partner and admin roles).

## Run
```bash
npm install
cp .env.example .env   # fill in MONGO_URI, JWT_SECRET, CLIENT_URL, ...
npm run dev            # http://localhost:5000
npm run create-admin   # create your first admin account (prompts in the terminal)
```
Leave `MONGO_URI` empty in development to use a local dev database (auto-seeded with demo data).

## Test
With the API running: `node tests/e2e.js`

## Env
See `.env.example`: MONGO_URI, JWT_SECRET, CLIENT_URL, CLOUDINARY_*, RAZORPAY_KEY_ID/SECRET, GOOGLE_CLIENT_ID, SMTP_*, SEED_ON_START, DEMO_PAYMENTS.

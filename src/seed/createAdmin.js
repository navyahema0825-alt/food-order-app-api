// Creates (or promotes) an admin account. Run it yourself so the password never appears in code or chat:
//   npm run create-admin
// It uses MONGO_URI from server/.env, so it works against your Atlas database.
const readline = require('readline');
const mongoose = require('mongoose');
require('../config/env');
const env = require('../config/env');
const User = require('../models/User');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, res));

// Read a password without echoing it to the terminal
function askHidden(q) {
  return new Promise((res) => {
    process.stdout.write(q);
    const stdin = process.stdin;
    let buf = '';
    stdin.setRawMode && stdin.setRawMode(true);
    stdin.resume();
    const onData = (ch) => {
      for (const c of ch.toString('utf8')) {
        if (c === '\r' || c === '\n' || c === '\u0004') {
          stdin.setRawMode && stdin.setRawMode(false);
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          return res(buf);
        }
        if (c === '\u0003') process.exit(1);
        if (c === '\u007f') buf = buf.slice(0, -1);
        else buf += c;
      }
    };
    stdin.on('data', onData);
  });
}

(async () => {
  if (!env.mongoUri) throw new Error('MONGO_URI is not set in server/.env');
  const name = (await ask('Admin name: ')).trim();
  const email = (await ask('Admin email: ')).trim().toLowerCase();
  rl.close();
  const password = await askHidden('Password (min 6 chars, hidden): ');
  if (!name || !/^\S+@\S+\.\S+$/.test(email)) throw new Error('A name and a valid email are required');
  if (password.length < 6) throw new Error('Password must be at least 6 characters');

  await mongoose.connect(env.mongoUri);
  let user = await User.findOne({ email });
  if (user) {
    user.role = 'admin';
    user.password = password;
    user.name = name;
    await user.save();
    console.log(`Updated existing account ${email}: now an admin with the new password.`);
  } else {
    await User.create({ name, email, password, role: 'admin' });
    console.log(`Admin account created for ${email}.`);
  }
  await mongoose.disconnect();
  process.exit(0);
})().catch((e) => {
  console.error('Failed:', e.message);
  process.exit(1);
});

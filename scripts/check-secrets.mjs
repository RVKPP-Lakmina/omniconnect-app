// Fails the build if anything secret-shaped is in the shipped bundle or a VITE_ variable name is unsafe.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const bad = [];
const patterns = [
  [/EAA[A-Za-z0-9]{40,}/, 'Meta access token'],
  [/sb_secret_[A-Za-z0-9_-]+/, 'Supabase secret key'],
  [/service_role/i, 'service_role reference'],
  [/META_APP_SECRET|META_VERIFY_TOKEN|META_WA_SYSTEM_TOKEN/, 'server-only secret name'],
];

function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);

    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|html|map)$/.test(f)) {
      const txt = readFileSync(p, 'utf8');

      for (const [re, label] of patterns) if (re.test(txt)) bad.push(`${p}: ${label}`);
    }
  }
}

if (existsSync('dist')) walk('dist');

for (const f of ['.env.example']) {
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (/^VITE_.*(SECRET|TOKEN|SERVICE|PRIVATE)/i.test(line))
      bad.push(`${f}: unsafe VITE_ variable: ${line}`);
  }
}

if (bad.length) {
  console.error('SECRET CHECK FAILED\n' + bad.join('\n'));
  process.exit(1);
}

console.log('secret check passed (dist/ and .env.example are clean)');

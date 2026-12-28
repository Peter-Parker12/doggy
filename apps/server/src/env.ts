import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Settings (SMTP for the password-reset email, PUBLIC_URL, DATA_DIR) come from the repo's .env when there is one.
// Real environment variables win; in Docker, compose passes the same file in.
try { process.loadEnvFile(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env')); } catch { /* no .env file */ }

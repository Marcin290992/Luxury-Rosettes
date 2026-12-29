// A new password for the breeder's panel: `npm run panel:password`. It prints the password (for the breeder) and its hash (for Netlify). Nothing is saved.
import { randomInt } from 'node:crypto';
import { hashPassword } from '../netlify/lib/panel.ts';

const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // none that look alike
const group = () => Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const password = [group(), group(), group()].join('-');
console.log(`\nPassword, for the breeder:\n  ${password}\n\nPANEL_PASSWORD_HASH, for Netlify:\n  ${await hashPassword(password)}\n`);

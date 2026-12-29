// /api/panel-login: signing in to the breeder's panel. A function of its own, because Netlify counts the tries for it: 6 a minute from one address.
import { login } from '../lib/panel';

export default (req: Request) => login(req, process.env.PANEL_PASSWORD_HASH);
export const config = {
  path: '/api/panel-login',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 6 },
};

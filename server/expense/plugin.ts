/// <reference types="node" />
// Dev-server API behind /expense-tracker. It only exists in `npm run dev`
// (never in the built site), answers only this computer, and only for a
// signed-in admin.
//
//   GET  /api/expense/state             everything the page shows
//   POST /api/expense/scan              { from, to } as YYYY-MM-DD
//   PUT  /api/expense/sources/:address  SourceUpdate
//   POST /api/expense/reprocess         re-read downloaded statements
//   PUT  /api/expense/category          { key | merchant, category | null }
//   PUT  /api/expense/self-names        { names: string[] }
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { isCategory } from '../../src/expense/categories';
import type { SourceUpdate } from '../../src/expense/types';
import { ExpenseService } from './service';

type Env = Record<string, string | undefined>;

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJson<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > 64 * 1024) throw new Error('Request body too large');
    chunks.push(chunk as Buffer);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return (raw ? JSON.parse(raw) : {}) as T;
}

/** Checks the Firebase ID token the page sends, and that it belongs to the admin. */
function makeAdminCheck(env: Env) {
  const projectId = env.VITE_FIREBASE_PROJECT_ID;
  const admins = new Set(
    [env.VITE_ADMIN_UID, ...(env.EXPENSE_ADMIN_UIDS ?? '').split(',')]
      .map((s) => s?.trim())
      .filter(Boolean),
  );
  let verify: ((token: string) => Promise<{ uid: string }>) | null = null;

  return async (req: IncomingMessage) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) return false;
    if (!verify) {
      // Loaded on first use; checking a token needs only the project id.
      const { initializeApp, getApps } = await import('firebase-admin/app');
      const { getAuth } = await import('firebase-admin/auth');
      const app =
        getApps().find((a) => a.name === 'expense') ?? initializeApp({ projectId }, 'expense');
      verify = (t) => getAuth(app).verifyIdToken(t);
    }
    try {
      const { uid } = await verify(token);
      return admins.has(uid);
    } catch {
      return false;
    }
  };
}

export function expensePlugin(env: Env): Plugin {
  return {
    name: 'expense-tracker-api',
    apply: 'serve',
    configureServer(server) {
      const service = new ExpenseService(server.config.root, env);
      const isAdmin = makeAdminCheck(env);

      server.middlewares.use('/api/expense', async (req, res) => {
        try {
          if (!LOOPBACK.has(req.socket.remoteAddress ?? '')) {
            return send(res, 403, { error: 'The expense tracker only answers this computer.' });
          }
          if (!(await isAdmin(req))) {
            return send(res, 401, { error: 'Sign in as the admin to use the expense tracker.' });
          }

          const path = (req.url ?? '/').split('?')[0];
          if (req.method === 'GET' && path === '/state') {
            return send(res, 200, await service.state());
          }
          if (req.method === 'POST' && path === '/scan') {
            const { from, to } = await readJson<{ from?: string; to?: string }>(req);
            if (!from || !to || !ISO_DAY.test(from) || !ISO_DAY.test(to) || from > to) {
              return send(res, 400, { error: 'Pick a valid date range.' });
            }
            await service.scan(from, to);
            return send(res, 200, await service.state());
          }
          const source = path.match(/^\/sources\/([^/]+)$/);
          if (req.method === 'PUT' && source) {
            await service.updateSource(
              decodeURIComponent(source[1]).toLowerCase(),
              await readJson<SourceUpdate>(req),
            );
            return send(res, 200, await service.state());
          }
          if (req.method === 'PUT' && path === '/category') {
            const body = await readJson<{ key?: unknown; merchant?: unknown; category?: unknown }>(
              req,
            );
            const category = body.category === null ? null : body.category;
            if (category !== null && !isCategory(category)) {
              return send(res, 400, { error: 'Unknown category.' });
            }
            const key =
              typeof body.key === 'string' && /^[a-f0-9]{16}$/.test(body.key)
                ? body.key
                : undefined;
            const merchant =
              typeof body.merchant === 'string' && body.merchant.trim() ? body.merchant : undefined;
            if (!key && !merchant)
              return send(res, 400, { error: 'Say which transaction or payee.' });
            await service.setCategory({ key, merchant }, category);
            return send(res, 200, await service.state());
          }
          if (req.method === 'PUT' && path === '/self-names') {
            const { names } = await readJson<{ names?: unknown }>(req);
            if (!Array.isArray(names) || !names.every((n) => typeof n === 'string')) {
              return send(res, 400, { error: 'Send a list of names.' });
            }
            await service.setSelfNames(names);
            return send(res, 200, await service.state());
          }
          if (req.method === 'POST' && path === '/reprocess') {
            await service.reprocess();
            return send(res, 200, await service.state());
          }
          return send(res, 404, { error: 'Not found' });
        } catch (err) {
          const message = friendlyError(err);
          console.error('[expense]', message);
          send(res, 500, { error: message });
        }
      });
    },
  };
}

function friendlyError(err: unknown) {
  const e = err as { message?: string; responseText?: string; authenticationFailed?: boolean };
  const message = [e?.message, e?.responseText].filter(Boolean).join(': ') || String(err);
  if (e?.authenticationFailed || /AUTHENTICATIONFAILED|Invalid credentials/i.test(message)) {
    return 'Gmail refused the sign-in. Check GMAIL_USER and GMAIL_APP_PASSWORD in .env, then restart npm run dev.';
  }
  if (/ENOTFOUND|ETIMEDOUT|ECONNREFUSED/i.test(message)) {
    return 'Could not reach Gmail. Check the internet connection and try again.';
  }
  return message;
}

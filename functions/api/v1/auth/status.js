'use strict';

import { ERROR_CODES } from '../_contract.js';
import { error, methodNotAllowed, ok, requireDb, sameOrigin, serverError } from './_auth.js';

export async function onRequest({ request, env }) {
  if (request.method !== 'GET') return methodNotAllowed('GET');
  if (!sameOrigin(request)) return error(ERROR_CODES.FORBIDDEN, '只允许本站同源请求。', 403);
  try {
    const db = requireDb(env);
    const existing = await db.prepare('SELECT id FROM admin_users WHERE is_admin = 1 LIMIT 1').first();
    const hasBootstrapToken = typeof env?.ADMIN_BOOTSTRAP_TOKEN === 'string' && env.ADMIN_BOOTSTRAP_TOKEN.length > 0;
    const allowFirstRunSetup = !existing && env?.ALLOW_FIRST_RUN_SETUP === 'true' && !hasBootstrapToken;
    return ok({
      initialized: Boolean(existing),
      allowFirstRunSetup,
    });
  } catch (_) {
    return serverError();
  }
}

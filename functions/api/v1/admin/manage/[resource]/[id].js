'use strict';
import { ERROR_CODES } from '../../../_contract.js';
import { error } from '../../auth/_auth.js';
import { item } from '../_manage.js';
const resources = new Set(['pages', 'comments', 'assets', 'readers', 'projects']);
export async function onRequest({ request, env, params }) {
  const resource = params?.resource;
  if (!resources.has(resource)) return error(ERROR_CODES.NOT_FOUND, '资源不存在。', 404);
  return item(request, env, resource, params?.id);
}

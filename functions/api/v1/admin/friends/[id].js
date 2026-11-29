'use strict';
import { item } from '../_crud.js';
export async function onRequest({ request, env, params }) { return item(request, env, 'friends', params?.id); }

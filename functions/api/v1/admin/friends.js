'use strict';
import { collection } from './_crud.js';
export async function onRequest({ request, env }) { return collection(request, env, 'friends'); }

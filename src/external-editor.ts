// SPDX-License-Identifier: MPL-2.0
import type {ExternalEditorPort} from './types.ts';

const prefix = '/__twpe_yaml';
const reply = (status: number, value: unknown) =>
  new Response(JSON.stringify(value), {status, headers: {'content-type': 'application/json'}});

/**
 * Serves the companion's `/__twpe_yaml` API from functions a desktop application provides, so an Editor that is
 * not opened over HTTP can still edit in an external editor. Nothing is sent over the network.
 */
export function createExternalEditorFetch(port: ExternalEditorPort): typeof fetch {
  return async (input, options = {}) => {
    const route = String(input), method = options.method || 'GET';
    const id = route.startsWith(`${prefix}/sessions/`) ? decodeURIComponent(route.slice(`${prefix}/sessions/`.length)) : null;
    try {
      if (route === `${prefix}/config` && method === 'GET') {
        return reply(200, {token: '', ...await port.config()});
      }
      if (route === `${prefix}/sessions` && method === 'POST') return reply(201, await port.open(JSON.parse(String(options.body))));
      if (id && method === 'POST') return reply(200, await port.reopen(id));
      if (id && method === 'GET') return reply(200, await port.read(id));
      if (id && method === 'DELETE') return reply(200, await port.close(id));
      return reply(404, {error: 'This external editor request is not supported.', code: 'NOT_FOUND'});
    } catch (cause) {
      return reply(500, {error: cause instanceof Error ? cause.message : String(cause), code: 'EXTERNAL_EDITOR_FAILED'});
    }
  };
}

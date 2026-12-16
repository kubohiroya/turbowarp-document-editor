// SPDX-License-Identifier: MPL-2.0
/** The VSCode companion only serves the Editor over plain HTTP on a loopback address. */
const loopbackHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Whether the page can reach the companion's `/__twpe_yaml` API on its own origin.
 * A published Editor (for example on GitHub Pages) has no companion, so asking would only log a 404.
 */
export function canReachCompanion(location: {protocol: string; hostname: string}): boolean {
  return location.protocol === 'http:' && loopbackHosts.has(location.hostname);
}

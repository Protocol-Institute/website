// GET /.well-known/bdfx-host — PI's BDFX host metadata (contract bdfx-host/1). See functions/_shared/bdfx-host.js.
import { hostMetadata } from '../_shared/bdfx-host.js';

export function onRequestGet() {
  return new Response(JSON.stringify(hostMetadata()), { headers: {
    'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*',
  } });
}

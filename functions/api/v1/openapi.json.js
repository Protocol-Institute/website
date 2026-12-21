import { developerContract } from '../../_shared/developer-contract.js';

export function onRequestGet() {
  return Response.json(developerContract);
}

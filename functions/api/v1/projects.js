import { catalogList } from '../../_shared/public-catalog.js';
import { projectsQuery } from '../../_shared/catalog-queries.js';

export function onRequestGet(context) {
  return catalogList(context, 'projects', projectsQuery);
}

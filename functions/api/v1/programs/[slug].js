import { catalogDetail } from '../../../_shared/public-catalog.js';
import { programsQuery } from '../../../_shared/catalog-queries.js';

export function onRequestGet(context) {
  return catalogDetail(context, programsQuery + ' AND p.slug = ?');
}

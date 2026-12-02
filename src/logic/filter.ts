import { Filter } from "../types/filter";

const getFilterMergeKey = ({
  type, op = 'OR', context = 'include', precision = 'exact', label,
}: Filter) => `t:${type}-o:${op}-c:${context}-p:${precision}-l:${JSON.stringify(label)}`;

const omitBy = <K extends string | number | symbol, V>(object: Record<K, V>, fn: (arg: V) => boolean): Record<K, V> => Object.keys(object).reduce((acc, key) => {
  const value = object[key as K];
  if (!fn(value)) acc[key as K] = value;
  return acc;
}, {} as Record<K, V>);

/**
 * Optimize filters by merging filters of the same type with the same
 * context/precision and label where possible.
 */
export function optimizeFilters(filters: Filter[]): Filter[] {
  const groupingMap = filters.reduce((map, filter) => {
    const key = getFilterMergeKey(filter);
    const items = map.get(key) || [];
    map.set(key, items.concat([filter]));
    return map;
  }, new Map<string, Filter[]>());
  return [...groupingMap.entries()]
    .map(([, groupedFilters]) => {
      const {
        type, context, precision, op, label,
      } = groupedFilters[0];
      const query = groupedFilters
        .flatMap(({ q }) => (Array.isArray(q) ? q : [q]))
        .filter((value) => value != null);

      return omitBy({
        type,
        context,
        precision,
        op,
        label,
        q: query.length > 1 ? query : query[0],
      }, (value) => value == null) as Filter;
    });
}

/**
 * Merge filters with a rule that all single item (`q`) filters operator
 * is set to `AND`. Then the standard merge is applied.
 */
export function mergeFilters(filtersSets: Filter[][]): Filter[] {
  return optimizeFilters(filtersSets.flat().map((filter) => {
    const op = (Array.isArray(filter.q) && filter.q.length === 1) || !Array.isArray(filter.q)
      ? 'AND'
      : filter.op;
    return {
      ...filter,
      op,
    };
  }));
}

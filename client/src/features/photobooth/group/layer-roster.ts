/**
 * `roster` in the leader's order: the stacking order (back to front) in a shared scene, and the
 * left-to-right order of the slices in separate cells.
 *
 * `layerOrder` is `config.layerOrder`. Ids in it that are not in `roster` (people who left) are
 * ignored, and people in `roster` who are not in it (they joined later) go after the others, in
 * the order of `roster`. So an empty `layerOrder` gives `roster` itself, i.e. join order.
 */
export function layerRoster(roster: readonly number[], layerOrder: readonly number[]) {
  const here = new Set(roster)
  const known = layerOrder.filter((id) => here.has(id))
  const rest = roster.filter((id) => !known.includes(id))
  return [...known, ...rest]
}

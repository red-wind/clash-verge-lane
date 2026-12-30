export const resolveMenuOrder = <T extends { path: string }>(
  order: string[] | null | undefined,
  defaultOrder: string[],
  map: Map<string, T>,
) => {
  const seen = new Set<string>()
  const resolved: string[] = []

  if (Array.isArray(order)) {
    for (const path of order) {
      if (map.has(path) && !seen.has(path)) {
        resolved.push(path)
        seen.add(path)
      }
    }
  }

  for (const [index, path] of defaultOrder.entries()) {
    if (!seen.has(path)) {
      const after = index ? resolved.indexOf(defaultOrder[index - 1]) + 1 : 0
      resolved.splice(after, 0, path)
      seen.add(path)
    }
  }

  return resolved
}

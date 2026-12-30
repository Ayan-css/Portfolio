/** Resolve a path in public/ against wherever the site is served from. */
export const asset = (path: string) =>
  path.startsWith('/') ? `${import.meta.env.BASE_URL}${path.slice(1)}` : path

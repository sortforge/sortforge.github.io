import { getCollection } from 'astro:content'
export const essays = async () =>
  (await getCollection('essays', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.order - a.data.order,
  )

export function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

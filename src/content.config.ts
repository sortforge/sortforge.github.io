import { defineCollection } from 'astro:content'
import { z } from 'astro/zod'
import { glob } from 'astro/loaders'

const essays = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/essays' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    format: z.enum(['Explorations', 'Research', 'Engineering']).default('Research'),
    author: z.string().default('SortForge'),
    revision: z.string().optional(),
    category: z.string(),
    artwork: z.enum(['weave', 'vector', 'bits', 'arches', 'registers']),
    order: z.number(),
    draft: z.boolean().default(false),
  }),
})
export const collections = { essays }

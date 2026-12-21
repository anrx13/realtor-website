import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const communities = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/communities' }),
  schema: z.object({
    name: z.string(),
    city: z.string(),
    /**
     * MLS® community names (DDF SubdivisionName) to show listings for, when they differ from `name`,
     * e.g. Kensington → ["Hillhurst", "West Hillhurst"]. Ignored for towns (where name = city).
     */
    ddfCommunities: z.array(z.string()).optional(),
    /** Grouping on the hub page, e.g. "Calgary – Inner City", "Surrounding Towns" */
    region: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string().max(170),
    summary: z.string(),
    /** Placeholder market snapshot. Update with current numbers. */
    priceRange: z.string().optional(),
    homeTypes: z.array(z.string()).default([]),
    highlights: z.array(z.string()).default([]),
    schools: z.array(z.string()).default([]),
    faq: z.array(z.object({ q: z.string(), a: z.string() })).default([]),
    featured: z.boolean().default(false),
    order: z.number().default(100),
  }),
});

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string().max(170),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(z.string()).default([]),
    relatedCommunities: z.array(z.string()).default([]),
  }),
});

export const collections = { communities, blog };

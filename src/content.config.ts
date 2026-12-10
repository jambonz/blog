import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  // Each post is a folder under src/content/blog/<slug>/index.md so its images
  // can be co-located and bundled/optimized by Astro. The folder name becomes
  // the slug (route: /blog/<slug>/). Flat <slug>.md files also work.
  // Ignore anything whose file or folder name starts with `_` (scratch/work).
  loader: glob({ pattern: ['**/*.{md,mdx}', '!**/_*', '!**/_*/**'], base: './src/content/blog' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // Shown under the title on the post page only (not in <meta> or the listing).
      subtitle: z.string().optional(),
      date: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      description: z.string().optional(),
      author: z.string().default('jambonz'),
      tags: z.array(z.string()).default([]),
      // Co-located cover image (./cover.png) optimized by Astro, or a remote URL.
      coverImage: image().optional(),
      // Social card override: a file in public/, e.g. 'og-benchmark.jpg'. Use
      // when the card should differ from coverImage (or there is no cover).
      ogImage: z.string().optional(),
      // Original Hashnode URL — emitted as <link rel="canonical"> to preserve SEO.
      canonicalUrl: z.string().url().optional(),
      draft: z.boolean().default(false),
      // Optional Q&A. Rendered as a visible "FAQ" section AND emitted as
      // FAQPage JSON-LD (visible content is required for the structured data).
      faq: z
        .array(z.object({ question: z.string(), answer: z.string() }))
        .optional(),
      // Optional white-paper download. Renders a styled DownloadCard at the top
      // and bottom of the post. `file` is a path under public/ (e.g. a PDF that
      // keeps a stable, unhashed URL); `cover` is a co-located image.
      whitepaper: z
        .object({
          title: z.string(),
          file: z.string(), // e.g. "/whitepapers/name.pdf" (lives in public/)
          description: z.string().optional(),
          pages: z.number().optional(),
          cover: image().optional(),
        })
        .optional(),
    }),
});

export const collections = { blog };

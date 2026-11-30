import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const sourceLinkSchema = z.object({
  label: z.string(),
  url: z.url(),
  kind: z.enum(['readme', 'code', 'test', 'docs']),
});

const benchmarkSchema = z.object({
  label: z.string(),
  value: z.string(),
  backend: z.string(),
  hardware: z.string(),
  workload: z.string(),
  sourceNote: z.string(),
});

const galleryItemSchema = z.object({
  src: z.string(),
  width: z.number().int(),
  height: z.number().int(),
  label: z.string(),
  alt: z.string(),
  caption: z.string(),
});

const projectSchema = z.object({
  slug: z.string(),
  title: z.string(),
  order: z.number().int(),
  featured: z.boolean(),
  archived: z.boolean(),
  forked: z.boolean(),
  upstreamCredit: z.string().optional(),
  license: z.string(),
  primaryLanguage: z.string(),
  repoName: z.string(),
  repoUrl: z.url(),
  defaultBranch: z.string(),
  commitSha: z.string(),
  updatedAt: z.string().default('2026-11-30'),
  blueprintOnly: z.boolean().default(false),
  demo: z
    .object({
      url: z.url(),
      label: z.string(),
      credentialsNote: z.string().optional(),
      verifiedAt: z.string(),
    })
    .optional(),
  categories: z.array(
    z.enum([
      'Real-Time Systems',
      'IPC & Data',
      'Vectorized Compute',
      'NLP & Security',
      'Full-Stack Apps',
      'Client & Commercial',
      'Architecture Blueprint',
    ]),
  ),
  summary: z.string().min(20),
  problem: z.string().min(30),
  contribution: z.string().min(30),
  architecture: z.string().min(40),
  howItWorks: z.array(z.string()).min(3),
  whatItDoes: z.array(z.string()).min(2),
  whatItDoesNotDo: z.array(z.string()).min(2),
  verificationSummary: z.string().min(20),
  tradeoff: z.string().min(30),
  skillsDemonstrated: z.array(z.string()).min(3),
  sourceLinks: z.array(sourceLinkSchema).min(2),
  benchmarks: z.array(benchmarkSchema).default([]),
  video: z
    .object({
      mp4: z.string(),
      webm: z.string(),
      vtt: z.string(),
      poster: z.string(),
      durationLabel: z.string(),
      caption: z.string(),
    })
    .optional(),
  visual: z.object({
    kind: z.enum(['screenshot', 'diagram']),
    diagramType: z
      .enum([
        'algostack',
        'nexus-data-path',
        'vectorsweep-grid',
        'sentitrade-pipeline',
        'sentinelvault-matrix',
        'job-automator-blueprint',
      ])
      .optional(),
    src: z.string().optional(),
    width: z.number().int().optional(),
    height: z.number().int().optional(),
    alt: z.string(),
    caption: z.string(),
    simulated: z.boolean().default(false),
  }),
  gallery: z.array(galleryItemSchema).default([]),
  assetCredit: z.string(),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.json', base: './src/content/projects' }),
  schema: projectSchema,
});

export const collections = { projects };
export type ProjectEntry = z.infer<typeof projectSchema>;

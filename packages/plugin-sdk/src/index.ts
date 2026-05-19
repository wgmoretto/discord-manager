import { z } from 'zod';

/**
 * Placeholder plugin contract. Real lifecycle/permissions/sandbox land in WGM-17.
 * Kept minimal here so the scaffold compiles end-to-end and downstream packages
 * can import a stable type-shape.
 */
export const PluginManifestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+/, 'semver'),
  description: z.string().optional(),
});

export type PluginManifest = z.infer<typeof PluginManifestSchema>;

export const SDK_VERSION = '0.0.0' as const;

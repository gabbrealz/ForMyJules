import { z } from 'zod';

// 'photobooth-bg' = a custom photobooth backdrop. It has a label, stays out of the gallery listing, and
// its kind is fixed: nothing can be changed into or out of it.
export const PHOTO_KINDS = ['photo', 'photobooth' , 'graphic', 'sticker', 'photobooth-bg'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export const DEFAULT_PAGE_SIZE = 40;
export const MAX_PAGE_SIZE = 100;

// What crypto.randomUUID() produces. Lowercase only: Cloudinary public IDs are case-sensitive.
const PHOTO_ID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const dimension = z.int().min(1).max(50_000);

export const MAX_LABEL_LENGTH = 40;
const labelSchema = z.string().trim().min(1).max(MAX_LABEL_LENGTH);

// ThumbHash is ~25-35 bytes, sent as standard base64 (what btoa produces).
const thumbhashSchema = z
  .string()
  .min(8)
  .max(120)
  .regex(/^[A-Za-z0-9+/]+={0,2}$/, 'thumbhash must be base64');

// POST /api/photos body.
// Not accepted from the client: fullFormat, fullBytes, thumbBytes. The server reads those from
// Cloudinary. zod strips unknown keys, so sending them anyway is harmless.
export const createPhotoSchema = z
  .object({
  id: z.string().regex(PHOTO_ID_REGEX, 'Invalid photo id'), // the id returned by /uploads/sign
  kind: z.enum(PHOTO_KINDS).optional(), // defaults to "photo"
  label: labelSchema.optional(), // required for a background, optional for a sticker, ignored otherwise
  w: dimension, // stored dimensions, orientation applied
  h: dimension,
  origW: dimension,
  origH: dimension,
  thumbhash: thumbhashSchema,
  hasAlpha: z.boolean(),
  compressed: z.boolean(),
  origBytes: z.int().min(1).max(2 * 1024 ** 3),
  takenAt: z.iso
    .datetime({ offset: true })
    .nullish()
    .transform((value) => (value ? new Date(value) : undefined)),
  })
  .superRefine((value, ctx) => {
    if (value.kind === 'sticker' && !value.hasAlpha) {
      ctx.addIssue({ code: 'custom', path: ['hasAlpha'], message: 'A sticker needs transparency' });
    }
    if (value.kind !== 'photobooth-bg') return;
    if (!value.label) {
      ctx.addIssue({ code: 'custom', path: ['label'], message: 'A background needs a label' });
    }
    if (value.hasAlpha) {
      ctx.addIssue({ code: 'custom', path: ['hasAlpha'], message: "A background can't be transparent" });
    }
  });

// GET /api/photos query string.
export const listPhotosQuerySchema = z.object({
  cursor: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid cursor').optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  kind: z.enum(PHOTO_KINDS).optional(),
});

// PATCH/DELETE /api/photos/:id
export const photoIdParamSchema = z.object({
  id: z.string().regex(PHOTO_ID_REGEX, 'Invalid photo id'),
});

// PATCH /api/photos/:id body. Only metadata the user can meaningfully change; dimensions,
// thumbhash and sizes describe the stored files, so they are not editable.
// takenAt: an ISO date sets it, null clears it, leaving it out keeps it as is.
// label: backgrounds only.
export const updatePhotoSchema = z
  .object({
    kind: z.enum(PHOTO_KINDS).exclude(['photobooth-bg']).optional(),
    label: labelSchema.optional(),
    takenAt: z.iso
      .datetime({ offset: true })
      .nullable()
      .optional()
      .transform((value) => (typeof value === 'string' ? new Date(value) : value)),
  })
  .refine((value) => value.kind !== undefined || value.takenAt !== undefined || value.label !== undefined, {
    message: 'Provide at least one field to change: kind, label or takenAt',
  })
  .refine((value) => value.kind === undefined || value.label === undefined, {
    message: "kind and label can't be changed together",
  });

export type CreatePhotoInput = z.infer<typeof createPhotoSchema>;
export type ListPhotosQuery = z.infer<typeof listPhotosQuerySchema>;
export type UpdatePhotoInput = z.infer<typeof updatePhotoSchema>;

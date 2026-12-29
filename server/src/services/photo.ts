import { Types } from 'mongoose';
import { FULL_FORMATS, Photo, type FullFormat, type IPhoto } from '../models/photo';
import type { PublicUser } from '../models/user';
import { VARIANTS, cloudinary, publicIdFor, signedUrl } from '../utils/cloudinary';
import type { CreatePhotoInput, ListPhotosQuery, UpdatePhotoInput } from '../validators/photo';
import * as storageService from './storage';

const isDuplicateKeyError = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;

// What the API returns. Signed URLs are built here, per response; they are never stored.
export type PhotoDto = Pick<IPhoto, 'kind' | 'w' | 'h' | 'thumbhash' | 'hasAlpha' | 'createdAt'> & {
  id: string;
  label: string | null; // backgrounds and named stickers
  takenAt: Date | null;
  canEdit: boolean; // whether the requesting user may edit/delete this photo (drives the UI buttons)
  thumbUrl: string;
  fullUrl: string;
};

type PhotoLike = Pick<
  IPhoto,
  'photoId' | 'kind' | 'label' | 'w' | 'h' | 'thumbhash' | 'hasAlpha' | 'takenAt' | 'createdAt'
>;

// Permissions: admins and partners can upload, edit and delete ANY photo; guests are view-only.
// The write routes enforce this with requireContributor; this only drives the `canEdit` flag.
type Actor = Pick<PublicUser, 'role'>;

const canModify = (actor: Actor): boolean => actor.role === 'admin' || actor.role === 'partner';

function toPhotoDto(photo: PhotoLike, canEdit: boolean): PhotoDto {
  return {
    id: photo.photoId,
    kind: photo.kind,
    label: photo.label ?? null,
    w: photo.w,
    h: photo.h,
    thumbhash: photo.thumbhash,
    hasAlpha: photo.hasAlpha,
    takenAt: photo.takenAt ?? null,
    createdAt: photo.createdAt,
    canEdit,
    thumbUrl: signedUrl(photo.photoId, 'thumb'),
    fullUrl: signedUrl(photo.photoId, 'full'),
  };
}

// What a listing without a kind returns. Backgrounds, stickers and graphics have to be asked for.
const GALLERY_KINDS: IPhoto['kind'][] = ['photo', 'photobooth'];

/** One page, newest first. Cursor = _id of the last item of the previous page. */
export async function listPhotos({ cursor, limit, kind }: ListPhotosQuery, actor: Actor) {
  const docs = await Photo.find({
    ...(cursor ? { _id: { $lt: new Types.ObjectId(cursor) } } : {}),
    kind: kind ?? { $in: GALLERY_KINDS },
    retiredAt: null, // also matches documents without the field
  })
    .select('photoId kind label w h thumbhash hasAlpha takenAt createdAt')
    .sort({ _id: -1 })
    .limit(limit + 1) // one extra row tells us whether another page exists
    .lean();

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const last = page[page.length - 1];

  const canEdit = canModify(actor);

  return {
    photos: page.map((doc) => toPhotoDto(doc, canEdit)),
    nextCursor: hasMore && last ? last._id.toString() : null,
  };
}

// --- saving metadata ---------------------------------------------------------------------

type CloudinaryResource = { public_id: string; format?: string; bytes?: number };

type Failure =
  | { ok: false; reason: 'already_saved' | 'assets_missing' }
  | { ok: false; reason: 'invalid_assets'; message: string };

export type CreatePhotoResult = { ok: true; photo: PhotoDto } | Failure;

const toFullFormat = (format: string | undefined): FullFormat | undefined => {
  const normalized = format === 'jpg' ? 'jpeg' : format; // Cloudinary reports JPEG as "jpg"
  return FULL_FORMATS.find((allowed) => allowed === normalized);
};

/**
 * Asks Cloudinary (Admin API, one call, no credits) what actually landed under this id.
 * That proves both uploads finished, and gives us the real sizes and format rather than
 * trusting numbers sent by the browser.
 */
async function inspectAssets(
  id: string,
): Promise<Failure | { ok: true; fullFormat: FullFormat; fullBytes: number; thumbBytes: number }> {
  const fullId = publicIdFor(id, 'full');
  const thumbId = publicIdFor(id, 'thumb');

  const result = (await cloudinary.api.resources_by_ids([fullId, thumbId], {
    resource_type: 'image',
    type: 'authenticated',
  })) as { resources?: CloudinaryResource[] };

  const resources = result.resources ?? [];
  const full = resources.find((r) => r.public_id === fullId);
  const thumb = resources.find((r) => r.public_id === thumbId);

  if (!full || !thumb) return { ok: false, reason: 'assets_missing' };

  const fullFormat = toFullFormat(full.format);
  if (!fullFormat) {
    return {
      ok: false,
      reason: 'invalid_assets',
      message: `Unsupported image format: ${full.format ?? 'unknown'}. Allowed: JPEG, PNG, WebP, GIF.`,
    };
  }
  if (thumb.format !== 'webp') {
    return { ok: false, reason: 'invalid_assets', message: 'The thumbnail must be a WebP image.' };
  }
  if (typeof full.bytes !== 'number' || typeof thumb.bytes !== 'number') {
    throw new Error('Cloudinary did not report asset sizes');
  }

  return { ok: true, fullFormat, fullBytes: full.bytes, thumbBytes: thumb.bytes };
}

/**
 * Saves metadata for an upload that has already finished. Call only after BOTH files are on
 * Cloudinary; this verifies that before writing anything.
 */
export async function createPhoto(ownerId: string, input: CreatePhotoInput): Promise<CreatePhotoResult> {
  const assets = await inspectAssets(input.id);
  if (!assets.ok) return assets;

  // Plan section 2: compressed output is always lossy WebP.
  if (input.compressed && assets.fullFormat !== 'webp') {
    return {
      ok: false,
      reason: 'invalid_assets',
      message: `Marked as compressed, but the stored file is ${assets.fullFormat}, not WebP.`,
    };
  }

  try {
    const photo = await Photo.create({
      photoId: input.id,
      owner: new Types.ObjectId(ownerId),
      kind: input.kind ?? 'photo',
      label: input.kind === 'photobooth-bg' || input.kind === 'sticker' ? input.label : undefined,
      w: input.w,
      h: input.h,
      origW: input.origW,
      origH: input.origH,
      thumbhash: input.thumbhash,
      hasAlpha: input.hasAlpha,
      compressed: input.compressed,
      fullFormat: assets.fullFormat,
      origBytes: input.origBytes,
      fullBytes: assets.fullBytes,
      thumbBytes: assets.thumbBytes,
      takenAt: input.takenAt,
    });

    storageService.recordUpload(assets.fullBytes + assets.thumbBytes);
    // Only admins and partners can reach this route, and both can edit photos.
    return { ok: true, photo: toPhotoDto(photo, true) };
  } catch (err) {
    if (isDuplicateKeyError(err)) return { ok: false, reason: 'already_saved' };

    // Plan section 4: if the insert fails, log the public IDs so they can be cleaned up.
    console.error(
      'Photo insert failed; these Cloudinary assets are orphaned:',
      publicIdFor(input.id, 'full'),
      publicIdFor(input.id, 'thumb'),
      err,
    );
    throw err;
  }
}

// --- editing and deleting ----------------------------------------------------------------

// Who may call these is decided by the routes (requireContributor: admin or partner, any photo).
type NotFound = { ok: false; reason: 'not_found' };

export type UpdatePhotoResult =
  | { ok: true; photo: PhotoDto }
  | NotFound
  | { ok: false; reason: 'invalid_change' };
export type DeletePhotoResult = { ok: true } | NotFound;

/**
 * Changes kind, label and/or takenAt (a null takenAt clears it). Only a background can be relabelled,
 * a background's kind is fixed, and only a transparent image can become a sticker.
 */
export async function updatePhoto(photoId: string, input: UpdatePhotoInput): Promise<UpdatePhotoResult> {
  const $set: { kind?: IPhoto['kind']; label?: string; takenAt?: Date } = {};
  if (input.kind !== undefined) $set.kind = input.kind;
  if (input.label !== undefined) $set.label = input.label;
  if (input.takenAt instanceof Date) $set.takenAt = input.takenAt;

  const update = {
    ...(Object.keys($set).length > 0 ? { $set } : {}),
    ...(input.takenAt === null ? { $unset: { takenAt: 1 as const } } : {}),
  };

  // The rule is part of the query, so the check and the write happen in one step.
  const rule =
    input.label !== undefined
      ? { kind: 'photobooth-bg' as const }
      : input.kind !== undefined
        ? {
            kind: { $ne: 'photobooth-bg' as const },
            ...(input.kind === 'sticker' ? { hasAlpha: true } : {}),
          }
        : {};

  // A retired sticker can't be edited.
  const doc = await Photo.findOneAndUpdate({ photoId, retiredAt: null, ...rule }, update, {
    new: true,
    runValidators: true,
  }).lean();

  if (!doc) {
    const exists = await Photo.exists({ photoId });
    return { ok: false, reason: exists ? 'invalid_change' : 'not_found' };
  }
  return { ok: true, photo: toPhotoDto(doc, true) }; // only contributors reach this
}

/**
 * Whether a saved scrapbook page uses this sticker. Pages aren't saved on the server yet, so nothing
 * does. The scrapbook's page storage fills this in.
 */
export async function isStickerInUse(_photoId: string): Promise<boolean> {
  return false;
}

/**
 * For the scrapbook: call after a page save or delete with the stickers it dropped. Removes each
 * retired one that no page uses any more.
 */
export async function releaseStickers(photoIds: string[]): Promise<void> {
  for (const photoId of new Set(photoIds)) {
    if (!(await isStickerInUse(photoId))) await removePhoto(photoId, true);
  }
}

/** A sticker in use is only retired (hidden, files kept). Everything else is removed. */
export async function deletePhoto(photoId: string): Promise<DeletePhotoResult> {
  if (await isStickerInUse(photoId)) {
    const { matchedCount } = await Photo.updateOne(
      { photoId, kind: 'sticker', retiredAt: null },
      { $set: { retiredAt: new Date() } },
    );
    return matchedCount ? { ok: true } : { ok: false, reason: 'not_found' };
  }

  return (await removePhoto(photoId)) ? { ok: true } : { ok: false, reason: 'not_found' };
}

/**
 * Deletes the photo's record, then its two Cloudinary assets. Returns false if there was no record.
 *
 * The database row goes first because it is what the app lists: once it is gone the photo is gone
 * for everyone. If the Cloudinary cleanup then fails, the delete still succeeds for the user and
 * the orphaned public IDs are logged, the same way a failed insert is handled.
 */
async function removePhoto(photoId: string, retiredStickerOnly = false): Promise<boolean> {
  const doc = await Photo.findOneAndDelete({
    photoId,
    ...(retiredStickerOnly ? { kind: 'sticker' as const, retiredAt: { $ne: null } } : {}),
  }).lean();
  if (!doc) return false;

  const publicIds = VARIANTS.map((variant) => publicIdFor(photoId, variant));

  try {
    // Cloudinary reports per-asset results ({ deleted: { [publicId]: 'deleted' | 'not_found' | ... } })
    // instead of throwing when one asset can't be removed, so the result has to be checked.
    const result = (await cloudinary.api.delete_resources(publicIds, {
      resource_type: 'image',
      type: 'authenticated',
      invalidate: true, // purge CDN copies too
    })) as { deleted?: Record<string, string> };

    // "not_found" is fine: the asset is already gone, which is the outcome we wanted.
    const failed = publicIds.filter((id) => {
      const status = result.deleted?.[id];
      return status !== 'deleted' && status !== 'not_found';
    });
    if (failed.length > 0) {
      console.error(
        'Photo deleted from the database, but these Cloudinary assets were not removed; delete them manually:',
        ...failed,
        result.deleted,
      );
    } else {
      storageService.recordDeletion(doc.fullBytes + doc.thumbBytes);
    }
  } catch (err) {
    console.error(
      'Photo deleted from the database, but removing these Cloudinary assets failed; delete them manually:',
      ...publicIds,
      err,
    );
  }

  return true;
}

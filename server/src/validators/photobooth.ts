import { z } from 'zod';
import { config } from '../config';
import { ANCHOR_REGEX, unit } from './live-cursor';
import {
  BOOTH_FILTER_IDS,
  BOOTH_INTERVAL_IDS,
  BOOTH_LAYOUT_IDS,
  BOOTH_MAX_SDP_CHARS,
  BOOTH_MAX_SHOTS,
  BOOTH_MAX_MEMBERS,
} from '../sockets/photobooth.constants';

// Message ids are socket connection ids: positive integers.
const memberId = z.int().min(1);
const shotIndex = z.int().min(0).max(BOOTH_MAX_SHOTS - 1);

// Lowercase hex, so it compares cleanly with <input type="color"> values on the client.
const hexColor = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, 'Invalid colour')
  .transform((value) => value.toLowerCase());

// The backdrop behind everyone's cutout. The leader's choice is shown on every screen, and an
// image address ends up in each client's canvas and CSS, so it is checked closely: a bundled
// image of the app ('local') or one of this app's own Cloudinary uploads ('cloud'), and never a
// character that could close a CSS url(...) or smuggle in other styles.
const backdropText = z.string().min(1).max(64);
const localImageUrl = z.string().regex(/^\/images\/photobooth\/[A-Za-z0-9._-]{1,100}$/, 'Invalid image');
// The start of every signed URL this server hands out (see utils/cloudinary).
const CLOUD_IMAGE_PREFIX = `https://res.cloudinary.com/${config.cloudinary.cloudName}/image/authenticated/`;
const cloudImageUrl = z
  .string()
  .max(2048)
  .refine((url) => {
    if (!url.startsWith(CLOUD_IMAGE_PREFIX)) return false;
    const path = url.slice(CLOUD_IMAGE_PREFIX.length);
    // No '..' or '%', which could climb out of the prefix.
    return /^[A-Za-z0-9._~/?=&-]+$/.test(path) && !path.includes('..');
  }, 'Invalid image');

// Unknown keys are stripped, so an 'origin' choice can't carry a colour or an image along.
const backgroundModeSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('origin'), id: backdropText, label: backdropText }),
  z.object({ mode: z.literal('color'), id: backdropText, label: backdropText, color: hexColor }),
  z.object({ mode: z.literal('local'), id: backdropText, label: backdropText, imageUrl: localImageUrl }),
  z.object({ mode: z.literal('cloud'), id: backdropText, label: backdropText, imageUrl: cloudImageUrl }),
]);

// A sticker's image follows the same rules as a backdrop's. Sizes allow a little more than the
// client's editor does.
const stickerRef = { id: z.string().regex(/^[a-z0-9-]{1,40}$/), stickerId: z.string().min(1).max(64) };
const stickerPosition = {
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0.05).max(1),
  rotation: z.number().min(-360).max(360),
};
const stickerShape = { ...stickerRef, ...stickerPosition, aspect: z.number().min(0.05).max(20) };
const stickerSchema = z.discriminatedUnion('source', [
  z.object({
    ...stickerShape,
    source: z.literal('local'),
    imageUrl: z.string().regex(/^\/images\/stickers\/[A-Za-z0-9._-]{1,100}$/, 'Invalid image'),
  }),
  z.object({ ...stickerShape, source: z.literal('cloud'), imageUrl: cloudImageUrl }),
]);
const stickerPatchSchema = z
  .object(stickerPosition)
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Empty patch' });

// Every field is optional; at least one must be present. Unknown keys are stripped.
const configPatchSchema = z
  .object({
    layoutId: z.enum(BOOTH_LAYOUT_IDS).optional(),
    scene: z.enum(['one-scene', 'separate-cells']).optional(),
    layerOrder: z.array(memberId).max(BOOTH_MAX_MEMBERS).optional(),
    intervalId: z.enum(BOOTH_INTERVAL_IDS).optional(),
    backgroundMode: backgroundModeSchema.optional(),
    filterId: z.enum(BOOTH_FILTER_IDS).optional(),
    frameColor: hexColor.optional(),
  })
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Empty patch' });

// Where the leader's pointer is: the live-cursor feature's position (fractions of an anchor's box,
// plus fractions of the page as a fallback).
const cursorPosSchema = z.union([
  z.object({ a: z.string().regex(ANCHOR_REGEX), x: unit, y: unit, fx: unit, fy: unit }),
  z.object({ a: z.null(), fx: unit, fy: unit }),
]);

const rtcSignalSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('description'),
    type: z.enum(['offer', 'answer', 'pranswer', 'rollback']),
    sdp: z.string().max(BOOTH_MAX_SDP_CHARS).optional(), // a rollback has no SDP
  }),
  z.object({
    kind: z.literal('candidate'),
    candidate: z.string().max(512), // '' marks the end of candidates
    sdpMid: z.string().max(64).nullish(),
    sdpMLineIndex: z.int().min(0).max(255).nullish(),
    usernameFragment: z.string().max(64).nullish(),
  }),
]);

// The `f` envelope field is stripped.
export const boothMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('join') }),
  z.object({ t: z.literal('leave') }),
  z.object({ t: z.literal('sync'), c: z.number().finite() }),
  z.object({ t: z.literal('ready'), ready: z.boolean() }),
  z.object({ t: z.literal('begin') }),
  z.object({ t: z.literal('cursor'), pos: cursorPosSchema }),
  z.object({ t: z.literal('cursor-leave') }),
  z.object({ t: z.literal('config'), patch: configPatchSchema }),
  z.object({ t: z.literal('sticker-add'), sticker: stickerSchema }),
  z.object({ t: z.literal('sticker-update'), id: stickerRef.id, patch: stickerPatchSchema }),
  z.object({ t: z.literal('sticker-remove'), id: stickerRef.id }),
  z.object({ t: z.literal('sticker-front'), id: stickerRef.id }),
  z.object({
    t: z.literal('go'),
    step: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  }),
  z.object({ t: z.literal('start') }),
  z.object({ t: z.literal('stop') }),
  z.object({ t: z.literal('continue') }),
  z.object({ t: z.literal('retake') }),
  z.object({ t: z.literal('new-round') }),
  z.object({ t: z.literal('still-ack'), from: memberId, shot: shotIndex }),
  z.object({ t: z.literal('final-get'), id: z.int().min(1) }),
  z.object({ t: z.literal('save-claim') }),
  z.object({ t: z.literal('save-done') }),
  z.object({ t: z.literal('save-fail') }),
  z.object({ t: z.literal('rtc'), to: memberId, signal: rtcSignalSchema }),
]);

// Headers of binary frames (the `f` field is stripped here too).
export const boothBinaryHeaderSchema = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('still'),
    shot: shotIndex,
    mime: z.enum(['image/png', 'image/webp']),
  }),
  z.object({
    t: z.literal('final'),
    mime: z.enum(['image/png', 'image/webp', 'image/jpeg']),
  }),
]);

export type BoothMessage = z.infer<typeof boothMessageSchema>;
export type BoothBinaryHeader = z.infer<typeof boothBinaryHeaderSchema>;
export type BoothStickerPatchInput = z.infer<typeof stickerPatchSchema>;
export type BoothConfigPatchInput = z.infer<typeof configPatchSchema>;

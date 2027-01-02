// Pure types for the multiplayer photobooth wire protocol. No imports, so this file can be
// copied as-is into the client (e.g. client/src/features/photobooth/session/types.ts).
//
// Text messages are JSON objects: { f: 'booth', t: <type>, ... }.
// Binary frames (stills and the final image) are [u16 header length][JSON header][image bytes],
// where the JSON header is { f: 'booth', t: 'still' | 'final', ... } (see sockets/binary.ts).
//
// The server owns the session. It broadcasts the FULL state (`state`) to every member on every
// change; clients never patch it, they only send requests and render what comes back.

export type BoothScene = 'one-scene' | 'separate-cells';

/** Mirrors the stepper: 1 layout, 2 experience, 3 photos, 4 frame. */
export type BoothStep = 1 | 2 | 3 | 4;

/**
 * 'lobby': people are joining and nothing can be configured yet. The group moves into 'flow' (the
 * four steps) once at least 2 people are present and all are ready. Late joiners after that go
 * straight into the flow. The session returns to 'lobby' only when everyone has left.
 */
export type BoothPhase = 'lobby' | 'flow';

export type BoothRole = 'admin' | 'partner' | 'guest';

export type BoothImageMime = 'image/png' | 'image/webp' | 'image/jpeg';

export interface PhotoBackgroundMode {
  id: string;
  mode: 'origin' | 'color' | 'local' | 'cloud';
  label: string;
  imageUrl?: string;
  color?: string;
}

export interface BoothConfig {
  /** Layout id from the client's LAYOUTS. Null until the leader picks one. */
  layoutId: string | null;
  scene: BoothScene;
  /**
   * Member ids in the leader's order: back to front in a shared scene, left to right in separate
   * cells. Anyone missing from it (joined later) goes after the others, in join order, so an
   * empty list means plain join order. Anyone active may change it before the countdown starts.
   */
  layerOrder: number[];
  /** Interval id from the client's INTERVALS ('three' | 'five' | 'seven' | 'nine'). */
  intervalId: string;
  /**
   * What goes behind the people. 'origin' keeps their own camera background; anything else cuts
   * them out and puts a colour or an image behind them. Never 'origin' in 'one-scene' mode. The
   * backdrop is drawn by each client (it is not part of the stills).
   */
  backgroundMode: PhotoBackgroundMode;
  /** Filter id from the client's FILTERS. One filter, shared by everyone. */
  filterId: string;
  /** Lowercase '#rrggbb'. */
  frameColor: string;
}

/**
 * A sticker on the shared frame. Mirrors `Placement` in client/src/features/stickers/types.ts:
 * positions and sizes are fractions of the frame, and list order is stacking order.
 */
export interface BoothSticker {
  id: string;
  source: 'local' | 'cloud';
  stickerId: string;
  imageUrl: string;
  x: number;
  y: number;
  width: number;
  aspect: number;
  rotation: number;
}

/** What can change on a placed sticker. */
export type BoothStickerPatch = Partial<Pick<BoothSticker, 'x' | 'y' | 'width' | 'rotation'>>;

export interface BoothMember {
  /**
   * The id of this person's socket connection. It is the id used in WebRTC signalling and on
   * stills. Members are listed in JOIN ORDER, which decides where people stand in a shared scene;
   * stacking and slice order come from `BoothConfig.layerOrder`.
   */
  id: number;
  name: string;
  role: BoothRole;
  /** 'waiting' = joined during a round; becomes 'active' when that round is gone. */
  status: 'active' | 'waiting';
  /** Wants to move on (at the photos step before a round: ready to be photographed). */
  ready: boolean;
}

/**
 * The shared timeline. All times are in SERVER time (see `sync`).
 *
 * Shot i (0-based) is captured at
 *   captureAt(i) = startAt + (i + 1) * intervalMs
 * so the countdown for that shot runs from captureAt(i) - intervalMs to captureAt(i). Before
 * `startAt` is the "get ready" countdown. Clients derive the numbers from their synced clock;
 * there are no per-second messages.
 */
export interface BoothRound {
  /** 'complete' once the group has moved on to the frame step. */
  status: 'running' | 'complete';
  shots: number;
  intervalMs: number;
  startAt: number;
  /** Ids of the members taking part in this round. */
  roster: number[];
}

export interface BoothFinal {
  /** Changes every time a new final image is shared. */
  id: number;
  mime: BoothImageMime;
  size: number;
  save: {
    status: 'none' | 'saving' | 'saved';
    /** Member id of whoever is saving or saved it. */
    by: number | null;
  };
}

export type BoothVoteStep = 1 | 2 | 3;

/** 'retake' throws the photos away; 'new-round' also clears the stickers. */
export type BoothVoteReason = 'back' | 'retake' | 'new-round';

/** An open proposal to go back. */
export interface BoothVote {
  id: number;
  /** Who proposed it. */
  by: number;
  step: BoothVoteStep;
  reason: BoothVoteReason;
  yes: number[];
  no: number[];
  /** Server time. */
  expiresAt: number;
}

export interface BoothState {
  /** Increases on every change. */
  v: number;
  phase: BoothPhase;
  /** Stays 1 in the lobby. */
  step: BoothStep;
  members: BoothMember[];
  config: BoothConfig;
  /** Kept apart from `config`, so two people editing different stickers don't overwrite each other. */
  stickers: BoothSticker[];
  /** Null until everyone is ready at the photos step. */
  round: BoothRound | null;
  vote: BoothVote | null;
  final: BoothFinal | null;
}

export type BoothDeniedReason =
  | 'not_member'
  /** Not allowed while a round is in progress. */
  | 'locked'
  /** Not allowed in the lobby. */
  | 'in_lobby'
  | 'bad_step'
  | 'no_layout'
  | 'no_round'
  | 'no_final'
  | 'cannot_save'
  | 'busy'
  | 'already_saved'
  | 'limit'
  | 'not_found';

export type BoothConfigPatch = Partial<Omit<BoothConfig, 'layoutId'>> & { layoutId?: string };

/** Where a member's pointer is. The same shape as the live-cursor feature's CursorPos. */
export type BoothCursorPos =
  | { a: string; x: number; y: number; fx: number; fy: number }
  | { a: null; fx: number; fy: number };

export type BoothRtcSignal =
  | { kind: 'description'; type: 'offer' | 'answer' | 'pranswer' | 'rollback'; sdp?: string }
  | {
      kind: 'candidate';
      /** An empty string marks the end of candidates. */
      candidate: string;
      sdpMid?: string | null;
      sdpMLineIndex?: number | null;
      usernameFragment?: string | null;
    };

// --- Client -> server (text) ---------------------------------------------------------------

export type BoothClientMessage =
  | { f: 'booth'; t: 'join' }
  | { f: 'booth'; t: 'leave' }
  /** Clock sync. `c` is the client's own clock when sending; it is echoed back. */
  | { f: 'booth'; t: 'sync'; c: number }
  | { f: 'booth'; t: 'ready'; ready: boolean }
  /** Any active member. */
  | { f: 'booth'; t: 'config'; patch: BoothConfigPatch }
  /** Any active member, at the frame step, until saving starts. One message per sticker change. */
  | { f: 'booth'; t: 'sticker-add'; sticker: BoothSticker }
  | { f: 'booth'; t: 'sticker-update'; id: string; patch: BoothStickerPatch }
  | { f: 'booth'; t: 'sticker-remove'; id: string }
  | { f: 'booth'; t: 'sticker-front'; id: string }
  /** Propose going back. Opens a vote. */
  | { f: 'booth'; t: 'back'; step: BoothVoteStep; reason: BoothVoteReason }
  | { f: 'booth'; t: 'vote'; id: number; yes: boolean }
  /** I have received this member's still. Every receiver sends one. */
  | { f: 'booth'; t: 'still-ack'; from: number; shot: number }
  // Any member from here.
  /** Asks the server to send the current final image again (a relay was dropped, or a reconnect). */
  | { f: 'booth'; t: 'final-get'; id: number }
  /** Only admin and partner. Granted to one member at a time. */
  | { f: 'booth'; t: 'save-claim' }
  | { f: 'booth'; t: 'save-done' }
  | { f: 'booth'; t: 'save-fail' }
  | { f: 'booth'; t: 'rtc'; to: number; signal: BoothRtcSignal }
  /** Any member: where my pointer is. Relayed to everyone else, and not part of the state. */
  | { f: 'booth'; t: 'cursor'; pos: BoothCursorPos }
  /** Any member: my pointer left the page. */
  | { f: 'booth'; t: 'cursor-leave' };

// --- Client -> server (binary headers) -----------------------------------------------------

export type BoothBinaryClientHeader =
  /** Anyone's full-quality still for one shot. Relayed to every other member of the round. */
  | { f: 'booth'; t: 'still'; shot: number; mime: 'image/png' | 'image/webp' }
  /** A finished image. Relayed to every other active member. */
  | { f: 'booth'; t: 'final'; mime: BoothImageMime };

// --- Server -> client (text) ---------------------------------------------------------------

export type BoothServerMessage =
  | { f: 'booth'; t: 'joined'; me: number }
  | { f: 'booth'; t: 'refused'; reason: 'full' | 'already_joined' }
  | { f: 'booth'; t: 'state'; state: BoothState }
  /** Reply to `sync`. Offset = s - (c + roundTrip / 2); keep the lowest-round-trip sample. */
  | { f: 'booth'; t: 'sync'; c: number; s: number }
  /** A request was refused. A fresh `state` follows, so the UI can fall back to it. */
  | { f: 'booth'; t: 'denied'; for: string; reason: BoothDeniedReason }
  | { f: 'booth'; t: 'rtc'; from: number; signal: BoothRtcSignal }
  /** A member's pointer. Lossy: a dropped move is replaced by the next one. */
  | { f: 'booth'; t: 'cursor'; id: number; pos: BoothCursorPos }
  | { f: 'booth'; t: 'cursor-leave'; id: number }
  /** To a still's sender: member `by` has it. Done once every other member has acked. */
  | { f: 'booth'; t: 'still-ack'; shot: number; by: number }
  /** To a still's sender: the server could not hand it to everyone. Retry after a short wait. */
  | { f: 'booth'; t: 'still-failed'; shot: number };

// --- Server -> client (binary headers) -----------------------------------------------------

export type BoothBinaryServerHeader =
  /** To every other member of the round. */
  | { f: 'booth'; t: 'still'; from: number; shot: number; mime: 'image/png' | 'image/webp' }
  | { f: 'booth'; t: 'final'; id: number; mime: BoothImageMime };

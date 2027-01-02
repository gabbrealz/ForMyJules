import type { PublicUser } from '../models/user';
import type { BoothConfigPatchInput, BoothStickerPatchInput } from '../validators/photobooth';
import {
  BOOTH_DEFAULT_FRAME_COLOR,
  BOOTH_INTERVAL_MS,
  BOOTH_LAYOUT_SHOTS,
  BOOTH_MAX_FINAL_SHARES,
  BOOTH_MAX_MEMBERS,
  BOOTH_MAX_STICKERS,
  BOOTH_MAX_STILL_ATTEMPTS_PER_SHOT,
  BOOTH_MIN_MEMBERS,
  BOOTH_START_LEAD_MS,
  BOOTH_STILL_EARLY_TOLERANCE_MS,
  BOOTH_VOTE_MS,
  type BoothIntervalId,
  type BoothLayoutId,
} from './photobooth.constants';
import type {
  BoothConfig,
  BoothDeniedReason,
  BoothFinal,
  BoothImageMime,
  BoothPhase,
  BoothRole,
  BoothRound,
  BoothState,
  BoothSticker,
  BoothStep,
  BoothVote,
  BoothVoteReason,
  BoothVoteStep,
  PhotoBackgroundMode,
} from './photobooth.types';

// The one shared photobooth session. This file is pure state and rules: no sockets, no timers, no
// logging. The socket feature (photobooth.ts) feeds it requests and broadcasts the result.
//
// Rules:
// - There is no leader. Members are kept in join order (it decides where people stand).
// - Going forward takes everyone: each active member marks themselves ready, and when all are,
//   the group moves on ONE step. Any change to the step's settings, or a new arrival, clears every
//   ready mark. At the photos step, being ready before the round starts the countdown.
// - Going back (or throwing photos away) is a timed vote. With 2 or 3 people all must agree; with
//   4, three are enough. Photos are kept when going back to the photos step, and thrown away when
//   going further back or retaking.
// - A countdown can't be stopped or paused.
// - The session starts in a lobby, which needs at least 2 ready people to begin.
// - Joining while a round exists puts you in 'waiting' until that round is gone.
// - Everyone leaving resets the session, back to the lobby.

export type Result = { ok: true } | { ok: false; reason: BoothDeniedReason };
export type JoinResult =
  | { ok: true; fresh: boolean }
  | { ok: false; reason: 'full' | 'already_joined' };

const OK: Result = { ok: true };
const deny = (reason: BoothDeniedReason): Result => ({ ok: false, reason });

interface MemberRecord {
  id: number;
  userId: string;
  name: string;
  role: BoothRole;
  status: 'active' | 'waiting';
  ready: boolean;
  /** Stills this member has sent this round (retries included). Capped, so nobody can flood the others. */
  stillAttempts: number;
}

// 'one-scene' needs the people cut out, so it can't run on the plain camera ('origin'). If no
// backdrop has been picked yet, this is what it gets.
const ONE_SCENE_FALLBACK_BACKGROUND: PhotoBackgroundMode = {
  id: 'color',
  mode: 'color',
  label: 'Color',
  color: '#000000',
};

const sameBackground = (a: PhotoBackgroundMode, b: PhotoBackgroundMode): boolean =>
  a.id === b.id && a.mode === b.mode && a.label === b.label && a.imageUrl === b.imageUrl && a.color === b.color;

const defaultConfig = (): BoothConfig => ({
  layoutId: null,
  scene: 'separate-cells',
  layerOrder: [],
  intervalId: 'five',
  backgroundMode: { id: 'origin', mode: 'origin', label: 'None' },
  filterId: 'none',
  frameColor: BOOTH_DEFAULT_FRAME_COLOR,
});

/** How many of `count` people must say yes. */
const votesNeeded = (count: number): number => (count >= 4 ? count - 1 : count);

export class BoothSession {
  private readonly now: () => number;

  private version = 0;
  private phase: BoothPhase = 'lobby';
  private step: BoothStep = 1;
  private members: MemberRecord[] = [];
  private config: BoothConfig = defaultConfig();
  private stickers: BoothSticker[] = [];
  private round: BoothRound | null = null;
  private vote: BoothVote | null = null;
  private voteSeq = 0; // never reset, so a vote id is never reused
  private final: BoothFinal | null = null;
  private finalBytes: Buffer | null = null;
  private finalSeq = 0; // never reset, so a final id is never reused
  private finalShares = 0;

  /** `now` is the server clock in ms (the same clock clients sync to). */
  constructor(now: () => number) {
    this.now = now;
  }

  // --- Queries -----------------------------------------------------------------------------

  get currentVersion(): number {
    return this.version;
  }

  toState(): BoothState {
    return {
      v: this.version,
      phase: this.phase,
      step: this.step,
      members: this.members.map(({ id, name, role, status, ready }) => ({
        id,
        name,
        role,
        status,
        ready,
      })),
      config: { ...this.config },
      stickers: this.stickers.map((sticker) => ({ ...sticker })),
      round: this.round ? { ...this.round, roster: [...this.round.roster] } : null,
      vote: this.vote ? { ...this.vote, yes: [...this.vote.yes], no: [...this.vote.no] } : null,
      final: this.final ? { ...this.final, save: { ...this.final.save } } : null,
    };
  }

  isMember(id: number): boolean {
    return this.members.some((m) => m.id === id);
  }

  memberIds(): number[] {
    return this.members.map((m) => m.id);
  }

  isActiveMember(id: number): boolean {
    return this.members.some((m) => m.id === id && m.status === 'active');
  }

  /** Both ends of a WebRTC connection must be active members. */
  canSignal(from: number, to: number): boolean {
    if (from === to) return false;
    return this.isActiveMember(from) && this.isActiveMember(to);
  }

  /** Active members except `except`. They get the final image. */
  finalRecipientIds(except: number): number[] {
    return this.activeIds().filter((id) => id !== except);
  }

  canReceiveFinal(id: number): boolean {
    return this.isActiveMember(id);
  }

  finalImage(): { meta: BoothFinal; bytes: Buffer } | null {
    if (!this.final || !this.finalBytes) return null;
    return { meta: this.final, bytes: this.finalBytes };
  }

  /** The unfinished save claim, if any. The feature uses it to time the claim out. */
  saveClaim(): { finalId: number; by: number } | null {
    if (this.final?.save.status !== 'saving' || this.final.save.by === null) return null;
    return { finalId: this.final.id, by: this.final.save.by };
  }

  /** The open vote, if any. The feature uses it to time the vote out. */
  openVote(): { id: number; expiresAt: number } | null {
    return this.vote ? { id: this.vote.id, expiresAt: this.vote.expiresAt } : null;
  }

  // --- Membership --------------------------------------------------------------------------

  join(id: number, user: PublicUser): JoinResult {
    // One place per person: a second tab or device is refused rather than double-counted.
    const existing = this.members.find((m) => m.userId === user.id);
    if (existing) {
      return existing.id === id ? { ok: true, fresh: false } : { ok: false, reason: 'already_joined' };
    }
    if (this.members.length >= BOOTH_MAX_MEMBERS) return { ok: false, reason: 'full' };

    const status = this.round === null ? 'active' : 'waiting';
    // Someone new should see what everyone is agreeing to, so the others confirm again.
    if (status === 'active') this.clearReady();

    this.members.push({
      id,
      userId: user.id,
      name: user.nickname,
      role: user.role === 'admin' || user.role === 'partner' ? user.role : 'guest',
      status,
      ready: false,
      stillAttempts: 0,
    });
    this.bump();
    return { ok: true, fresh: true };
  }

  leave(id: number): void {
    const index = this.members.findIndex((m) => m.id === id);
    if (index === -1) return;
    this.members.splice(index, 1);

    if (this.members.length === 0) {
      this.reset();
      return;
    }

    // A save that was in progress by the person who left is released, so someone else can do it.
    if (this.final?.save.status === 'saving' && this.final.save.by === id) {
      this.final = { ...this.final, save: { status: 'none', by: null } };
    }

    if (this.round) {
      // The countdown carries on for whoever is left.
      this.round = { ...this.round, roster: this.round.roster.filter((r) => r !== id) };
      // Nobody left who was in it: start the photos step afresh for those who were waiting.
      if (this.round.roster.length === 0) {
        this.resetRound();
        this.step = 3;
        this.vote = null;
      }
    }

    if (this.vote) {
      this.vote.yes = this.vote.yes.filter((v) => v !== id);
      this.vote.no = this.vote.no.filter((v) => v !== id);
      this.tally();
    }

    this.bump();
  }

  // --- Going forward -----------------------------------------------------------------------

  setReady(id: number, ready: boolean): Result {
    const member = this.members.find((m) => m.id === id);
    if (!member || member.status !== 'active') return deny('not_member');

    if (!ready) {
      if (member.ready) {
        member.ready = false;
        this.bump();
      }
      return OK;
    }

    if (this.vote) return deny('busy');
    if (this.phase === 'flow') {
      if (this.step === 1 && this.config.layoutId === null) return deny('no_layout');
      if (this.step === 4) return deny('bad_step');
      if (this.round !== null && !this.allShotsTaken()) return deny('locked');
    }

    const changed = !member.ready;
    member.ready = true;
    // Also checked when already ready: after someone leaves, one more press moves the group on.
    const advanced = this.advanceIfAllReady();
    if (changed || advanced) this.bump();
    return OK;
  }

  // --- Going back (by vote) ----------------------------------------------------------------

  /**
   * Proposes going back to `step`. 'retake' throws the photos away and returns to the photos step
   * (allowed from that step too), 'new-round' also clears the stickers and returns to step 1.
   */
  propose(id: number, step: BoothVoteStep, reason: BoothVoteReason): Result {
    if (!this.isActiveMember(id)) return deny('not_member');
    if (this.phase === 'lobby') return deny('in_lobby');
    if (this.vote) return deny('busy');
    if (this.final?.save.status === 'saving') return deny('busy');
    // A countdown runs to its end.
    if (this.round !== null && !this.allShotsTaken()) return deny('locked');

    const goesBack = step < this.step;
    if (reason === 'back' && !goesBack) return deny('bad_step');
    if (reason === 'retake' && (step !== 3 || this.round === null)) return deny('bad_step');
    if (reason === 'new-round' && (step !== 1 || this.round?.status !== 'complete')) {
      return deny('bad_step');
    }

    this.voteSeq += 1;
    this.vote = {
      id: this.voteSeq,
      by: id,
      step,
      reason,
      yes: [id],
      no: [],
      expiresAt: this.now() + BOOTH_VOTE_MS,
    };
    this.tally();
    this.bump();
    return OK;
  }

  castVote(id: number, voteId: number, yes: boolean): Result {
    if (!this.isActiveMember(id)) return deny('not_member');
    const vote = this.vote;
    // Too late: it has passed, failed or expired. Nothing to report.
    if (!vote || vote.id !== voteId) return OK;
    if (vote.yes.includes(id) || vote.no.includes(id)) return OK;

    (yes ? vote.yes : vote.no).push(id);
    this.tally();
    this.bump();
    return OK;
  }

  /** Called when a vote's time is up. Does nothing if it has already been settled. */
  expireVote(voteId: number): void {
    if (this.vote?.id !== voteId) return;
    this.vote = null;
    this.bump();
  }

  // --- Settings ----------------------------------------------------------------------------

  /** Any active member. When two change the same thing, the last one wins. */
  patchConfig(id: number, patch: BoothConfigPatchInput): Result {
    if (!this.isActiveMember(id)) return deny('not_member');
    if (this.phase === 'lobby') return deny('in_lobby');

    // Once the countdown has started only the frame colour may change, and only at the frame step.
    if (this.round !== null) {
      const frameColourOnly = Object.keys(patch).every((key) => key === 'frameColor');
      if (!frameColourOnly || this.round.status !== 'complete') return deny('locked');
      // The picture being saved, or already saved, must stay what everyone sees.
      if (this.final && this.final.save.status !== 'none') return deny('locked');
    }

    const next: BoothConfig = { ...this.config, ...patch };
    if (next.scene === 'one-scene' && next.backgroundMode.mode === 'origin') {
      // Switching to a shared scene, or asking for no backdrop inside one: keep the backdrop there
      // already was, if it was one, rather than replacing it.
      next.backgroundMode =
        this.config.backgroundMode.mode !== 'origin'
          ? this.config.backgroundMode
          : ONE_SCENE_FALLBACK_BACKGROUND;
    }

    // Anyone's stale screen can send a layer order, so only active members stay in it.
    if (patch.layerOrder) {
      const active = new Set(this.activeIds());
      next.layerOrder = [...new Set(patch.layerOrder)].filter((member) => active.has(member));
    }

    const changed = (Object.keys(next) as (keyof BoothConfig)[]).some((key) => {
      if (key === 'layerOrder') return next.layerOrder.join(',') !== this.config.layerOrder.join(',');
      if (key === 'backgroundMode') return !sameBackground(next.backgroundMode, this.config.backgroundMode);
      return next[key] !== this.config[key];
    });
    if (changed) {
      // Positions belong to one layout's frame.
      if (next.layoutId !== this.config.layoutId) this.stickers = [];
      this.config = next;
      this.clearReady();
      this.bump();
    }
    return OK;
  }

  // --- Stickers ----------------------------------------------------------------------------
  // Any active member, at the frame step. A change to a sticker that someone else has just removed
  // does nothing. When two change the same sticker, the last one wins.

  addSticker(id: number, sticker: BoothSticker): Result {
    const allowed = this.requireStickerEditing(id);
    if (!allowed.ok) return allowed;
    if (this.stickers.some((s) => s.id === sticker.id)) return OK;
    if (this.stickers.length >= BOOTH_MAX_STICKERS) return deny('limit');

    this.stickers = [...this.stickers, sticker];
    this.bump();
    return OK;
  }

  updateSticker(id: number, stickerId: string, patch: BoothStickerPatchInput): Result {
    const allowed = this.requireStickerEditing(id);
    if (!allowed.ok) return allowed;
    if (!this.stickers.some((s) => s.id === stickerId)) return OK;

    this.stickers = this.stickers.map((s) => (s.id === stickerId ? { ...s, ...patch } : s));
    this.bump();
    return OK;
  }

  removeSticker(id: number, stickerId: string): Result {
    const allowed = this.requireStickerEditing(id);
    if (!allowed.ok) return allowed;
    if (!this.stickers.some((s) => s.id === stickerId)) return OK;

    this.stickers = this.stickers.filter((s) => s.id !== stickerId);
    this.bump();
    return OK;
  }

  bringStickerToFront(id: number, stickerId: string): Result {
    const allowed = this.requireStickerEditing(id);
    if (!allowed.ok) return allowed;
    const sticker = this.stickers.find((s) => s.id === stickerId);
    if (!sticker || this.stickers[this.stickers.length - 1] === sticker) return OK;

    this.stickers = [...this.stickers.filter((s) => s !== sticker), sticker];
    this.bump();
    return OK;
  }

  // --- Final image and saving (once) -------------------------------------------------------

  /** Active members of the round's roster other than `from`: they all receive its stills. */
  stillRecipientIds(from: number): number[] {
    const round = this.round;
    if (!round) return [];
    return this.activeIds().filter((id) => id !== from && round.roster.includes(id));
  }

  /** Keeps a final image in memory (never on disk) so members can fetch it again. */
  setFinal(id: number, mime: BoothImageMime, bytes: Buffer): Result {
    if (!this.isActiveMember(id)) return deny('not_member');
    if (this.round?.status !== 'complete') return deny('bad_step');
    if (this.final && this.final.save.status !== 'none') return deny('busy'); // being saved, or saved
    if (this.finalShares >= BOOTH_MAX_FINAL_SHARES) return deny('limit');

    this.finalSeq += 1;
    this.finalShares += 1;
    this.final = { id: this.finalSeq, mime, size: bytes.length, save: { status: 'none', by: null } };
    this.finalBytes = Buffer.from(bytes); // copy: `bytes` is a view into the received frame
    this.bump();
    return OK;
  }

  /** Whoever claims first does the save. The actual upload happens over HTTP, outside this class. */
  claimSave(id: number): Result {
    const member = this.members.find((m) => m.id === id);
    if (!member || member.status !== 'active') return deny('not_member');
    if (member.role !== 'admin' && member.role !== 'partner') return deny('cannot_save');
    // A vote may be about to throw this picture away.
    if (this.vote) return deny('busy');
    if (!this.final) {
      if (this.round?.status !== 'complete') return deny('no_final');
      // Every client draws the frame itself, so no image was relayed: just record the save state.
      this.finalSeq += 1;
      this.final = { id: this.finalSeq, mime: 'image/png', size: 0, save: { status: 'none', by: null } };
    }
    if (this.final.save.status === 'saved') return deny('already_saved');
    if (this.final.save.status === 'saving') return deny('busy');

    this.final = { ...this.final, save: { status: 'saving', by: id } };
    this.bump();
    return OK;
  }

  finishSave(id: number): Result {
    if (this.final?.save.status !== 'saving' || this.final.save.by !== id) return deny('not_found');
    this.final = { ...this.final, save: { status: 'saved', by: id } };
    this.bump();
    return OK;
  }

  failSave(id: number): Result {
    if (this.final?.save.status !== 'saving' || this.final.save.by !== id) return deny('not_found');
    this.final = { ...this.final, save: { status: 'none', by: null } };
    this.bump();
    return OK;
  }

  /** Called when a claim has been open too long. Does nothing if it has moved on since. */
  expireSave(finalId: number, by: number): void {
    const claim = this.saveClaim();
    if (claim?.finalId !== finalId || claim.by !== by) return;
    this.final = { ...this.final!, save: { status: 'none', by: null } };
    this.bump();
  }

  // --- Stills ------------------------------------------------------------------------------

  /**
   * Whether `id` may send a still for `shot` right now, and counts the attempt. The shot must
   * already exist on the server's timeline. Every member sends its stills to everyone else, so
   * each client can draw the frame itself.
   */
  checkStill(id: number, shot: number): Result {
    const member = this.members.find((m) => m.id === id);
    const round = this.round;
    if (!member) return deny('not_member');
    if (!round || round.status === 'complete') return deny('no_round');
    if (member.status !== 'active' || !round.roster.includes(id)) return deny('not_member');
    if (shot >= round.shots) return deny('bad_step');
    if (shot >= this.shotsTaken(BOOTH_STILL_EARLY_TOLERANCE_MS)) return deny('bad_step');

    if (member.stillAttempts >= round.shots * BOOTH_MAX_STILL_ATTEMPTS_PER_SHOT) {
      return deny('limit');
    }
    member.stillAttempts += 1;
    return OK;
  }

  // --- Internals ---------------------------------------------------------------------------

  private bump(): void {
    this.version += 1;
  }

  private activeIds(): number[] {
    return this.members.filter((m) => m.status === 'active').map((m) => m.id);
  }

  private clearReady(): void {
    for (const member of this.members) member.ready = false;
  }

  /** Moves the group on ONE stage if every active member is ready. */
  private advanceIfAllReady(): boolean {
    const active = this.members.filter((m) => m.status === 'active');
    if (active.length === 0 || !active.every((m) => m.ready)) return false;

    if (this.phase === 'lobby') {
      if (active.length < BOOTH_MIN_MEMBERS) return false;
      this.phase = 'flow';
      this.step = 1;
    } else if (this.step === 1 || this.step === 2) {
      this.step = this.step === 1 ? 2 : 3;
    } else if (this.step === 3 && this.round === null) {
      if (!this.startRound()) return false;
    } else if (this.step === 3 && this.round) {
      this.round = { ...this.round, status: 'complete' };
      this.step = 4;
    } else {
      return false;
    }

    this.clearReady();
    return true;
  }

  private startRound(): boolean {
    const shots = this.config.layoutId
      ? BOOTH_LAYOUT_SHOTS[this.config.layoutId as BoothLayoutId]
      : undefined;
    const intervalMs = BOOTH_INTERVAL_MS[this.config.intervalId as BoothIntervalId];
    if (!shots || !intervalMs) return false;

    for (const member of this.members) member.stillAttempts = 0;
    this.finalShares = 0;
    this.round = {
      status: 'running',
      shots,
      intervalMs,
      startAt: this.now() + BOOTH_START_LEAD_MS,
      roster: this.activeIds(),
    };
    return true;
  }

  /** Settles the vote if the answers so far decide it. */
  private tally(): void {
    const vote = this.vote;
    if (!vote) return;

    const active = this.activeIds();
    const needed = votesNeeded(active.length);
    const yes = vote.yes.filter((id) => active.includes(id)).length;
    const no = vote.no.filter((id) => active.includes(id)).length;

    if (yes >= needed) {
      this.vote = null;
      // Going from the frame step back to the photos step keeps the photos.
      const keepsPhotos = vote.reason === 'back' && vote.step === 3;
      if (this.round !== null && !keepsPhotos) this.resetRound();
      if (vote.reason === 'new-round') this.stickers = [];
      this.step = vote.step;
      this.clearReady();
    } else if (active.length - no < needed) {
      this.vote = null; // it can no longer pass
    }
  }

  /** How many shots exist right now (indexes 0..n-1), looking `aheadMs` into the future. */
  private shotsTaken(aheadMs = 0): number {
    const round = this.round;
    if (!round) return 0;
    if (round.status === 'complete') return round.shots;
    const elapsed = Math.floor((this.now() + aheadMs - round.startAt) / round.intervalMs);
    return Math.min(round.shots, Math.max(0, elapsed));
  }

  private allShotsTaken(): boolean {
    return this.round !== null && this.shotsTaken() >= this.round.shots;
  }

  private requireStickerEditing(id: number): Result {
    if (!this.isActiveMember(id)) return deny('not_member');
    if (this.round?.status !== 'complete') return deny('bad_step');
    // The picture being saved, or already saved, must stay what everyone sees.
    if (this.final && this.final.save.status !== 'none') return deny('locked');
    return OK;
  }

  /** Drops the round and final image, and lets waiting members in. The caller sets the step. */
  private resetRound(): void {
    this.round = null;
    this.final = null;
    this.finalBytes = null;
    this.finalShares = 0;
    for (const member of this.members) {
      member.stillAttempts = 0;
      if (member.status === 'waiting') {
        member.status = 'active';
        member.ready = false;
      }
    }
  }

  /** Everyone has left. */
  private reset(): void {
    this.members = [];
    this.config = defaultConfig();
    this.stickers = [];
    this.vote = null;
    this.phase = 'lobby';
    this.step = 1;
    this.resetRound();
    this.bump();
  }
}

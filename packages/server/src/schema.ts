import { CHARACTER_IDS, LEVELS } from '@pirate/bots';
import { z } from 'zod';
import { AVATARS, SPEEDS, type ClientMessage, type Speed } from './protocol';

/** Every message from a phone is checked here before anything else looks at it. */
const id = z.string().min(1).max(64);
const seat = z.number().int().min(0).max(7);
const passphrase = z.string().max(200).optional();
const invite = z.string().max(60).optional();
const bot = { character: z.enum(CHARACTER_IDS), level: z.enum(LEVELS as ['deckhand']) };
const plain = <T extends string>(type: T) => z.object({ type: z.literal(type), id });

const message = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('hello'),
    id,
    protocol: z.number(),
    token: z.string().max(200).optional(),
  }),
  z.object({ type: z.literal('unlock'), id, passphrase: z.string().max(200) }),
  z.object({
    type: z.literal('signUp'),
    id,
    name: z.string().max(100),
    avatar: z.enum(AVATARS),
    guest: z.boolean().optional(),
    passphrase,
    invite,
  }),
  z.object({
    type: z.literal('signIn'),
    id,
    name: z.string().max(100),
    passphrase,
    invite,
    takeOver: z.boolean().optional(),
    ticket: z.string().min(20).max(64).optional(),
  }),
  z.object({ type: z.literal('answerKnock'), id, knock: z.string().max(64), yes: z.boolean() }),
  z.object({ type: z.literal('stopKnocking'), id, ticket: z.string().max(64) }),
  z.object({ type: z.literal('freeName'), id, name: z.string().max(100) }),
  z.object({ type: z.literal('removeFromCrew'), id, name: z.string().max(100) }),
  plain('signOut'),
  z.object({
    type: z.literal('editProfile'),
    id,
    name: z.string().max(100),
    avatar: z.enum(AVATARS),
  }),
  plain('deleteProfile'),
  plain('home'),
  z.object({ type: z.literal('createRoom'), id, vsBots: z.boolean() }),
  z.object({
    type: z.literal('joinRoom'),
    id,
    code: z.string().max(10),
    here: z.boolean().optional(),
    back: z.boolean().optional(),
  }),
  plain('leaveRoom'),
  z.object({
    type: z.literal('lobby'),
    id,
    change: z.discriminatedUnion('type', [
      z.object({ type: z.literal('addBot'), ...bot }),
      z.object({ type: z.literal('setBot'), seat, ...bot }),
      z.object({ type: z.literal('remove'), seat }),
      z.object({ type: z.literal('move'), seat, to: seat }),
    ]),
  }),
  plain('start'),
  z.object({
    type: z.literal('act'),
    id,
    actionId: id,
    at: z.object({
      gameId: id,
      round: z.number().int(),
      phase: z.enum(['bidding', 'playing', 'roundEnd']),
      trick: z.number().int(),
    }),
    move: z.discriminatedUnion('type', [
      z.object({ type: z.literal('bid'), bid: z.number().int().min(0).max(10) }),
      z.object({
        type: z.literal('play'),
        card: z.number().int().min(0).max(67),
        as: z.enum(['pirate', 'escape']).optional(),
      }),
      z.object({ type: z.literal('next') }),
    ]),
  }),
  z.object({
    type: z.literal('setSpeed'),
    id,
    speed: z.enum(Object.keys(SPEEDS) as [Speed]),
  }),
  z.object({ type: z.literal('startRound'), id, round: z.number() }),
  z.object({ type: z.literal('skipShow'), id, seq: z.number() }),
  z.object({ type: z.literal('handOver'), id, seat }),
  plain('endGame'),
  plain('playAgain'),
  z.object({ type: z.literal('leaderboard'), id, humansOnly: z.boolean() }),
  z.object({ type: z.literal('presence'), id, here: z.boolean() }),
  plain('ping'),
]);

export function parseMessage(raw: string): ClientMessage | null {
  try {
    const result = message.safeParse(JSON.parse(raw));
    return result.success ? (result.data as ClientMessage) : null;
  } catch {
    return null;
  }
}

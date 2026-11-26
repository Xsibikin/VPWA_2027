import * as socket from '@/services/socket';
import {
  type DmPayload,
  type InvitePayload,
  type MessagePayload,
  toDm,
  toInvite,
  toMessage,
} from '@/services/payloads';
import type { ChannelInvite, Dm, Message } from '@/types';

// Events pushed by the AdonisJS server over the websocket (apps/backend/app/channels):
// new messages and drafts in the user's channels ("channels/:id") and things that concern only
// this user ("users/:id"): an invitation, being removed from a channel, a direct message and
// the draft of the other person in a direct message.
export type Kind = 'channel' | 'dm';
export type RemovalReason = 'left' | 'closed' | 'revoked' | 'banned';
export type RealtimeEvent =
  | { type: 'typing'; kind: Kind; conversationId: string; userId: string; draft: string }
  | { type: 'message'; message: Message }
  | { type: 'dm'; dm: Dm }
  | { type: 'invited'; invite: ChannelInvite }
  | { type: 'removed'; channelId: string; name: string; reason: RemovalReason };

type Listener = (event: RealtimeEvent) => void;
type Draft = { userId: number; draft: string };
let listener: Listener | null = null;

const emit = (event: RealtimeEvent) => listener?.(event);
const room = (kind: Kind, id: string) => (kind === 'channel' ? `channels/${id}` : `dms/${id}`);

export async function connect(userId: string, onEvent: Listener) {
  disconnect();
  listener = onEvent;
  await socket.channel(`users/${userId}`, (channel) => {
    channel.listen<InvitePayload>('invited', (invite) =>
      emit({ type: 'invited', invite: toInvite(invite) }),
    );
    channel.listen<{ channelId: number; name: string; reason: RemovalReason }>(
      'removed',
      (data) => {
        void socket.leave(room('channel', String(data.channelId)));
        emit({
          type: 'removed',
          channelId: String(data.channelId),
          name: data.name,
          reason: data.reason,
        });
      },
    );
    // the conversation first, so a direct message from a new conversation has a place in the list
    channel.listen<{ dm: DmPayload; message: MessagePayload }>('directMessage', (data) => {
      emit({ type: 'dm', dm: toDm(data.dm) });
      emit({ type: 'message', message: toMessage(data.message) });
    });
    channel.listen<Draft & { dmId: number }>('dmTyping', (data) =>
      emit({
        type: 'typing',
        kind: 'dm',
        conversationId: String(data.dmId),
        userId: String(data.userId),
        draft: data.draft,
      }),
    );
  });
}

function subscribe(id: string) {
  return socket.channel(room('channel', id), (channel) => {
    channel.listen<MessagePayload>('message', (message) =>
      emit({ type: 'message', message: toMessage(message) }),
    );
    channel.listen<Draft>('typing', (data) =>
      emit({
        type: 'typing',
        kind: 'channel',
        conversationId: id,
        userId: String(data.userId),
        draft: data.draft,
      }),
    );
  });
}

// A channel is subscribed with its listeners; a direct message needs none, because what the
// other person sends arrives over "users/:id".
const open = (kind: Kind, id: string) =>
  kind === 'channel' ? subscribe(id) : socket.channel(room('dm', id));

// One subscription per channel the user is a member of, so messages from all of them arrive
// (unread badges and notifications), not only from the open one.
export function setChannels(ids: string[]) {
  const wanted = new Set(ids.map((id) => room('channel', id)));
  for (const name of socket.subscribedChannels())
    if (name.startsWith('channels/') && !wanted.has(name)) void socket.leave(name);
  for (const id of ids) void subscribe(id).catch(() => undefined);
}

// Sends an event to the conversation's handler on the server and waits for its answer
// (acknowledgement), e.g. "addMessage" returns the saved message.
export async function request<T>(kind: Kind, id: string, event: string, data?: unknown) {
  const channel = await open(kind, id);
  return channel.sendWithAck<unknown, T>(event, data);
}

// Use case 11: sends the draft of the message being typed. Keystrokes are throttled to one
// update per TYPING_INTERVAL; an empty draft ("stopped typing") goes out at once, and moving
// to another conversation clears the draft in the previous one.
const TYPING_INTERVAL = 300;
let typingIn: { kind: Kind; id: string } | null = null;
let latestDraft = '';
let typingTimer: ReturnType<typeof setTimeout> | undefined;

function sendTyping(kind: Kind, id: string, draft: string) {
  open(kind, id)
    .then((channel) => channel.send('typing', draft))
    .catch(() => undefined);
}
function stopTimer() {
  clearTimeout(typingTimer);
  typingTimer = undefined;
}

export function typing(kind: Kind, id: string, draft: string) {
  if (typingIn && (typingIn.kind !== kind || typingIn.id !== id || !draft)) {
    stopTimer();
    sendTyping(typingIn.kind, typingIn.id, '');
    typingIn = null;
  }
  if (!draft) return;
  typingIn = { kind, id };
  latestDraft = draft;
  typingTimer ??= setTimeout(() => {
    typingTimer = undefined;
    if (typingIn) sendTyping(typingIn.kind, typingIn.id, latestDraft);
  }, TYPING_INTERVAL);
}

// Typing previews are only shown for the conversation the user has open (chat store).
export function watch(conversationId: string) {
  void conversationId;
}

export function disconnect() {
  listener = null;
  stopTimer();
  typingIn = null;
  socket.disconnect();
}

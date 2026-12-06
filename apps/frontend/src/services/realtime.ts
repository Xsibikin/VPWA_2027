import * as socket from '@/services/socket';
import {
  type DmPayload,
  type InvitePayload,
  type MessagePayload,
  toDm,
  toInvite,
  toMessage,
} from '@/services/payloads';
import type { ChannelInvite, Dm, Message, UserState } from '@/types';

// Events pushed by the AdonisJS server over the websocket (apps/backend/app/channels):
// all live push events arrive on the user's personal channel ("users/:id"), which allows the
// server to skip delivery whenever the user is Offline (use case 9): channel messages & typing,
// direct messages & typing, invitations, channel removal, live user status changes, reactions
// and thread replies.
export type Kind = 'channel' | 'dm';
export type RemovalReason = 'left' | 'closed' | 'revoked' | 'banned';
export type RealtimeEvent =
  | { type: 'typing'; kind: Kind; conversationId: string; userId: string; draft: string }
  | { type: 'message'; message: Message }
  | { type: 'dm'; dm: Dm }
  | { type: 'invited'; invite: ChannelInvite }
  | { type: 'removed'; channelId: string; name: string; reason: RemovalReason }
  | { type: 'userState'; userId: string; state: UserState }
  // reactions of a message changed / a new reply in a thread (with the parent's new reply count)
  | { type: 'messageUpdated'; message: Message }
  | { type: 'threadReply'; parent: Message; reply: Message };

type Listener = (event: RealtimeEvent) => void;
type Draft = { userId: number; draft: string };
let listener: Listener | null = null;

const emit = (event: RealtimeEvent) => listener?.(event);
const room = (kind: Kind, id: string) => (kind === 'channel' ? `channels/${id}` : `dms/${id}`);

export async function connect(userId: string, onEvent: Listener) {
  disconnect();
  listener = onEvent;
  await socket.channel(`users/${userId}`, (channel) => {
    channel.listen<MessagePayload>('channelMessage', (message) =>
      emit({ type: 'message', message: toMessage(message) }),
    );
    channel.listen<Draft & { channelId: number }>('channelTyping', (data) =>
      emit({
        type: 'typing',
        kind: 'channel',
        conversationId: String(data.channelId),
        userId: String(data.userId),
        draft: data.draft,
      }),
    );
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
    channel.listen<{ userId: number; state: UserState }>('userState', (data) =>
      emit({ type: 'userState', userId: String(data.userId), state: data.state }),
    );
    channel.listen<MessagePayload>('messageUpdated', (message) =>
      emit({ type: 'messageUpdated', message: toMessage(message) }),
    );
    channel.listen<{ parent: MessagePayload; reply: MessagePayload }>('threadReply', (data) =>
      emit({ type: 'threadReply', parent: toMessage(data.parent), reply: toMessage(data.reply) }),
    );
  });
}

// Channel and DM rooms are opened on demand for RPCs (loadMessages, addMessage, typing);
// live push events are delivered over "users/:id" so Offline users receive nothing.
const open = (kind: Kind, id: string) => socket.channel(room(kind, id));

// Keeps subscribed channel rooms in sync with current memberships (leaves channels the user left).
export function setChannels(ids: string[]) {
  const wanted = new Set(ids.map((id) => room('channel', id)));
  for (const name of socket.subscribedChannels())
    if (name.startsWith('channels/') && !wanted.has(name)) void socket.leave(name);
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

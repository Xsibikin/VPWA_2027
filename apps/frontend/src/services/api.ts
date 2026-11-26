import { api } from '@/boot/axios';
import { messages, savedMessages, workspace } from '@/mocks/data';
import { SESSION_KEY, insertMessage, messageRef, sessionUser } from '@/mocks/db';
import * as realtime from '@/services/realtime';
import {
  type ChannelPayload,
  type DmPayload,
  type InvitePayload,
  type MessagePayload,
  type UserPayload,
  toChannel,
  toDm,
  toInvite,
  toMessage,
  toUser,
} from '@/services/payloads';
import type {
  Channel,
  ChannelInvite,
  ChannelType,
  Dm,
  JoinResult,
  KickResult,
  Message,
  MessagePage,
  MessageRef,
  RegisterPayload,
  User,
  UserSettings,
  Workspace,
} from '@/types';

// The boundary between the client and the server. Stores call these functions and never talk
// to the network themselves. Functions above the "mock" line use the AdonisJS API (HTTP for
// requests, the websocket for messages); the ones below it still run on mock data in the
// browser (threads, reactions, saved messages).

// The server wraps every response into { data } (providers/api_provider.ts on the server).
const get = async <T>(url: string) => (await api.get<{ data: T }>(url)).data.data;
const post = async <T>(url: string, body?: unknown) =>
  (await api.post<{ data: T }>(url, body)).data.data;

// --------------------------------------------------------------- account (use cases 1, 8, 9)

export async function login(email: string, password: string): Promise<User> {
  localStorage.removeItem(SESSION_KEY);
  return toUser((await post<{ user: UserPayload }>('auth/login', { email, password })).user);
}
export async function register(payload: RegisterPayload): Promise<User> {
  localStorage.removeItem(SESSION_KEY);
  return toUser((await post<{ user: UserPayload }>('auth/signup', payload)).user);
}
export async function logout(): Promise<void> {
  await api.post('account/logout');
  realtime.disconnect();
}
export async function me(): Promise<User> {
  return toUser(await get<UserPayload>('account/profile'));
}
export async function updateSettings(settings: Partial<UserSettings>): Promise<User> {
  return toUser((await api.patch<{ data: UserPayload }>('account/settings', settings)).data.data);
}
export async function getWorkspace(): Promise<Workspace> {
  return Promise.resolve(structuredClone(workspace));
}
export async function listUsers(): Promise<User[]> {
  return (await get<UserPayload[]>('users')).map(toUser);
}

// --------------------------------------------------------------- channels (use cases 2, 4, 5, 10)

export async function listChannels(): Promise<Channel[]> {
  return (await get<ChannelPayload[]>('channels')).map(toChannel);
}
export async function createChannel(
  name: string,
  topic: string,
  type: ChannelType,
): Promise<Channel> {
  return toChannel(await post<ChannelPayload>('channels', { name, topic, type }));
}
// /join channelName [private]
export async function joinChannel(name: string, isPrivate: boolean): Promise<JoinResult> {
  const result = await post<{ channel: ChannelPayload; created: boolean }>('channels/join', {
    name,
    isPrivate,
  });
  return { channel: toChannel(result.channel), created: result.created };
}
// /cancel
export async function leaveChannel(channelId: string): Promise<{ deleted: boolean }> {
  return post<{ deleted: boolean }>(`channels/${channelId}/leave`);
}
// /quit
export async function deleteChannel(channelId: string): Promise<void> {
  await api.delete(`channels/${channelId}`);
}
// /list
export async function listMembers(channelId: string): Promise<User[]> {
  return (await get<UserPayload[]>(`channels/${channelId}/members`)).map(toUser);
}
// /invite nickName
export async function inviteUser(channelId: string, nick: string): Promise<User> {
  return toUser(await post<UserPayload>(`channels/${channelId}/invite`, { nick }));
}
// /revoke nickName
export async function revokeUser(channelId: string, nick: string): Promise<User> {
  return toUser(await post<UserPayload>(`channels/${channelId}/revoke`, { nick }));
}
// /kick nickName
export async function kickUser(channelId: string, nick: string): Promise<KickResult> {
  return post<KickResult>(`channels/${channelId}/kick`, { nick });
}
export async function listInvites(): Promise<ChannelInvite[]> {
  return (await get<InvitePayload[]>('invites')).map(toInvite);
}
export async function acceptInvite(inviteId: string): Promise<Channel> {
  return toChannel(await post<ChannelPayload>(`invites/${inviteId}/accept`));
}
export async function declineInvite(inviteId: string): Promise<void> {
  await api.post(`invites/${inviteId}/decline`);
}

// --------------------------------------------------------------- direct messages

export async function listDms(): Promise<Dm[]> {
  return (await get<DmPayload[]>('dms')).map(toDm);
}
// "New message" dialog: the existing conversation with that user, or a new one.
export async function openDirectMessage(userId: string): Promise<Dm> {
  return toDm(await post<DmPayload>('dms', { userId: Number(userId) }));
}

// --------------------------------------------------------------- messages over the websocket (3, 6, 7)

type Kind = 'channel' | 'dm';
const prefix = (kind: Kind) => (kind === 'channel' ? 'channels' : 'dms');

async function listMessages(kind: Kind, id: string, before?: string): Promise<MessagePage> {
  const page = await realtime.request<{ items: MessagePayload[]; hasMore: boolean }>(
    kind,
    id,
    'loadMessages',
    { before: before ? Number(before) : undefined },
  );
  return { items: page.items.map(toMessage), hasMore: page.hasMore };
}
async function sendMessage(kind: Kind, id: string, text: string): Promise<Message> {
  return toMessage(await realtime.request<MessagePayload>(kind, id, 'addMessage', text));
}

export const listChannelMessages = (channelId: string, before?: string) =>
  listMessages('channel', channelId, before);
export const sendChannelMessage = (channelId: string, text: string) =>
  sendMessage('channel', channelId, text);
export const listDmMessages = (dmId: string, before?: string) => listMessages('dm', dmId, before);
export const sendDmMessage = (dmId: string, text: string) => sendMessage('dm', dmId, text);

// Use case 11: what the user is typing right now ('' = stopped). Commands are not shown to others.
export function sendDraft(kind: Kind, conversationId: string, text: string) {
  realtime.typing(kind, conversationId, text.trimStart().startsWith('/') ? '' : text);
}

export async function markRead(kind: Kind, conversationId: string): Promise<void> {
  await api.post(`${prefix(kind)}/${conversationId}/read`);
}
export async function toggleFavorite(kind: Kind, conversationId: string) {
  return (await post<{ favorite: boolean }>(`${prefix(kind)}/${conversationId}/favorite`)).favorite;
}

// =============================================================== mock (not on the server yet)
// Threads, reactions and saved messages still use the phase-1 mock data.
// Without a mock session the lists are empty and the actions explain that they are not ready.

const NOT_READY = 'This feature is not connected to the server yet.';
const mock = <T>(work: () => T): Promise<T> =>
  new Promise((resolve, reject) => {
    setTimeout(() => {
      try {
        resolve(structuredClone(work()));
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    }, 200);
  });
function mockUser() {
  const user = sessionUser();
  if (!user) throw new Error(NOT_READY);
  return user;
}
function toggleIn(lists: Record<string, string[]>, userId: string, id: string) {
  const list = (lists[userId] ??= []);
  const index = list.indexOf(id);
  if (index >= 0) list.splice(index, 1);
  else list.push(id);
  return index < 0;
}
export async function toggleReaction(messageId: string, emoji: string): Promise<Message> {
  return mock(() => {
    const id = mockUser().id;
    const message = messages.find((m) => m.id === messageId);
    if (!message) throw new Error(NOT_READY);
    const reaction = message.reactions.find((r) => r.emoji === emoji);
    if (!reaction) message.reactions.push({ emoji, userIds: [id] });
    else if (reaction.userIds.includes(id))
      reaction.userIds = reaction.userIds.filter((userId) => userId !== id);
    else reaction.userIds.push(id);
    message.reactions = message.reactions.filter((r) => r.userIds.length);
    return message;
  });
}
export async function listThreadReplies(parentMessageId: string): Promise<Message[]> {
  return mock(() => messages.filter((m) => m.parentId === parentMessageId));
}
export async function sendThreadReply(parentMessageId: string, text: string): Promise<Message> {
  return mock(() => {
    const parent = messages.find((m) => m.id === parentMessageId);
    if (!parent) throw new Error(NOT_READY);
    const reply = insertMessage(mockUser().id, text, {
      parentId: parentMessageId,
      ...(parent.channelId ? { channelId: parent.channelId } : { dmId: parent.dmId! }),
    });
    parent.replyCount++;
    return reply;
  });
}
export async function toggleSaved(messageId: string): Promise<boolean> {
  return mock(() => toggleIn(savedMessages, mockUser().id, messageId));
}
export async function listSaved(): Promise<MessageRef[]> {
  return mock(() => {
    const me = sessionUser();
    if (!me) return [];
    return [...(savedMessages[me.id] ?? [])].reverse().flatMap((id) => {
      const message = messages.find((m) => m.id === id);
      const ref = message && messageRef(message, me.id);
      return ref ? [ref] : [];
    });
  });
}
export async function listThreads(): Promise<MessageRef[]> {
  return mock(() => {
    const me = sessionUser();
    if (!me) return [];
    return messages
      .filter((m) => !m.parentId && m.replyCount > 0)
      .flatMap((m) => {
        const ref = messageRef(m, me.id);
        return ref ? [ref] : [];
      })
      .sort((a, b) => b.message.createdAt.localeCompare(a.message.createdAt));
  });
}

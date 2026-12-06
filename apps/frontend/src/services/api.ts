import { api } from '@/boot/axios';
import * as realtime from '@/services/realtime';
import {
  type ChannelPayload,
  type DmPayload,
  type InvitePayload,
  type MessagePayload,
  type MessageRefPayload,
  type UserPayload,
  toChannel,
  toDm,
  toInvite,
  toMessage,
  toMessageRef,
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
// to the network themselves. Everything goes to the AdonisJS API: HTTP for requests, the
// websocket for the messages of a conversation. Only the workspace name and description
// (getWorkspace) are a constant of the client.

// The server wraps every response into { data } (providers/api_provider.ts on the server).
const get = async <T>(url: string) => (await api.get<{ data: T }>(url)).data.data;
const post = async <T>(url: string, body?: unknown) =>
  (await api.post<{ data: T }>(url, body)).data.data;

// --------------------------------------------------------------- account (use cases 1, 8, 9)

export async function login(email: string, password: string): Promise<User> {
  return toUser((await post<{ user: UserPayload }>('auth/login', { email, password })).user);
}
export async function register(payload: RegisterPayload): Promise<User> {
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
// The app has one workspace; its name and description are not stored on the server.
const workspace: Workspace = {
  id: 'gather',
  name: 'Studio North',
  initials: 'N',
  description: 'Good people. Great ideas.',
};
export async function getWorkspace(): Promise<Workspace> {
  return Promise.resolve({ ...workspace });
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

// --------------------------------------------------------------- reactions, threads, saved messages

// Adds the emoji of the signed-in user to the message, or removes it. Returns the updated message.
export async function toggleReaction(messageId: string, emoji: string): Promise<Message> {
  return toMessage(await post<MessagePayload>(`messages/${messageId}/reactions`, { emoji }));
}
export async function listThreadReplies(parentMessageId: string): Promise<Message[]> {
  return (await get<MessagePayload[]>(`messages/${parentMessageId}/replies`)).map(toMessage);
}
// Returns the reply and the parent with its new reply count.
export async function sendThreadReply(
  parentMessageId: string,
  text: string,
): Promise<{ parent: Message; reply: Message }> {
  const result = await post<{ parent: MessagePayload; reply: MessagePayload }>(
    `messages/${parentMessageId}/replies`,
    { content: text },
  );
  return { parent: toMessage(result.parent), reply: toMessage(result.reply) };
}
export async function toggleSaved(messageId: string): Promise<boolean> {
  return (await post<{ saved: boolean }>(`messages/${messageId}/save`)).saved;
}
export async function listSaved(): Promise<MessageRef[]> {
  return (await get<MessageRefPayload[]>('saved')).map(toMessageRef);
}
// Threads the user started or replied in, the most recently active first.
export async function listThreads(): Promise<MessageRef[]> {
  return (await get<MessageRefPayload[]>('threads')).map(toMessageRef);
}

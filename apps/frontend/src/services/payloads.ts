import type { Channel, ChannelInvite, Dm, Message, User } from '@/types';

// JSON shapes sent by the AdonisJS server (apps/backend/app/transformers/payloads.ts) and their
// conversion to the client types. The server uses numeric ids; the client keeps ids as strings.

export interface UserPayload {
  id: number;
  name: string;
  lastName: string;
  nick: string;
  email: string;
  state: User['state'];
  mentionOnlyNotif: boolean;
}
export interface ChannelPayload {
  id: number;
  name: string;
  type: Channel['type'];
  owner: number;
  topic: string;
  lastActivity: string;
  createdAt: string;
  unreadCount: number;
  favorite: boolean;
}
// A message belongs either to a channel or to a direct message.
export interface MessagePayload {
  id: number;
  channelId: number | null;
  directChatId: number | null;
  senderId: number;
  content: string;
  createdAt: string;
  mentions: number[];
}
// A direct message as the signed-in user sees it: `user` is the other person.
export interface DmPayload {
  id: number;
  user: UserPayload;
  unreadCount: number;
  favorite: boolean;
  lastActivity: string;
}
export interface InvitePayload {
  id: number;
  channel: ChannelPayload;
  inviter: UserPayload;
}

// Avatars are not stored on the server; a generated picture is derived from the nickname.
const avatarFor = (nick: string) =>
  `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(nick)}`;

export const toUser = (user: UserPayload): User => ({
  ...user,
  id: String(user.id),
  avatar: avatarFor(user.nick),
});

export const toChannel = (channel: ChannelPayload): Channel => ({
  ...channel,
  id: String(channel.id),
  owner: String(channel.owner),
});

export const toMessage = (message: MessagePayload): Message => ({
  id: String(message.id),
  ...(message.channelId != null
    ? { channelId: String(message.channelId) }
    : { dmId: String(message.directChatId) }),
  userId: String(message.senderId),
  text: message.content,
  createdAt: message.createdAt,
  mentions: message.mentions.map(String),
  reactions: [],
  replyCount: 0,
  edited: false,
});

export const toDm = (dm: DmPayload): Dm => ({
  id: String(dm.id),
  user: toUser(dm.user),
  unreadCount: dm.unreadCount,
  favorite: dm.favorite,
});

export const toInvite = (invite: InvitePayload): ChannelInvite => ({
  id: String(invite.id),
  channel: toChannel(invite.channel),
  inviter: toUser(invite.inviter),
});

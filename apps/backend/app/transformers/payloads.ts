import type Channel from '#models/channel'
import type Message from '#models/message'
import type User from '#models/user'

// Shapes of the JSON the server sends to the client (HTTP responses and socket events).
// They match the client types in apps/frontend/src/types.ts; ids are numbers here and the
// client turns them into strings in services/api.ts.

export interface UserPayload {
  id: number
  name: string
  lastName: string
  nick: string
  email: string
  state: 'Online' | 'DND' | 'Offline'
  mentionOnlyNotif: boolean
}

export interface ChannelPayload {
  id: number
  name: string
  type: 'public' | 'private'
  owner: number
  topic: string
  lastActivity: string
  createdAt: string
  unreadCount: number
  favorite: boolean
}

// A message belongs either to a channel or to a direct message, never both.
export interface MessagePayload {
  id: number
  channelId: number | null
  directChatId: number | null
  senderId: number
  content: string
  createdAt: string
  mentions: number[]
}

// A direct message as one participant sees it: `user` is the other person.
export interface DmPayload {
  id: number
  user: UserPayload
  unreadCount: number
  favorite: boolean
  lastActivity: string
}

export interface InvitePayload {
  id: number
  channel: ChannelPayload
  inviter: UserPayload
}

export const toUserPayload = (user: User): UserPayload => ({
  id: user.id,
  name: user.name,
  lastName: user.lastName,
  nick: user.nick,
  email: user.email,
  state: user.state as UserPayload['state'],
  mentionOnlyNotif: user.mentionOnlyNotif,
})

export const toChannelPayload = (
  channel: Channel,
  extra: { unreadCount: number; favorite: boolean }
): ChannelPayload => ({
  id: channel.id,
  name: channel.name,
  type: channel.type as ChannelPayload['type'],
  owner: channel.ownerId,
  topic: channel.topic,
  lastActivity: channel.lastActivityAt.toISO()!,
  createdAt: channel.createdAt.toISO()!,
  ...extra,
})

// `mentions` must be preloaded on the message.
export const toMessagePayload = (message: Message): MessagePayload => ({
  id: Number(message.id),
  // a freshly created model has no value for the column it was not given (undefined, not null)
  channelId: message.channelId ?? null,
  directChatId: message.directChatId ?? null,
  senderId: message.senderId,
  content: message.content,
  createdAt: message.createdAt.toISO()!,
  mentions: message.mentions.map((user) => user.id),
})

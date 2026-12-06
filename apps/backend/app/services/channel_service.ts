import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import socket from '@rlanz/socket/services/main'
import Channel from '#models/channel'
import ChannelUser from '#models/channel_user'
import Invite from '#models/invite'
import User from '#models/user'
import VoteKick from '#models/vote_kick'
import VoteKickVoter from '#models/vote_kick_voter'
import {
  type ChannelPayload,
  type DmPayload,
  type InvitePayload,
  type MessagePayload,
  toChannelPayload,
  toUserPayload,
} from '#transformers/payloads'

// Business rules of channels (use cases 2, 4, 5 and 10). Controllers only validate the input and
// call these functions; the same rules ran in the client's mock (apps/frontend/src/mocks) in phase 1.

export const KICK_VOTES_TO_BAN = 3
const INACTIVITY_DAYS = 30

// Events pushed to one user's personal socket channel "users/:id" (see app/channels/user_channel.ts)
export type UserEvents = {
  invited: InvitePayload
  removed: { channelId: number; name: string; reason: 'left' | 'closed' | 'revoked' | 'banned' }
  // a channel message or typing preview delivered to active, non-Offline members
  channelMessage: MessagePayload
  channelTyping: { channelId: number; userId: number; draft: string }
  // a direct message for this user; `dm` lets the client add a conversation it does not know yet
  directMessage: { dm: DmPayload; message: MessagePayload }
  // the other person in a direct message is typing ('' = stopped)
  dmTyping: { dmId: number; userId: number; draft: string }
  // live presence update (Online / DND / Offline, use case 9)
  userState: { userId: number; state: 'Online' | 'DND' | 'Offline' }
  // the reactions of a message changed (app/services/message_service.ts)
  messageUpdated: MessagePayload
  // a new reply in a thread, with the parent and its new reply count
  threadReply: { parent: MessagePayload; reply: MessagePayload }
}

const fail = (message: string, status = 403) => new Exception(message, { status })

export async function isUserOffline(userId: number) {
  const user = await User.query().where('id', userId).select('state').first()
  return !user || user.state === 'Offline'
}

// Delivers a personal event unless the recipient is Offline (use case 9).
export async function notifyUser<K extends keyof UserEvents>(
  userId: number,
  event: K,
  data: UserEvents[K],
  exceptSocketId?: string
) {
  if (await isUserOffline(userId)) return
  const target = socket.to(`users/${userId}`)
  if (exceptSocketId) target.except(exceptSocketId).emit(event, data)
  else target.emit(event, data)
}

// Delivers a channel event only to active (not banned), non-Offline members (use case 9).
export async function notifyChannelMembers<K extends keyof UserEvents>(
  channelId: number,
  event: K,
  data: UserEvents[K],
  exceptSocketId?: string
) {
  const rows = await db
    .from('channel_users')
    .join('users', 'users.id', 'channel_users.user_id')
    .where('channel_users.channel_id', channelId)
    .where('channel_users.banned', false)
    .whereNot('users.state', 'Offline')
    .select('users.id')
  for (const row of rows) {
    const target = socket.to(`users/${row.id}`)
    if (exceptSocketId) target.except(exceptSocketId).emit(event, data)
    else target.emit(event, data)
  }
}

// Broadcasts a user's presence state change to every non-Offline user so status dots update live.
export async function broadcastUserState(user: User) {
  const recipients = await User.query().whereNot('state', 'Offline').select('id')
  const payload = {
    userId: user.id,
    state: user.state as 'Online' | 'DND' | 'Offline',
  }
  for (const recipient of recipients) {
    socket.to(`users/${recipient.id}`).emit('userState', payload)
  }
}

export const normalizeName = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')

export const membership = (channelId: number, userId: number) =>
  ChannelUser.query().where('channel_id', channelId).where('user_id', userId).first()

// A banned user keeps the membership row (banned = true) but has no access.
export async function isMember(channelId: number, userId: number) {
  const row = await membership(channelId, userId)
  return !!row && !row.banned
}

// The channel, if the user may read and write in it.
export async function memberChannel(channelId: number, user: User) {
  const channel = await Channel.find(channelId)
  if (!channel || !(await isMember(channel.id, user.id)))
    throw fail('You are not a member of this channel.')
  return channel
}

async function addMember(channelId: number, userId: number) {
  await ChannelUser.create({
    channelId,
    userId,
    banned: false,
    favorite: false,
    lastReadAt: DateTime.now(),
  })
}

async function findByNick(nick: string) {
  const user = await User.findBy('nick', nick.replace(/^@/, '').toLowerCase())
  if (!user) throw fail(`There is no user with the nickname @${nick}.`, 404)
  return user
}

// Number of messages in the channel newer than the user's last visit (use case 2, sidebar badges).
async function unreadCount(channelId: number, userId: number, lastReadAt: DateTime | null) {
  const query = db
    .from('messages')
    .where('channel_id', channelId)
    .whereNull('parent_id')
    .whereNot('sender_id', userId)
  if (lastReadAt) query.where('created_at', '>', lastReadAt.toJSDate())
  const [row] = await query.count('* as total')
  return Number(row.total)
}

export async function channelPayload(channel: Channel, userId: number): Promise<ChannelPayload> {
  const row = await membership(channel.id, userId)
  return toChannelPayload(channel, {
    unreadCount: row ? await unreadCount(channel.id, userId, row.lastReadAt) : 0,
    favorite: row?.favorite ?? false,
  })
}

// A channel without a new message for more than 30 days stops existing, which frees its name.
export async function purgeInactiveChannels() {
  const limit = DateTime.now().minus({ days: INACTIVITY_DAYS }).toJSDate()
  await Channel.query().where('last_activity_at', '<', limit).delete()
}

export async function listChannels(user: User) {
  await purgeInactiveChannels()
  const rows = await ChannelUser.query().where('user_id', user.id).where('banned', false)
  const channels = await Channel.query()
    .whereIn(
      'id',
      rows.map((row) => row.channelId)
    )
    .orderBy('name')
  return Promise.all(channels.map((channel) => channelPayload(channel, user.id)))
}

export async function createChannel(
  user: User,
  name: string,
  topic: string,
  type: 'public' | 'private'
) {
  await purgeInactiveChannels()
  const normalized = normalizeName(name)
  if (!normalized) throw fail('Enter a channel name.', 422)
  if (await Channel.findBy('name', normalized)) throw fail('Choose a unique channel name.', 409)
  const channel = await Channel.create({
    ownerId: user.id,
    name: normalized,
    type,
    topic,
    lastActivityAt: DateTime.now(),
  })
  await addMember(channel.id, user.id)
  return channel
}

// /join channelName [private]: joins a public channel, or creates the channel when the name is free.
export async function joinChannel(user: User, name: string, isPrivate: boolean) {
  await purgeInactiveChannels()
  const normalized = normalizeName(name)
  const channel = await Channel.findBy('name', normalized)
  if (!channel) {
    return {
      channel: await createChannel(user, normalized, '', isPrivate ? 'private' : 'public'),
      created: true,
    }
  }
  if (isPrivate) throw fail(`#${channel.name} already exists.`, 409)
  const row = await membership(channel.id, user.id)
  if (row?.banned)
    throw fail(`You are banned from #${channel.name}. Only its admin can invite you back.`)
  if (!row) {
    if (channel.type === 'private')
      throw fail(`#${channel.name} is private. Ask its admin for an invitation.`)
    await addMember(channel.id, user.id)
    await Invite.query()
      .where('channel_id', channel.id)
      .where('invitee_id', user.id)
      .where('status', 'pending')
      .update({ status: 'accepted' })
  }
  return { channel, created: false }
}

// /quit (or "Close channel" in the menu): only the admin may close the channel.
export async function closeChannel(user: User, channelId: number) {
  const channel = await memberChannel(channelId, user)
  if (channel.ownerId !== user.id) throw fail(`Only the admin can close #${channel.name}.`)
  const members = await ChannelUser.query().where('channel_id', channel.id).where('banned', false)
  await channel.delete()
  for (const member of members)
    if (member.userId !== user.id)
      await notifyUser(member.userId, 'removed', {
        channelId: channel.id,
        name: channel.name,
        reason: 'closed',
      })
}

// /cancel: leaves the channel; when the admin leaves, the channel stops existing.
export async function leaveChannel(user: User, channelId: number) {
  const channel = await memberChannel(channelId, user)
  if (channel.ownerId === user.id) {
    await closeChannel(user, channelId)
    return { deleted: true }
  }
  await ChannelUser.query().where('channel_id', channel.id).where('user_id', user.id).delete()
  return { deleted: false }
}

export async function channelMembers(user: User, channelId: number) {
  const channel = await memberChannel(channelId, user)
  return channel.related('users').query().wherePivot('banned', false).orderBy('nick')
}

// /invite nickName: any member of a public channel, only the admin of a private one.
// An invitation from the admin also lifts a ban.
export async function inviteUser(user: User, channelId: number, nick: string) {
  const channel = await memberChannel(channelId, user)
  const target = await findByNick(nick)
  if (target.id === user.id) throw fail('You are already here.', 422)
  const isAdmin = channel.ownerId === user.id
  const row = await membership(channel.id, target.id)
  if (row && !row.banned) throw fail(`@${target.nick} is already a member.`, 409)
  if (channel.type === 'private' && !isAdmin)
    throw fail('Only the admin can invite people to a private channel.')
  if (row?.banned) {
    if (!isAdmin) throw fail(`@${target.nick} is banned here. Only the admin can invite them back.`)
    await row.delete()
  }
  const pending = await Invite.query()
    .where('channel_id', channel.id)
    .where('invitee_id', target.id)
    .where('status', 'pending')
    .first()
  if (pending) throw fail(`@${target.nick} already has a pending invitation.`, 409)
  const invite = await Invite.create({
    channelId: channel.id,
    inviterId: user.id,
    inviteeId: target.id,
    status: 'pending',
  })
  await notifyUser(target.id, 'invited', {
    id: invite.id,
    channel: await channelPayload(channel, target.id),
    inviter: toUserPayload(user),
  })
  return target
}

// /revoke nickName: the admin of a private channel removes a member (or a pending invitation).
export async function revokeUser(user: User, channelId: number, nick: string) {
  const channel = await memberChannel(channelId, user)
  if (channel.type !== 'private')
    throw fail('/revoke works in private channels. Use /kick in a public one.', 422)
  if (channel.ownerId !== user.id) throw fail('Only the admin can remove people from this channel.')
  const target = await findByNick(nick)
  if (target.id === user.id) throw fail('Use /cancel to leave the channel yourself.', 422)
  const invite = await Invite.query()
    .where('channel_id', channel.id)
    .where('invitee_id', target.id)
    .where('status', 'pending')
    .first()
  if (!(await isMember(channel.id, target.id)) && !invite)
    throw fail(`@${target.nick} is not a member of #${channel.name}.`, 404)
  if (invite) {
    invite.status = 'rejected'
    await invite.save()
  }
  await ChannelUser.query().where('channel_id', channel.id).where('user_id', target.id).delete()
  await notifyUser(target.id, 'removed', {
    channelId: channel.id,
    name: channel.name,
    reason: 'revoked',
  })
  return target
}

async function ban(channel: Channel, targetId: number) {
  await ChannelUser.query()
    .where('channel_id', channel.id)
    .where('user_id', targetId)
    .update({ banned: true })
  await VoteKick.query().where('channel_id', channel.id).where('target_id', targetId).delete()
  await notifyUser(targetId, 'removed', {
    channelId: channel.id,
    name: channel.name,
    reason: 'banned',
  })
}

// /kick nickName: the admin bans at once; in a public channel members vote and the third vote bans.
export async function kickUser(user: User, channelId: number, nick: string) {
  const channel = await memberChannel(channelId, user)
  const target = await findByNick(nick)
  if (!(await isMember(channel.id, target.id)))
    throw fail(`@${target.nick} is not a member of #${channel.name}.`, 404)
  if (target.id === user.id) throw fail('Use /cancel to leave the channel yourself.', 422)
  if (target.id === channel.ownerId) throw fail('The channel admin cannot be kicked.')
  if (channel.ownerId === user.id) {
    await ban(channel, target.id)
    return { banned: true, votes: 0 }
  }
  if (channel.type === 'private')
    throw fail('Only the admin can remove people from a private channel.')
  const vote = await VoteKick.firstOrCreate({ channelId: channel.id, targetId: target.id })
  const voted = await VoteKickVoter.query()
    .where('vote_kick_id', vote.id)
    .where('user_id', user.id)
    .first()
  if (voted) throw fail(`You already voted to kick @${target.nick}.`, 409)
  await VoteKickVoter.create({ voteKickId: vote.id, userId: user.id })
  const [row] = await db.from('vote_kick_voters').where('vote_kick_id', vote.id).count('* as total')
  const votes = Number(row.total)
  const banned = votes >= KICK_VOTES_TO_BAN
  if (banned) await ban(channel, target.id)
  return { banned, votes }
}

export async function markRead(user: User, channelId: number) {
  await ChannelUser.query()
    .where('channel_id', channelId)
    .where('user_id', user.id)
    .update({ last_read_at: DateTime.now().toJSDate() })
}

export async function toggleFavorite(user: User, channelId: number) {
  await memberChannel(channelId, user)
  const row = (await membership(channelId, user.id))!
  row.favorite = !row.favorite
  await row.save()
  return row.favorite
}

// ----------------------------------------------------------------- invitations

export async function listInvites(user: User): Promise<InvitePayload[]> {
  await purgeInactiveChannels()
  const invites = await Invite.query()
    .where('invitee_id', user.id)
    .where('status', 'pending')
    .preload('channel')
    .preload('inviter')
  return Promise.all(
    invites.map(async (invite) => ({
      id: invite.id,
      channel: await channelPayload(invite.channel, user.id),
      inviter: toUserPayload(invite.inviter),
    }))
  )
}

export async function acceptInvite(user: User, inviteId: number) {
  const invite = await Invite.query()
    .where('id', inviteId)
    .where('invitee_id', user.id)
    .where('status', 'pending')
    .preload('channel')
    .first()
  if (!invite) throw fail('This invitation is no longer valid.', 404)
  invite.status = 'accepted'
  await invite.save()
  if (!(await membership(invite.channelId, user.id))) await addMember(invite.channelId, user.id)
  return invite.channel
}

export async function declineInvite(user: User, inviteId: number) {
  await Invite.query()
    .where('id', inviteId)
    .where('invitee_id', user.id)
    .update({ status: 'rejected' })
}

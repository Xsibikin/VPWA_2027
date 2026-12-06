import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import type { ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'
import DirectChatMember from '#models/direct_chat_member'
import Message from '#models/message'
import Reaction from '#models/reaction'
import SavedMessage from '#models/saved_message'
import type User from '#models/user'
import MessageRepository from '#repositories/message_repository'
import {
  type UserEvents,
  isMember,
  notifyChannelMembers,
  notifyUser,
} from '#services/channel_service'
import { isDmMember } from '#services/direct_chat_service'
import { type MessageRefPayload, toMessageRefPayload } from '#transformers/payloads'

// What can be done with a single message, wherever it lives: reactions, thread replies and
// "Saved for later". A user may only touch messages of the conversations they belong to.

const fail = (message: string, status = 403) => new Exception(message, { status })
const messages = new MessageRepository()
const THREAD_LIST_LIMIT = 50

// The message, if the user may see it (an active member of its channel or a participant of its DM).
async function visibleMessage(user: User, id: number) {
  const message = Number.isSafeInteger(id) && id > 0 ? await Message.find(id) : null
  if (!message) throw fail('This message no longer exists.', 404)
  const allowed = message.channelId
    ? await isMember(message.channelId, user.id)
    : await isDmMember(message.directChatId!, user.id)
  if (!allowed) throw fail('You cannot see this message.')
  return message
}

// Restricts a message query to the conversations of the user (same rule as visibleMessage).
const visibleTo = (userId: number) => (query: ModelQueryBuilderContract<typeof Message>) =>
  query.where((inner) =>
    inner
      .whereIn(
        'channel_id',
        db
          .from('channel_users')
          .where('user_id', userId)
          .where('banned', false)
          .select('channel_id')
      )
      .orWhereIn(
        'direct_chat_id',
        db.from('direct_chat_members').where('user_id', userId).select('direct_chat_id')
      )
  )

// Pushes an event to everyone who sees the conversation of the message, over their personal
// channel "users/:id"; Offline users get nothing (use case 9) and catch up on their next load.
async function notifyConversation<K extends 'messageUpdated' | 'threadReply'>(
  message: Message,
  event: K,
  data: UserEvents[K]
) {
  if (message.channelId) return notifyChannelMembers(message.channelId, event, data)
  const members = await DirectChatMember.query().where('direct_chat_id', message.directChatId!)
  for (const member of members) await notifyUser(member.userId, event, data)
}

// ----------------------------------------------------------------- reactions

// Adds the emoji of the user to the message, or removes it when it is already there.
export async function toggleReaction(user: User, messageId: number, emoji: string) {
  const message = await visibleMessage(user, messageId)
  const existing = await Reaction.query()
    .where('message_id', Number(message.id))
    .where('user_id', user.id)
    .where('emoji', emoji)
    .first()
  if (existing) await existing.delete()
  else await Reaction.create({ messageId: message.id, userId: user.id, emoji })
  const payload = (await messages.find(Number(message.id)))!
  await notifyConversation(message, 'messageUpdated', payload)
  return payload
}

// ----------------------------------------------------------------- threads

async function threadParent(user: User, messageId: number) {
  const parent = await visibleMessage(user, messageId)
  if (parent.parentId) throw fail('Replies belong to the message that started the thread.', 422)
  return parent
}

export async function threadReplies(user: User, messageId: number) {
  const parent = await threadParent(user, messageId)
  return messages.replies(Number(parent.id))
}

// A reply lives in the same conversation as its parent. Everyone in the conversation receives the
// reply together with the parent, whose reply count changed.
export async function addReply(user: User, messageId: number, content: string) {
  const parent = await threadParent(user, messageId)
  const conversation = parent.channelId
    ? { channelId: parent.channelId }
    : { directChatId: parent.directChatId! }
  const reply = await messages.create(conversation, user, content, Number(parent.id))
  const result = { parent: (await messages.find(Number(parent.id)))!, reply }
  await notifyConversation(parent, 'threadReply', result)
  return result
}

// The "Threads" view: threads the user started or replied in, the most recently active first.
export async function listThreads(user: User): Promise<MessageRefPayload[]> {
  const rows = await messages
    .query()
    .whereNull('parent_id')
    .where(visibleTo(user.id))
    .whereHas('replies', () => {})
    .where((query) =>
      query
        .where('sender_id', user.id)
        .orWhereHas('replies', (replies) => replies.where('sender_id', user.id))
    )
    .orderByRaw('(select max(r.id) from messages r where r.parent_id = messages.id) desc')
    .limit(THREAD_LIST_LIMIT)
  return rows.map(toMessageRefPayload)
}

// ----------------------------------------------------------------- saved messages

// Bookmarks the message for the user, or removes the bookmark. Returns whether it is saved now.
export async function toggleSaved(user: User, messageId: number) {
  const message = await visibleMessage(user, messageId)
  const row = await SavedMessage.query()
    .where('user_id', user.id)
    .where('message_id', Number(message.id))
    .first()
  if (row) {
    await row.delete()
    return false
  }
  await SavedMessage.create({ userId: user.id, messageId: message.id })
  return true
}

// The most recently saved first. Messages of conversations the user has left stay saved but are
// not listed while the user cannot see them.
export async function listSaved(user: User): Promise<MessageRefPayload[]> {
  const saved = await SavedMessage.query().where('user_id', user.id).orderBy('id', 'desc')
  const ids = saved.map((row) => Number(row.messageId))
  if (!ids.length) return []
  const rows = await messages.query().whereIn('id', ids).where(visibleTo(user.id))
  const byId = new Map(rows.map((row) => [Number(row.id), row]))
  return ids.flatMap((id) => {
    const message = byId.get(id)
    return message ? [toMessageRefPayload(message)] : []
  })
}

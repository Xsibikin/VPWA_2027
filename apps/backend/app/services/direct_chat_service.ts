import { DateTime } from 'luxon'
import { Exception } from '@adonisjs/core/exceptions'
import db from '@adonisjs/lucid/services/db'
import DirectChat from '#models/direct_chat'
import DirectChatMember from '#models/direct_chat_member'
import User from '#models/user'
import { type DmPayload, toUserPayload } from '#transformers/payloads'

// Direct messages: private conversations of two users, outside of any channel.
// Same structure as channel_service.ts; controllers and the socket channel only call these.

const fail = (message: string, status = 403) => new Exception(message, { status })

export const dmMembership = (chatId: number, userId: number) =>
  DirectChatMember.query().where('direct_chat_id', chatId).where('user_id', userId).first()

export const isDmMember = async (chatId: number, userId: number) =>
  !!(await dmMembership(chatId, userId))

// The direct message, if the user is one of its two participants.
export async function memberDirectChat(chatId: number, user: User) {
  const chat = await DirectChat.find(chatId)
  if (!chat || !(await isDmMember(chat.id, user.id)))
    throw fail('This conversation is not available.')
  return chat
}

// The other participant.
export async function partnerOf(chatId: number, userId: number) {
  const row = await DirectChatMember.query()
    .where('direct_chat_id', chatId)
    .whereNot('user_id', userId)
    .firstOrFail()
  return User.findOrFail(row.userId)
}

async function unreadCount(chatId: number, userId: number, lastReadAt: DateTime | null) {
  const query = db
    .from('messages')
    .where('direct_chat_id', chatId)
    .whereNull('parent_id')
    .whereNot('sender_id', userId)
  if (lastReadAt) query.where('created_at', '>', lastReadAt.toJSDate())
  const [row] = await query.count('* as total')
  return Number(row.total)
}

export async function dmPayload(chat: DirectChat, userId: number): Promise<DmPayload> {
  const row = await dmMembership(chat.id, userId)
  return {
    id: chat.id,
    user: toUserPayload(await partnerOf(chat.id, userId)),
    unreadCount: row ? await unreadCount(chat.id, userId, row.lastReadAt) : 0,
    favorite: row?.favorite ?? false,
    lastActivity: (chat.updatedAt ?? chat.createdAt).toISO()!,
  }
}

// The sidebar list: conversations that have at least one message, the most recent first.
// An opened but still empty conversation is only in the list of the user who opened it.
export async function listDirectChats(user: User): Promise<DmPayload[]> {
  const chats = await DirectChat.query()
    .whereHas('users', (query) => query.where('users.id', user.id))
    .whereHas('messages', () => {})
    .orderByRaw('coalesce(updated_at, created_at) desc')
  return Promise.all(chats.map((chat) => dmPayload(chat, user.id)))
}

// "New message" dialog: the existing conversation with that user, or a new one.
export async function openDirectChat(user: User, otherId: number) {
  if (otherId === user.id) throw fail('You cannot send a direct message to yourself.', 422)
  const other = await User.find(otherId)
  if (!other) throw fail('User not found.', 404)
  const existing = await db
    .from('direct_chat_members as mine')
    .join('direct_chat_members as theirs', 'mine.direct_chat_id', 'theirs.direct_chat_id')
    .where('mine.user_id', user.id)
    .where('theirs.user_id', other.id)
    .select('mine.direct_chat_id as id')
    .first()
  if (existing) return DirectChat.findOrFail(existing.id)
  return db.transaction(async (trx) => {
    const chat = await DirectChat.create({}, { client: trx })
    await DirectChatMember.createMany(
      [user.id, other.id].map((userId) => ({
        directChatId: chat.id,
        userId,
        favorite: false,
        lastReadAt: DateTime.now(),
      })),
      { client: trx }
    )
    return chat
  })
}

export async function markDirectChatRead(user: User, chatId: number) {
  await DirectChatMember.query()
    .where('direct_chat_id', chatId)
    .where('user_id', user.id)
    .update({ last_read_at: DateTime.now().toJSDate() })
}

export async function toggleDirectChatFavorite(user: User, chatId: number) {
  await memberDirectChat(chatId, user)
  const row = (await dmMembership(chatId, user.id))!
  row.favorite = !row.favorite
  await row.save()
  return row.favorite
}

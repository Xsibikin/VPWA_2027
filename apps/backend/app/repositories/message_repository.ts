import { DateTime } from 'luxon'
import Channel from '#models/channel'
import DirectChat from '#models/direct_chat'
import Message from '#models/message'
import User from '#models/user'
import { type MessagePayload, toMessagePayload } from '#transformers/payloads'

const PAGE_SIZE = 30

// Where a message lives: a channel or a direct message.
export type Conversation = { channelId: number } | { directChatId: number }
const column = (conversation: Conversation) =>
  'channelId' in conversation ? 'channel_id' : 'direct_chat_id'
const idOf = (conversation: Conversation) =>
  'channelId' in conversation ? conversation.channelId : conversation.directChatId

// Database access for messages, kept out of the socket channel class
// (same idea as MessageRepository in Slek Lite part 3).
export default class MessageRepository {
  // Messages with everything the client shows next to the text: mentions, reactions and the
  // number of thread replies (three queries per page, not three per message).
  query() {
    return Message.query().preload('mentions').preload('reactions').withCount('replies')
  }

  // One message ready to be sent to the client, or null.
  async find(id: number): Promise<MessagePayload | null> {
    const message = await this.query().where('id', id).first()
    return message && toMessagePayload(message)
  }

  // One page of the history: the newest messages, or the ones older than `before` (use case 7).
  // Thread replies are not part of the history; they are listed under their parent.
  async page(
    conversation: Conversation,
    before?: number
  ): Promise<{ items: MessagePayload[]; hasMore: boolean }> {
    const query = this.query()
      .where(column(conversation), idOf(conversation))
      .whereNull('parent_id')
      .orderBy('id', 'desc')
      .limit(PAGE_SIZE + 1)
    if (before) query.where('id', '<', before)
    const rows = await query
    return {
      items: rows.slice(0, PAGE_SIZE).reverse().map(toMessagePayload),
      hasMore: rows.length > PAGE_SIZE,
    }
  }

  // All replies of a thread, the oldest first.
  async replies(parentId: number): Promise<MessagePayload[]> {
    const rows = await this.query().where('parent_id', parentId).orderBy('id', 'asc')
    return rows.map(toMessagePayload)
  }

  // Saves the message, links the @mentioned users (use case 6) and refreshes the last activity
  // of the conversation (the 30-day rule of use case 2; the order of direct messages).
  // With `parentId` the message is a reply in the thread of that message.
  async create(
    conversation: Conversation,
    sender: User,
    content: string,
    parentId?: number
  ): Promise<MessagePayload> {
    const message = await Message.create({
      ...conversation,
      senderId: sender.id,
      content,
      parentId: parentId ?? null,
    })
    const nicks = [...content.matchAll(/@([\w-]+)/g)].map((match) => match[1].toLowerCase())
    if (nicks.length) {
      const mentioned = await User.query().whereIn('nick', nicks)
      await message.related('mentions').attach(mentioned.map((user) => user.id))
    }
    if ('channelId' in conversation)
      await Channel.query()
        .where('id', conversation.channelId)
        .update({ last_activity_at: DateTime.now().toJSDate() })
    else
      await DirectChat.query()
        .where('id', conversation.directChatId)
        .update({ updated_at: DateTime.now().toJSDate() })
    return (await this.find(Number(message.id)))!
  }
}

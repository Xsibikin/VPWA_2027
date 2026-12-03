import { inject } from '@adonisjs/core'
import { BaseChannel, SocketResponseError } from '@rlanz/socket'
import { onMessage } from '@rlanz/socket/decorators'
import type { AuthenticatedSocket, MiddlewareContext } from '@rlanz/socket/types'
import type User from '#models/user'
import MessageRepository from '#repositories/message_repository'
import { isUserOffline, notifyUser } from '#services/channel_service'
import { dmPayload, isDmMember, memberDirectChat, partnerOf } from '#services/direct_chat_service'

const MAX_DRAFT = 4000

// Messages of one direct message over the websocket, "dms/:id", with the same events as
// MessageChannel. The other participant may not have this conversation open (or even listed),
// so what they should receive goes to their personal channel "users/:id" instead of a broadcast.
@inject()
export default class DirectChatChannel extends BaseChannel<User> {
  static pattern = 'dms/:id'

  static middlewares = [
    async (ctx: MiddlewareContext<User>, next: () => Promise<void>) => {
      if (!(await isDmMember(Number(ctx.params.id), ctx.socket.getUserOrFail().id)))
        throw new SocketResponseError('This conversation is not available.')
      await next()
    },
  ]

  constructor(private messages: MessageRepository) {
    super()
  }

  private get chatId() {
    return Number(this.params.id)
  }

  @onMessage('loadMessages')
  async loadMessages(socket: AuthenticatedSocket<User>, data?: { before?: number }) {
    await memberDirectChat(this.chatId, socket.getUserOrFail())
    return this.messages.page({ directChatId: this.chatId }, data?.before)
  }

  @onMessage('addMessage')
  async addMessage(socket: AuthenticatedSocket<User>, content: unknown) {
    const user = socket.getUserOrFail()
    const chat = await memberDirectChat(this.chatId, user)
    const text = typeof content === 'string' ? content.trim() : ''
    if (!text) throw new SocketResponseError('Write a message first.')
    const message = await this.messages.create({ directChatId: chat.id }, user, text)
    await chat.refresh()
    const partner = await partnerOf(chat.id, user.id)
    await notifyUser(partner.id, 'directMessage', {
      dm: await dmPayload(chat, partner.id),
      message,
    })
    await notifyUser(
      user.id,
      'directMessage',
      { dm: await dmPayload(chat, user.id), message },
      socket.id
    )
    return message
  }

  // Use case 11 in a direct message: the draft goes to the other participant only.
  @onMessage('typing')
  async typing(socket: AuthenticatedSocket<User>, draft: unknown) {
    const user = socket.getUserOrFail()
    await memberDirectChat(this.chatId, user)
    const text = typeof draft === 'string' ? draft.slice(0, MAX_DRAFT) : ''
    if (text && (await isUserOffline(user.id))) return
    const partner = await partnerOf(this.chatId, user.id)
    await notifyUser(partner.id, 'dmTyping', { dmId: this.chatId, userId: user.id, draft: text })
  }
}

import { inject } from '@adonisjs/core'
import { BaseChannel, SocketResponseError } from '@rlanz/socket'
import { onMessage } from '@rlanz/socket/decorators'
import type { AuthenticatedSocket, MiddlewareContext } from '@rlanz/socket/types'
import type User from '#models/user'
import MessageRepository from '#repositories/message_repository'
import { isMember } from '#services/channel_service'
import type { MessagePayload } from '#transformers/payloads'

type ServerEvents = {
  message: MessagePayload
  typing: { userId: number; draft: string }
}

const MAX_DRAFT = 4000

// Messages of one channel over the websocket (use cases 3, 6 and 7).
// Based on MessageChannel from Slek Lite part 3; the channel is addressed by id
// and only active (not banned) members may subscribe or send.
@inject()
export default class MessageChannel extends BaseChannel<User, ServerEvents> {
  static pattern = 'channels/:id'

  static middlewares = [
    async (ctx: MiddlewareContext<User>, next: () => Promise<void>) => {
      const user = ctx.socket.getUserOrFail()
      if (!(await isMember(Number(ctx.params.id), user.id)))
        throw new SocketResponseError('You are not a member of this channel.')
      await next()
    },
  ]

  constructor(private messages: MessageRepository) {
    super()
  }

  private async member(socket: AuthenticatedSocket<User>) {
    const user = socket.getUserOrFail()
    // checked on every event: the user may have been kicked since subscribing
    if (!(await isMember(Number(this.params.id), user.id)))
      throw new SocketResponseError('You are not a member of this channel.')
    return user
  }

  @onMessage('loadMessages')
  async loadMessages(socket: AuthenticatedSocket<User>, data?: { before?: number }) {
    await this.member(socket)
    return this.messages.page({ channelId: Number(this.params.id) }, data?.before)
  }

  @onMessage('addMessage')
  async addMessage(socket: AuthenticatedSocket<User>, content: unknown) {
    const user = await this.member(socket)
    const text = typeof content === 'string' ? content.trim() : ''
    if (!text) throw new SocketResponseError('Write a message first.')
    const message = await this.messages.create({ channelId: Number(this.params.id) }, user, text)
    // to everyone else in the channel; the sender gets it back as the acknowledgement
    this.broadcastExcept(socket.id, 'message', message)
    return message
  }

  // Use case 11: the text being typed goes to the other members of the channel, an empty
  // draft means the user stopped typing. Slek Lite suggests a client whisper for this; going
  // through the server instead lets it attach the real sender, so nobody can type "as" someone else.
  @onMessage('typing')
  async typing(socket: AuthenticatedSocket<User>, draft: unknown) {
    const user = await this.member(socket)
    const text = typeof draft === 'string' ? draft.slice(0, MAX_DRAFT) : ''
    this.broadcastExcept(socket.id, 'typing', { userId: user.id, draft: text })
  }
}

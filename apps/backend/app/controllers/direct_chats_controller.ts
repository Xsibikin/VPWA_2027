import type { HttpContext } from '@adonisjs/core/http'
import * as directChats from '#services/direct_chat_service'
import { openDirectChatValidator } from '#validators/direct_chat'

// Same envelope as ctx.serialize() puts around transformers: { data: ... }
const data = <T>(value: T) => ({ data: value })

// HTTP side of direct messages: the sidebar list, starting a conversation, read and favorite.
// The messages themselves go over the websocket (app/channels/direct_chat_channel.ts).
export default class DirectChatsController {
  async index({ auth }: HttpContext) {
    return data(await directChats.listDirectChats(auth.getUserOrFail()))
  }

  async store({ auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { userId } = await request.validateUsing(openDirectChatValidator)
    const chat = await directChats.openDirectChat(user, userId)
    return data(await directChats.dmPayload(chat, user.id))
  }

  async read({ auth, params }: HttpContext) {
    const user = auth.getUserOrFail()
    await directChats.memberDirectChat(Number(params.id), user)
    await directChats.markDirectChatRead(user, Number(params.id))
    return { message: 'Read' }
  }

  async favorite({ auth, params }: HttpContext) {
    const favorite = await directChats.toggleDirectChatFavorite(
      auth.getUserOrFail(),
      Number(params.id)
    )
    return data({ favorite })
  }
}

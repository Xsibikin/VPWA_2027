import type { HttpContext } from '@adonisjs/core/http'
import * as messages from '#services/message_service'
import { reactionValidator, replyValidator } from '#validators/message'

// Same envelope as ctx.serialize() puts around transformers: { data: ... }
const data = <T>(value: T) => ({ data: value })

// HTTP side of single messages: reactions, thread replies and saved messages. The other members
// of the conversation get the changes live over their personal socket channel "users/:id".
export default class MessagesController {
  async react({ auth, params, request }: HttpContext) {
    const { emoji } = await request.validateUsing(reactionValidator)
    return data(await messages.toggleReaction(auth.getUserOrFail(), Number(params.id), emoji))
  }

  async replies({ auth, params }: HttpContext) {
    return data(await messages.threadReplies(auth.getUserOrFail(), Number(params.id)))
  }

  async reply({ auth, params, request }: HttpContext) {
    const { content } = await request.validateUsing(replyValidator)
    return data(await messages.addReply(auth.getUserOrFail(), Number(params.id), content))
  }

  async save({ auth, params }: HttpContext) {
    const saved = await messages.toggleSaved(auth.getUserOrFail(), Number(params.id))
    return data({ saved })
  }

  async saved({ auth }: HttpContext) {
    return data(await messages.listSaved(auth.getUserOrFail()))
  }

  async threads({ auth }: HttpContext) {
    return data(await messages.listThreads(auth.getUserOrFail()))
  }
}

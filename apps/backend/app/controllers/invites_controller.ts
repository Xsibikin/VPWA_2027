import type { HttpContext } from '@adonisjs/core/http'
import * as channels from '#services/channel_service'

// Same envelope as ctx.serialize() puts around transformers: { data: ... }
const data = <T>(value: T) => ({ data: value })

// Pending invitations of the signed-in user (highlighted at the top of the channel list)
export default class InvitesController {
  async index({ auth }: HttpContext) {
    return data(await channels.listInvites(auth.getUserOrFail()))
  }

  async accept({ auth, params }: HttpContext) {
    const user = auth.getUserOrFail()
    const channel = await channels.acceptInvite(user, Number(params.id))
    return data(await channels.channelPayload(channel, user.id))
  }

  async decline({ auth, params }: HttpContext) {
    await channels.declineInvite(auth.getUserOrFail(), Number(params.id))
    return { message: 'Invitation declined' }
  }
}

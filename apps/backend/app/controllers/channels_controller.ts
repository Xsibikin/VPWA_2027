import type { HttpContext } from '@adonisjs/core/http'
import * as channels from '#services/channel_service'
import { toUserPayload } from '#transformers/payloads'
import { createChannelValidator, joinChannelValidator, nickValidator } from '#validators/channel'

// Same envelope as ctx.serialize() puts around transformers: { data: ... }
const data = <T>(value: T) => ({ data: value })

// HTTP side of channels: the list, the sidebar actions and the commands typed into the command
// line. The rules themselves are in app/services/channel_service.ts.
export default class ChannelsController {
  async index({ auth }: HttpContext) {
    return data(await channels.listChannels(auth.getUserOrFail()))
  }

  async store({ auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { name, topic, type } = await request.validateUsing(createChannelValidator)
    const channel = await channels.createChannel(user, name, topic ?? '', type)
    return data(await channels.channelPayload(channel, user.id))
  }

  // /join channelName [private]
  async join({ auth, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { name, isPrivate } = await request.validateUsing(joinChannelValidator)
    const { channel, created } = await channels.joinChannel(user, name, isPrivate)
    return data({ channel: await channels.channelPayload(channel, user.id), created })
  }

  // /cancel
  async leave({ auth, params }: HttpContext) {
    return data(await channels.leaveChannel(auth.getUserOrFail(), Number(params.id)))
  }

  // /quit
  async destroy({ auth, params }: HttpContext) {
    await channels.closeChannel(auth.getUserOrFail(), Number(params.id))
    return { message: 'Channel closed' }
  }

  // /list
  async members({ auth, params }: HttpContext) {
    const users = await channels.channelMembers(auth.getUserOrFail(), Number(params.id))
    return data(users.map(toUserPayload))
  }

  // /invite nickName
  async invite({ auth, params, request }: HttpContext) {
    const { nick } = await request.validateUsing(nickValidator)
    const user = await channels.inviteUser(auth.getUserOrFail(), Number(params.id), nick)
    return data(toUserPayload(user))
  }

  // /revoke nickName
  async revoke({ auth, params, request }: HttpContext) {
    const { nick } = await request.validateUsing(nickValidator)
    const user = await channels.revokeUser(auth.getUserOrFail(), Number(params.id), nick)
    return data(toUserPayload(user))
  }

  // /kick nickName
  async kick({ auth, params, request }: HttpContext) {
    const { nick } = await request.validateUsing(nickValidator)
    return data(await channels.kickUser(auth.getUserOrFail(), Number(params.id), nick))
  }

  async read({ auth, params }: HttpContext) {
    await channels.markRead(auth.getUserOrFail(), Number(params.id))
    return { message: 'Marked as read' }
  }

  async favorite({ auth, params }: HttpContext) {
    return data({
      favorite: await channels.toggleFavorite(auth.getUserOrFail(), Number(params.id)),
    })
  }
}

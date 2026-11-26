import { BaseChannel, SocketResponseError } from '@rlanz/socket'
import type { MiddlewareContext } from '@rlanz/socket/types'
import type User from '#models/user'
import type { UserEvents } from '#services/channel_service'

// Personal channel of one user, "users/:id". The server pushes here what concerns the user
// but happens outside the channels they are subscribed to: an invitation (it is highlighted
// and pinned in the list, use case 2) or being removed from a channel (kicked, revoked, closed).
export default class UserChannel extends BaseChannel<User, UserEvents> {
  static pattern = 'users/:id'

  static middlewares = [
    async (ctx: MiddlewareContext<User>, next: () => Promise<void>) => {
      if (ctx.params.id !== String(ctx.socket.getUserOrFail().id))
        throw new SocketResponseError('You can only listen to your own channel.')
      await next()
    },
  ]
}

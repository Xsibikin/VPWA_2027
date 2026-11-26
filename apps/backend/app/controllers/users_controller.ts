import User from '#models/user'
import { toUserPayload } from '#transformers/payloads'

// Same envelope as ctx.serialize() puts around transformers: { data: ... }
const data = <T>(value: T) => ({ data: value })

export default class UsersController {
  // Everyone in the workspace: the client resolves message authors and nicknames from it
  async index() {
    const users = await User.query().orderBy('nick')
    return data(users.map(toUserPayload))
  }
}

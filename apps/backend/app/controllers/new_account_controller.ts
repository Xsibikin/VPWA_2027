import { DateTime } from 'luxon'
import User from '#models/user'
import Channel from '#models/channel'
import { signupValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'

export default class NewAccountController {
  // Registration (use case 1). The new user joins #general (as in Slek Lite part 2)
  // and is signed in right away, so the client can open the chat without another login.
  async store({ request, auth, serialize }: HttpContext) {
    const data = await request.validateUsing(signupValidator)

    const user = await User.create({ ...data, state: 'Online', mentionOnlyNotif: false })
    const general = await Channel.findBy('name', 'general')
    if (general)
      await user.related('channels').attach({
        [general.id]: { banned: false, favorite: false, last_read_at: DateTime.now().toJSDate() },
      })
    await auth.use('web').login(user)

    return serialize({ user: UserTransformer.transform(user) })
  }
}

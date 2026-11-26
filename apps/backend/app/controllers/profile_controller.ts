import UserTransformer from '#transformers/user_transformer'
import { settingsValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class ProfileController {
  // The signed-in user (the client calls it on start to restore the session)
  async show({ auth, serialize }: HttpContext) {
    return serialize(UserTransformer.transform(auth.getUserOrFail()))
  }

  // Status (Online / DND / Offline) and "notify me about mentions only"
  async update({ auth, request, serialize }: HttpContext) {
    const user = auth.getUserOrFail()
    user.merge(await request.validateUsing(settingsValidator))
    await user.save()
    return serialize(UserTransformer.transform(user))
  }
}

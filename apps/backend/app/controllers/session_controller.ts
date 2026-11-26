import User from '#models/user'
import { loginValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import UserTransformer from '#transformers/user_transformer'

// Login and logout with the session guard (Slek Lite part 2).
export default class SessionController {
  /**
   * Verify credentials and login the user using the session guard.
   * The session id is stored in an encrypted, httpOnly cookie
   * which the browser sends with every subsequent request.
   */
  async store({ request, auth, serialize }: HttpContext) {
    const { email, password } = await request.validateUsing(loginValidator)

    const user = await User.verifyCredentials(email, password)
    await auth.use('web').login(user)

    return serialize({ user: UserTransformer.transform(user) })
  }

  /**
   * Logout the user by destroying the session
   */
  async destroy({ auth }: HttpContext) {
    await auth.use('web').logout()

    return { message: 'Logged out successfully' }
  }
}

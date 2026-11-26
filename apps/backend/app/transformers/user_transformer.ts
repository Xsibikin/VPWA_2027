import type User from '#models/user'
import { BaseTransformer } from '@adonisjs/core/transformers'

// Attributes of the signed-in user sent to the client (never the password).
export default class UserTransformer extends BaseTransformer<User> {
  toObject() {
    return this.pick(this.resource, [
      'id',
      'name',
      'lastName',
      'nick',
      'email',
      'state',
      'mentionOnlyNotif',
    ])
  }
}

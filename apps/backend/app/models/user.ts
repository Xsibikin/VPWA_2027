import { UserSchema } from '#database/schema'
import hash from '@adonisjs/core/services/hash'
import { compose } from '@adonisjs/core/helpers'
import { withAuthFinder } from '@adonisjs/auth/mixins/lucid'
import { manyToMany } from '@adonisjs/lucid/orm'
import type { ManyToMany } from '@adonisjs/lucid/types/relations'
import Channel from '#models/channel'

// The hash service is resolved lazily (() => hash.use()), because socket channels (and so this
// model) are imported by the @rlanz/socket provider before the application is booted
// (Slek Lite part 1).
export default class User extends compose(
  UserSchema,
  withAuthFinder(() => hash.use())
) {
  @manyToMany(() => Channel, {
    pivotTable: 'channel_users',
    pivotColumns: ['banned', 'favorite', 'last_read_at'],
    pivotTimestamps: true,
  })
  declare channels: ManyToMany<typeof Channel>
}

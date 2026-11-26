import { DirectChatSchema } from '#database/schema'
import { hasMany, manyToMany } from '@adonisjs/lucid/orm'
import type { HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Message from '#models/message'
import User from '#models/user'

// A direct message: a conversation of exactly two users (direct_chats + direct_chat_members).
export default class DirectChat extends DirectChatSchema {
  @manyToMany(() => User, {
    pivotTable: 'direct_chat_members',
    pivotColumns: ['favorite', 'last_read_at'],
    pivotTimestamps: true,
  })
  declare users: ManyToMany<typeof User>

  @hasMany(() => Message, { foreignKey: 'directChatId' })
  declare messages: HasMany<typeof Message>
}

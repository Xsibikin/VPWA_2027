import { MessageSchema } from '#database/schema'
import { belongsTo, hasMany, manyToMany } from '@adonisjs/lucid/orm'
import type { BelongsTo, HasMany, ManyToMany } from '@adonisjs/lucid/types/relations'
import Channel from '#models/channel'
import DirectChat from '#models/direct_chat'
import Reaction from '#models/reaction'
import User from '#models/user'

export default class Message extends MessageSchema {
  @belongsTo(() => User, { foreignKey: 'senderId' })
  declare author: BelongsTo<typeof User>

  @belongsTo(() => Channel, { foreignKey: 'channelId' })
  declare channel: BelongsTo<typeof Channel>

  @belongsTo(() => DirectChat, { foreignKey: 'directChatId' })
  declare directChat: BelongsTo<typeof DirectChat>

  // users addressed with @nick in the text
  @manyToMany(() => User, {
    pivotTable: 'message_mentions',
    pivotForeignKey: 'message_id',
    pivotRelatedForeignKey: 'mentioned_id',
  })
  declare mentions: ManyToMany<typeof User>

  @hasMany(() => Reaction, { foreignKey: 'messageId' })
  declare reactions: HasMany<typeof Reaction>

  // the answers in the thread started by this message
  @hasMany(() => Message, { foreignKey: 'parentId' })
  declare replies: HasMany<typeof Message>
}

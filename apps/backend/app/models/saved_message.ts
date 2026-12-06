import { SavedMessageSchema } from '#database/schema'
import { belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import Message from '#models/message'

// A message a user bookmarked ("Saved for later"); visible only to that user.
export default class SavedMessage extends SavedMessageSchema {
  @belongsTo(() => Message, { foreignKey: 'messageId' })
  declare message: BelongsTo<typeof Message>
}

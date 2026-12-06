import vine from '@vinejs/vine'

// POST /messages/:id/reactions - add or remove one emoji
export const reactionValidator = vine.create({
  emoji: vine.string().trim().minLength(1).maxLength(16),
})

// POST /messages/:id/replies - a reply in the thread of the message
export const replyValidator = vine.create({
  content: vine.string().trim().minLength(1).maxLength(4000),
})

import vine from '@vinejs/vine'

// POST /dms - start (or reopen) the direct message with a user
export const openDirectChatValidator = vine.create({
  userId: vine.number().positive(),
})

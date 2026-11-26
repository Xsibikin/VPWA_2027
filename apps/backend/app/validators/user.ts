import vine from '@vinejs/vine'

/**
 * Shared rules for email and password.
 */
const email = () => vine.string().trim().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(64)

/**
 * Self-signup (use case 1): first name, last name, nickname and email.
 * The nickname is stored in lower case, so @mentions and commands match it exactly.
 */
export const signupValidator = vine.create({
  name: vine.string().trim().minLength(1).maxLength(255),
  lastName: vine.string().trim().minLength(1).maxLength(255),
  nick: vine
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[\w-]+$/)
    .maxLength(32)
    .unique({ table: 'users', column: 'nick' }),
  email: email().unique({ table: 'users', column: 'email' }),
  password: password(),
})

/**
 * Validator to use before validating user credentials
 * during login
 */
export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/**
 * Status and notification preferences (use cases 8 and 9).
 */
export const settingsValidator = vine.create({
  state: vine.enum(['Online', 'DND', 'Offline']).optional(),
  mentionOnlyNotif: vine.boolean().optional(),
})

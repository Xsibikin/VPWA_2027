import vine from '@vinejs/vine'

const channelName = () => vine.string().trim().minLength(1).maxLength(80)

// "Create channel" dialog in the sidebar
export const createChannelValidator = vine.create({
  name: channelName(),
  topic: vine.string().trim().maxLength(255).optional(),
  type: vine.enum(['public', 'private']),
})

// /join channelName [private]
export const joinChannelValidator = vine.create({
  name: channelName(),
  isPrivate: vine.boolean(),
})

// /invite, /revoke, /kick nickName
export const nickValidator = vine.create({
  nick: vine.string().trim().minLength(1).maxLength(33),
})

import { ChannelUserSchema } from '#database/schema'

// One row of the channel_users pivot table: a user's membership in a channel.
// Used directly when we need its own columns (banned, favorite, last_read_at).
export default class ChannelUser extends ChannelUserSchema {}

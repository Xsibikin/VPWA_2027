import { DirectChatMemberSchema } from '#database/schema'

// One participant of a direct message, with their own favorite flag and read position.
export default class DirectChatMember extends DirectChatMemberSchema {}

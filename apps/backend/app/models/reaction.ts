import { ReactionSchema } from '#database/schema'

// One emoji one user put on a message; the same user can add several different emojis.
export default class Reaction extends ReactionSchema {}

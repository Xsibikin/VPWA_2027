import { VoteKickSchema } from '#database/schema'
import { hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
import VoteKickVoter from '#models/vote_kick_voter'

// A running vote to kick `targetId` out of a public channel.
export default class VoteKick extends VoteKickSchema {
  @hasMany(() => VoteKickVoter, { foreignKey: 'voteKickId' })
  declare voters: HasMany<typeof VoteKickVoter>
}

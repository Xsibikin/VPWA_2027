import { BaseSchema } from '@adonisjs/lucid/schema'

// /kick in a public channel: members vote, the third vote bans the target.
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('vote_kicks', (table) => {
      table.increments('id')
      table
        .integer('channel_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('channels')
        .onDelete('CASCADE')
      table
        .integer('target_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.unique(['channel_id', 'target_id'])

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.schema.createTable('vote_kick_voters', (table) => {
      table.increments('id')
      table
        .integer('vote_kick_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('vote_kicks')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.unique(['vote_kick_id', 'user_id'])

      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable('vote_kick_voters')
    this.schema.dropTable('vote_kicks')
  }
}

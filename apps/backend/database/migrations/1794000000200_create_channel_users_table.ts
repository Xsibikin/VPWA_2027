import { BaseSchema } from '@adonisjs/lucid/schema'

// Membership of a user in a channel (M:N pivot table, see Slek Lite part 1).
export default class extends BaseSchema {
  protected tableName = 'channel_users'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table
        .integer('channel_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('channels')
        .onDelete('CASCADE')
      // a permanently kicked user keeps the row with banned = true, so /join can refuse him
      table.boolean('banned').notNullable().defaultTo(false)
      table.boolean('favorite').notNullable().defaultTo(false)
      // unread messages are the ones newer than this
      table.timestamp('last_read_at').nullable()
      table.unique(['user_id', 'channel_id'])

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}

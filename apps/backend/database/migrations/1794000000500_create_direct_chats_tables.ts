import { BaseSchema } from '@adonisjs/lucid/schema'

// A direct message is a conversation of exactly two users (see docs/data_model_v2.jpg).
export default class extends BaseSchema {
  async up() {
    this.schema.createTable('direct_chats', (table) => {
      table.increments('id')
      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })

    this.schema.createTable('direct_chat_members', (table) => {
      table.increments('id')
      table
        .integer('direct_chat_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('direct_chats')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.boolean('favorite').notNullable().defaultTo(false)
      table.timestamp('last_read_at').nullable()
      table.unique(['direct_chat_id', 'user_id'])

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
  }

  async down() {
    this.schema.dropTable('direct_chat_members')
    this.schema.dropTable('direct_chats')
  }
}

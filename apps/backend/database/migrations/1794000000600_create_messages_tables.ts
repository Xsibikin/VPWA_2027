import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.createTable('messages', (table) => {
      // growing ids let the client page the history: "30 messages with id < X"
      table.bigIncrements('id')
      table
        .integer('channel_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('channels')
        .onDelete('CASCADE')
      table
        .integer('direct_chat_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('direct_chats')
        .onDelete('CASCADE')
      table
        .integer('sender_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      // a reply in a thread points to its parent message
      table
        .bigInteger('parent_id')
        .unsigned()
        .nullable()
        .references('id')
        .inTable('messages')
        .onDelete('CASCADE')
      table.text('content').notNullable()
      table.timestamp('edited_at').nullable()
      table.index(['channel_id', 'id'])

      table.timestamp('created_at').notNullable()
      table.timestamp('updated_at').nullable()
    })
    // a message belongs to exactly one of: a channel, a direct chat
    this.schema.raw(
      'ALTER TABLE messages ADD CONSTRAINT messages_one_conversation CHECK ((channel_id IS NULL) <> (direct_chat_id IS NULL))'
    )

    this.schema.createTable('message_mentions', (table) => {
      table.increments('id')
      table
        .bigInteger('message_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('messages')
        .onDelete('CASCADE')
      table
        .integer('mentioned_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.unique(['message_id', 'mentioned_id'])
    })

    this.schema.createTable('reactions', (table) => {
      table.increments('id')
      table
        .bigInteger('message_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('messages')
        .onDelete('CASCADE')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table.string('emoji', 16).notNullable()
      table.unique(['message_id', 'user_id', 'emoji'])
      table.timestamp('created_at').notNullable()
    })

    this.schema.createTable('saved_messages', (table) => {
      table.increments('id')
      table
        .integer('user_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('users')
        .onDelete('CASCADE')
      table
        .bigInteger('message_id')
        .unsigned()
        .notNullable()
        .references('id')
        .inTable('messages')
        .onDelete('CASCADE')
      table.unique(['user_id', 'message_id'])
      table.timestamp('created_at').notNullable()
    })
  }

  async down() {
    this.schema.dropTable('saved_messages')
    this.schema.dropTable('reactions')
    this.schema.dropTable('message_mentions')
    this.schema.dropTable('messages')
  }
}

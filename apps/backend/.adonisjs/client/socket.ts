export interface AppSocket {

  readonly channels: {

    readonly 'dms/:id': {

      readonly params: {

        readonly 'id': string | number

      }

      readonly channel: typeof import('#channels/direct_chat_channel').default

      readonly handlers: {

        readonly 'loadMessages': 'loadMessages'

        readonly 'addMessage': 'addMessage'

        readonly 'typing': 'typing'

      }

    }

    readonly 'channels/:id': {

      readonly params: {

        readonly 'id': string | number

      }

      readonly channel: typeof import('#channels/message_channel').default

      readonly handlers: {

        readonly 'loadMessages': 'loadMessages'

        readonly 'addMessage': 'addMessage'

        readonly 'typing': 'typing'

      }

    }

    readonly 'users/:id': {

      readonly params: {

        readonly 'id': string | number

      }

      readonly channel: typeof import('#channels/user_channel').default

      readonly handlers: {

      }

    }

  }

}


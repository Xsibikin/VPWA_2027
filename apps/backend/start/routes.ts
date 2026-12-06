/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| HTTP routes of the API. Messages go over the websocket instead
| (app/channels/message_channel.ts, app/channels/direct_chat_channel.ts).
|
*/

import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import { controllers } from '#generated/controllers'

router.get('/', () => {
  return { hello: 'world' }
})

router
  .group(() => {
    router
      .group(() => {
        router.post('signup', [controllers.NewAccount, 'store'])
        router.post('login', [controllers.Session, 'store'])
      })
      .prefix('auth')
      .as('auth')

    router
      .group(() => {
        router.get('account/profile', [controllers.Profile, 'show'])
        router.patch('account/settings', [controllers.Profile, 'update'])
        router.post('account/logout', [controllers.Session, 'destroy'])

        router.get('users', [controllers.Users, 'index'])

        router.get('channels', [controllers.Channels, 'index'])
        router.post('channels', [controllers.Channels, 'store'])
        router.post('channels/join', [controllers.Channels, 'join'])
        router.delete('channels/:id', [controllers.Channels, 'destroy'])
        router.post('channels/:id/leave', [controllers.Channels, 'leave'])
        router.get('channels/:id/members', [controllers.Channels, 'members'])
        router.post('channels/:id/invite', [controllers.Channels, 'invite'])
        router.post('channels/:id/revoke', [controllers.Channels, 'revoke'])
        router.post('channels/:id/kick', [controllers.Channels, 'kick'])
        router.post('channels/:id/read', [controllers.Channels, 'read'])
        router.post('channels/:id/favorite', [controllers.Channels, 'favorite'])

        router.get('dms', [controllers.DirectChats, 'index'])
        router.post('dms', [controllers.DirectChats, 'store'])
        router.post('dms/:id/read', [controllers.DirectChats, 'read'])
        router.post('dms/:id/favorite', [controllers.DirectChats, 'favorite'])

        router.post('messages/:id/reactions', [controllers.Messages, 'react'])
        router.get('messages/:id/replies', [controllers.Messages, 'replies'])
        router.post('messages/:id/replies', [controllers.Messages, 'reply'])
        router.post('messages/:id/save', [controllers.Messages, 'save'])
        router.get('saved', [controllers.Messages, 'saved'])
        router.get('threads', [controllers.Messages, 'threads'])

        router.get('invites', [controllers.Invites, 'index'])
        router.post('invites/:id/accept', [controllers.Invites, 'accept'])
        router.post('invites/:id/decline', [controllers.Invites, 'decline'])
      })
      .use(middleware.auth())
  })
  .prefix('/api/v1')

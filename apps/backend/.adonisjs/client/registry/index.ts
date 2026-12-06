/* eslint-disable prettier/prettier */
import type { AdonisEndpoint } from '@tuyau/core/types'
import type { Registry } from './schema.d.ts'
import type { ApiDefinition } from './tree.d.ts'

export type { Route, Path } from './schema.d.ts'

const placeholder: any = {}

const routes = {
  'auth.new_account.store': {
    methods: ["POST"],
    pattern: '/api/v1/auth/signup',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"signup"]],
    types: placeholder as Registry['auth.new_account.store']['types'],
  },
  'auth.session.store': {
    methods: ["POST"],
    pattern: '/api/v1/auth/login',
    tokens: [[0,"api"],[0,"v1"],[0,"auth"],[0,"login"]],
    types: placeholder as Registry['auth.session.store']['types'],
  },
  'profile.show': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/account/profile',
    tokens: [[0,"api"],[0,"v1"],[0,"account"],[0,"profile"]],
    types: placeholder as Registry['profile.show']['types'],
  },
  'profile.update': {
    methods: ["PATCH"],
    pattern: '/api/v1/account/settings',
    tokens: [[0,"api"],[0,"v1"],[0,"account"],[0,"settings"]],
    types: placeholder as Registry['profile.update']['types'],
  },
  'session.destroy': {
    methods: ["POST"],
    pattern: '/api/v1/account/logout',
    tokens: [[0,"api"],[0,"v1"],[0,"account"],[0,"logout"]],
    types: placeholder as Registry['session.destroy']['types'],
  },
  'users.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/users',
    tokens: [[0,"api"],[0,"v1"],[0,"users"]],
    types: placeholder as Registry['users.index']['types'],
  },
  'channels.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/channels',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"]],
    types: placeholder as Registry['channels.index']['types'],
  },
  'channels.store': {
    methods: ["POST"],
    pattern: '/api/v1/channels',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"]],
    types: placeholder as Registry['channels.store']['types'],
  },
  'channels.join': {
    methods: ["POST"],
    pattern: '/api/v1/channels/join',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[0,"join"]],
    types: placeholder as Registry['channels.join']['types'],
  },
  'channels.destroy': {
    methods: ["DELETE"],
    pattern: '/api/v1/channels/:id',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"]],
    types: placeholder as Registry['channels.destroy']['types'],
  },
  'channels.leave': {
    methods: ["POST"],
    pattern: '/api/v1/channels/:id/leave',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"leave"]],
    types: placeholder as Registry['channels.leave']['types'],
  },
  'channels.members': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/channels/:id/members',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"members"]],
    types: placeholder as Registry['channels.members']['types'],
  },
  'channels.invite': {
    methods: ["POST"],
    pattern: '/api/v1/channels/:id/invite',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"invite"]],
    types: placeholder as Registry['channels.invite']['types'],
  },
  'channels.revoke': {
    methods: ["POST"],
    pattern: '/api/v1/channels/:id/revoke',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"revoke"]],
    types: placeholder as Registry['channels.revoke']['types'],
  },
  'channels.kick': {
    methods: ["POST"],
    pattern: '/api/v1/channels/:id/kick',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"kick"]],
    types: placeholder as Registry['channels.kick']['types'],
  },
  'channels.read': {
    methods: ["POST"],
    pattern: '/api/v1/channels/:id/read',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"read"]],
    types: placeholder as Registry['channels.read']['types'],
  },
  'channels.favorite': {
    methods: ["POST"],
    pattern: '/api/v1/channels/:id/favorite',
    tokens: [[0,"api"],[0,"v1"],[0,"channels"],[1,"id"],[0,"favorite"]],
    types: placeholder as Registry['channels.favorite']['types'],
  },
  'direct_chats.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/dms',
    tokens: [[0,"api"],[0,"v1"],[0,"dms"]],
    types: placeholder as Registry['direct_chats.index']['types'],
  },
  'direct_chats.store': {
    methods: ["POST"],
    pattern: '/api/v1/dms',
    tokens: [[0,"api"],[0,"v1"],[0,"dms"]],
    types: placeholder as Registry['direct_chats.store']['types'],
  },
  'direct_chats.read': {
    methods: ["POST"],
    pattern: '/api/v1/dms/:id/read',
    tokens: [[0,"api"],[0,"v1"],[0,"dms"],[1,"id"],[0,"read"]],
    types: placeholder as Registry['direct_chats.read']['types'],
  },
  'direct_chats.favorite': {
    methods: ["POST"],
    pattern: '/api/v1/dms/:id/favorite',
    tokens: [[0,"api"],[0,"v1"],[0,"dms"],[1,"id"],[0,"favorite"]],
    types: placeholder as Registry['direct_chats.favorite']['types'],
  },
  'messages.react': {
    methods: ["POST"],
    pattern: '/api/v1/messages/:id/reactions',
    tokens: [[0,"api"],[0,"v1"],[0,"messages"],[1,"id"],[0,"reactions"]],
    types: placeholder as Registry['messages.react']['types'],
  },
  'messages.replies': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/messages/:id/replies',
    tokens: [[0,"api"],[0,"v1"],[0,"messages"],[1,"id"],[0,"replies"]],
    types: placeholder as Registry['messages.replies']['types'],
  },
  'messages.reply': {
    methods: ["POST"],
    pattern: '/api/v1/messages/:id/replies',
    tokens: [[0,"api"],[0,"v1"],[0,"messages"],[1,"id"],[0,"replies"]],
    types: placeholder as Registry['messages.reply']['types'],
  },
  'messages.save': {
    methods: ["POST"],
    pattern: '/api/v1/messages/:id/save',
    tokens: [[0,"api"],[0,"v1"],[0,"messages"],[1,"id"],[0,"save"]],
    types: placeholder as Registry['messages.save']['types'],
  },
  'messages.saved': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/saved',
    tokens: [[0,"api"],[0,"v1"],[0,"saved"]],
    types: placeholder as Registry['messages.saved']['types'],
  },
  'messages.threads': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/threads',
    tokens: [[0,"api"],[0,"v1"],[0,"threads"]],
    types: placeholder as Registry['messages.threads']['types'],
  },
  'invites.index': {
    methods: ["GET","HEAD"],
    pattern: '/api/v1/invites',
    tokens: [[0,"api"],[0,"v1"],[0,"invites"]],
    types: placeholder as Registry['invites.index']['types'],
  },
  'invites.accept': {
    methods: ["POST"],
    pattern: '/api/v1/invites/:id/accept',
    tokens: [[0,"api"],[0,"v1"],[0,"invites"],[1,"id"],[0,"accept"]],
    types: placeholder as Registry['invites.accept']['types'],
  },
  'invites.decline': {
    methods: ["POST"],
    pattern: '/api/v1/invites/:id/decline',
    tokens: [[0,"api"],[0,"v1"],[0,"invites"],[1,"id"],[0,"decline"]],
    types: placeholder as Registry['invites.decline']['types'],
  },
} as const satisfies Record<string, AdonisEndpoint>

export { routes }

export const registry = {
  routes,
  $tree: {} as ApiDefinition,
}

declare module '@tuyau/core/types' {
  export interface UserRegistry {
    routes: typeof routes
    $tree: ApiDefinition
  }
}

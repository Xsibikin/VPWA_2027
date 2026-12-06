import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'auth.new_account.store': { paramsTuple?: []; params?: {} }
    'auth.session.store': { paramsTuple?: []; params?: {} }
    'profile.show': { paramsTuple?: []; params?: {} }
    'profile.update': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'channels.index': { paramsTuple?: []; params?: {} }
    'channels.store': { paramsTuple?: []; params?: {} }
    'channels.join': { paramsTuple?: []; params?: {} }
    'channels.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.leave': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.members': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.invite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.revoke': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.kick': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.favorite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'direct_chats.index': { paramsTuple?: []; params?: {} }
    'direct_chats.store': { paramsTuple?: []; params?: {} }
    'direct_chats.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'direct_chats.favorite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.react': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.replies': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.reply': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.save': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.saved': { paramsTuple?: []; params?: {} }
    'messages.threads': { paramsTuple?: []; params?: {} }
    'invites.index': { paramsTuple?: []; params?: {} }
    'invites.accept': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invites.decline': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  GET: {
    'profile.show': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'channels.index': { paramsTuple?: []; params?: {} }
    'channels.members': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'direct_chats.index': { paramsTuple?: []; params?: {} }
    'messages.replies': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.saved': { paramsTuple?: []; params?: {} }
    'messages.threads': { paramsTuple?: []; params?: {} }
    'invites.index': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'profile.show': { paramsTuple?: []; params?: {} }
    'users.index': { paramsTuple?: []; params?: {} }
    'channels.index': { paramsTuple?: []; params?: {} }
    'channels.members': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'direct_chats.index': { paramsTuple?: []; params?: {} }
    'messages.replies': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.saved': { paramsTuple?: []; params?: {} }
    'messages.threads': { paramsTuple?: []; params?: {} }
    'invites.index': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'auth.new_account.store': { paramsTuple?: []; params?: {} }
    'auth.session.store': { paramsTuple?: []; params?: {} }
    'session.destroy': { paramsTuple?: []; params?: {} }
    'channels.store': { paramsTuple?: []; params?: {} }
    'channels.join': { paramsTuple?: []; params?: {} }
    'channels.leave': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.invite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.revoke': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.kick': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'channels.favorite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'direct_chats.store': { paramsTuple?: []; params?: {} }
    'direct_chats.read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'direct_chats.favorite': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.react': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.reply': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.save': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invites.accept': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'invites.decline': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PATCH: {
    'profile.update': { paramsTuple?: []; params?: {} }
  }
  DELETE: {
    'channels.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}
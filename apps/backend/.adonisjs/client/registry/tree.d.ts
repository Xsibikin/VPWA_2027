/* eslint-disable prettier/prettier */
import type { routes } from './index.ts'

export interface ApiDefinition {
  auth: {
    newAccount: {
      store: typeof routes['auth.new_account.store']
    }
    session: {
      store: typeof routes['auth.session.store']
    }
  }
  profile: {
    show: typeof routes['profile.show']
    update: typeof routes['profile.update']
  }
  session: {
    destroy: typeof routes['session.destroy']
  }
  users: {
    index: typeof routes['users.index']
  }
  channels: {
    index: typeof routes['channels.index']
    store: typeof routes['channels.store']
    join: typeof routes['channels.join']
    destroy: typeof routes['channels.destroy']
    leave: typeof routes['channels.leave']
    members: typeof routes['channels.members']
    invite: typeof routes['channels.invite']
    revoke: typeof routes['channels.revoke']
    kick: typeof routes['channels.kick']
    read: typeof routes['channels.read']
    favorite: typeof routes['channels.favorite']
  }
  directChats: {
    index: typeof routes['direct_chats.index']
    store: typeof routes['direct_chats.store']
    read: typeof routes['direct_chats.read']
    favorite: typeof routes['direct_chats.favorite']
  }
  messages: {
    react: typeof routes['messages.react']
    replies: typeof routes['messages.replies']
    reply: typeof routes['messages.reply']
    save: typeof routes['messages.save']
    saved: typeof routes['messages.saved']
    threads: typeof routes['messages.threads']
  }
  invites: {
    index: typeof routes['invites.index']
    accept: typeof routes['invites.accept']
    decline: typeof routes['invites.decline']
  }
}

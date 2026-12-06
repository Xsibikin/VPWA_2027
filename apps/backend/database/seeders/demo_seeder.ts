import { DateTime } from 'luxon'
import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Channel from '#models/channel'
import ChannelUser from '#models/channel_user'
import Invite from '#models/invite'
import Message from '#models/message'
import Reaction from '#models/reaction'
import SavedMessage from '#models/saved_message'
import User from '#models/user'
import MessageRepository from '#repositories/message_repository'
import { openDirectChat } from '#services/direct_chat_service'

// Demo data for presentations. Every seeded user has the password "demo1234";
// "demo@slack.clone" is the account behind the "Use demo workspace" button.
export default class extends BaseSeeder {
  async run() {
    const people = [
      ['Alex', 'Morgan', 'alex', 'demo@slack.clone'],
      ['Olivia', 'Chen', 'olivia', 'olivia@studionorth.co'],
      ['James', 'Wilson', 'james', 'james@studionorth.co'],
      ['Sofia', 'Martinez', 'sofia', 'sofia@studionorth.co'],
      ['Ethan', 'Parker', 'ethan', 'ethan@studionorth.co'],
      ['Noah', 'Williams', 'noah', 'noah@studionorth.co'],
    ] as const
    const users: Record<string, User> = {}
    for (const [name, lastName, nick, email] of people) {
      users[nick] = await User.updateOrCreate(
        { email },
        {
          name,
          lastName,
          nick,
          email,
          password: 'demo1234',
          state: 'Online',
          mentionOnlyNotif: false,
        }
      )
    }

    const channel = async (
      name: string,
      owner: string,
      type: 'public' | 'private',
      topic: string,
      members: string[]
    ) => {
      const row = await Channel.updateOrCreate(
        { name },
        { name, ownerId: users[owner].id, type, topic, lastActivityAt: DateTime.now() }
      )
      for (const nick of members)
        await ChannelUser.updateOrCreate(
          { channelId: row.id, userId: users[nick].id },
          { banned: false, favorite: false, lastReadAt: DateTime.now() }
        )
      return row
    }
    const everyone = people.map(([, , nick]) => nick)
    const general = await channel(
      'general',
      'olivia',
      'public',
      'A little bit of everything.',
      everyone
    )
    await channel('random', 'james', 'public', 'The internet’s best rabbit holes.', [
      'alex',
      'olivia',
      'james',
      'sofia',
      'noah',
    ])
    await channel('product', 'alex', 'private', 'Turning the what-ifs into what’s next.', [
      'alex',
      'olivia',
      'sofia',
    ])
    const offsite = await channel('offsite', 'olivia', 'private', 'Planning the team offsite.', [
      'olivia',
      'ethan',
    ])
    await Invite.firstOrCreate(
      { channelId: offsite.id, inviteeId: users.alex.id },
      { inviterId: users.olivia.id, status: 'pending' }
    )

    const messages = new MessageRepository()
    const lines: [string, string][] = [
      ['olivia', 'Morning, team! Hope everyone had a lovely weekend ☀️'],
      ['james', 'Morning! Quick reminder: our weekly catch-up is at 10.'],
      ['sofia', 'Just pushed the latest updates to staging.'],
      ['ethan', '@alex could you take a look at the landing page when you have a moment?'],
      ['noah', 'Coffee break in ten? ☕'],
    ]
    const existing = await general.related('messages').query().first()
    if (!existing)
      for (const [nick, text] of lines)
        await messages.create({ channelId: general.id }, users[nick], text)

    // a thread, a few reactions and a saved message, so these views are not empty in the demo
    const find = (text: string) =>
      Message.query().where('channel_id', general.id).where('content', text).first()
    const request = await find(lines[3][1])
    if (request && !(await Message.query().where('parent_id', Number(request.id)).first())) {
      await messages.create(
        { channelId: general.id },
        users.alex,
        'Sure, I will check it after lunch.',
        Number(request.id)
      )
      await messages.create(
        { channelId: general.id },
        users.ethan,
        'Thanks @alex, mostly the hero section.',
        Number(request.id)
      )
    }
    const reactions: [string, string, string][] = [
      [lines[0][1], 'james', '🙌'],
      [lines[0][1], 'sofia', '🙌'],
      [lines[0][1], 'noah', '💚'],
      [lines[2][1], 'olivia', '🚀'],
      [lines[4][1], 'alex', '👍'],
    ]
    for (const [text, nick, emoji] of reactions) {
      const message = await find(text)
      if (message)
        await Reaction.firstOrCreate({ messageId: message.id, userId: users[nick].id, emoji })
    }
    if (request) await SavedMessage.firstOrCreate({ userId: users.alex.id, messageId: request.id })

    // one direct message, so the "Direct messages" section is not empty in the demo
    const dm = await openDirectChat(users.olivia, users.alex.id)
    if (!(await dm.related('messages').query().first()))
      await messages.create(
        { directChatId: dm.id },
        users.olivia,
        'Hi Alex, do you have five minutes for the offsite plan later today?'
      )
  }
}

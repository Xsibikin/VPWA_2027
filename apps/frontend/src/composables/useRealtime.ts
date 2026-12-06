import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useQuasar } from 'quasar';
import * as realtime from '@/services/realtime';
import { useAuthStore } from '@/stores/auth';
import { useChatStore } from '@/stores/chat';
import { useWorkspaceStore } from '@/stores/workspace';
import type { Message } from '@/types';
import { fullName } from '@/utils/user';

const PREVIEW_LENGTH = 80;

const removalMessages: Record<realtime.RemovalReason, string> = {
  left: 'You left',
  closed: 'The admin closed',
  revoked: 'The admin removed you from',
  banned: 'You were kicked out of',
};

// Connects the page to events pushed by the server: incoming messages, invitations, removal
// from a channel, typing previews and notifications.
// `refresh` reloads the channel list and the open conversation after an Offline period,
// `openFirst` opens another conversation when the open channel is gone.
export function useRealtime(refresh: () => Promise<void>, openFirst: () => Promise<void>) {
  const $q = useQuasar();
  const auth = useAuthStore();
  const workspace = useWorkspaceStore();
  const chat = useChatStore();
  const permission = ref<NotificationPermission | 'unsupported'>(
    'Notification' in window ? Notification.permission : 'unsupported',
  );

  async function enableNotifications() {
    if (permission.value === 'unsupported') return;
    permission.value = await Notification.requestPermission();
  }

  function notify(message: Message) {
    const me = auth.user;
    // Only while the app is not visible, only when Online (never DND or Offline),
    // never for own messages, and optionally only for mentions.
    if (!me || $q.appVisible || me.state !== 'Online') return;
    if (message.userId === me.id) return;
    if (me.mentionOnlyNotif && !message.mentions.includes(me.id)) return;
    const currentPermission = 'Notification' in window ? Notification.permission : 'unsupported';
    permission.value = currentPermission;
    if (currentPermission !== 'granted') return;
    const author = workspace.members.find((user) => user.id === message.userId);
    const channel = message.channelId
      ? workspace.channels.find((c) => c.id === message.channelId)
      : undefined;
    const title = `${author ? fullName(author) : 'New message'}${channel ? ` in #${channel.name}` : ' (Direct message)'}`;
    const body =
      message.text.length > PREVIEW_LENGTH
        ? `${message.text.slice(0, PREVIEW_LENGTH)}…`
        : message.text;
    const notification = new Notification(title, { body, ...(author && { icon: author.avatar }) });
    notification.onclick = () => window.focus();
  }

  function onEvent(event: realtime.RealtimeEvent) {
    if (event.type === 'typing') {
      chat.setTyping(event.kind, event.conversationId, event.userId, event.draft);
      return;
    }
    if (event.type === 'userState') {
      workspace.updateMemberState(event.userId, event.state);
      chat.updateMemberState(event.userId, event.state);
      if (auth.user && auth.user.id === event.userId) auth.user.state = event.state;
      return;
    }
    if (event.type === 'messageUpdated') {
      chat.update(event.message);
      return;
    }
    if (event.type === 'threadReply') {
      chat.receiveReply(event.parent, event.reply);
      return;
    }
    if (event.type === 'dm') {
      workspace.addDm(event.dm);
      return;
    }
    if (event.type === 'invited') {
      workspace.addInvite(event.invite);
      $q.notify({
        message: `@${event.invite.inviter.nick} invited you to #${event.invite.channel.name}.`,
        icon: 'mail',
        color: 'primary',
      });
      return;
    }
    if (event.type === 'removed') {
      workspace.removeFromList(event.channelId);
      $q.notify({ message: `${removalMessages[event.reason]} #${event.name}.`, icon: 'logout' });
      if (chat.kind === 'channel' && chat.activeId === event.channelId) void openFirst();
      return;
    }
    const { message } = event;
    const kind = message.channelId ? 'channel' : 'dm';
    const id = message.channelId ?? message.dmId ?? '';
    workspace.bumpConversation(kind, id);
    if (chat.receive(message)) workspace.markRead(kind, id);
    else workspace.addUnread(kind, id);
    notify(message);
  }

  onMounted(() => {
    if (auth.user)
      realtime.connect(auth.user.id, onEvent).catch((error) => console.error('[socket]', error));
    if (permission.value === 'default') void enableNotifications();
  });
  onUnmounted(realtime.disconnect);
  watch(() => chat.activeId, realtime.watch, { immediate: true });
  // Listen to every channel of the user, not only to the open one.
  watch(
    () => workspace.channels.map((channel) => channel.id),
    (ids) => realtime.setChannels(ids),
  );
  // Nothing is delivered while Offline, so catch up as soon as the user is back.
  watch(
    () => auth.user?.state,
    (state, previous) => {
      if (state === 'Offline') chat.clearTyping();
      else if (previous === 'Offline' && state) void refresh();
    },
  );

  return { permission, enableNotifications };
}

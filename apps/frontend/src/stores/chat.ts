import { defineStore } from 'pinia';
import { ref } from 'vue';
import * as api from '@/services/api';
import type { Message, User, UserState } from '@/types';

type Kind = 'channel' | 'dm';

export const useChatStore = defineStore('chat', () => {
  const kind = ref<Kind>('channel');
  const activeId = ref('general');
  const messages = ref<Message[]>([]);
  const loading = ref(false);
  // True while the server still has messages older than the ones loaded so far.
  const hasMore = ref(false);
  const loadingOlder = ref(false);
  // Members of the open channel (empty for a direct message).
  const members = ref<User[]>([]);
  // Who is typing in the open conversation: user id -> the text typed so far.
  const typing = ref<Record<string, string>>({});
  const parent = ref<Message | null>(null);
  const replies = ref<Message[]>([]);
  const threadLoading = ref(false);
  const sending = ref(false);
  const unreadCount = ref(0);

  let selection = 0;
  let threadSelection = 0;
  // A draft disappears when its author sends nothing for this long (e.g. they closed the tab).
  const TYPING_TIMEOUT = 10_000;
  const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const listMessages = (scope: Kind, id: string, before?: string) =>
    scope === 'channel' ? api.listChannelMessages(id, before) : api.listDmMessages(id, before);

  async function select(nextKind: Kind, id: string, unread = 0) {
    const request = ++selection;
    closeThread();
    // the draft shown to the members of the previous conversation is gone
    api.sendDraft(nextKind, id, '');
    kind.value = nextKind;
    activeId.value = id;
    loading.value = true;
    messages.value = [];
    members.value = [];
    typing.value = {};
    hasMore.value = false;
    unreadCount.value = unread;
    try {
      const [page, people] = await Promise.all([
        listMessages(nextKind, id),
        nextKind === 'channel' ? api.listMembers(id) : [],
      ]);
      if (request === selection) {
        messages.value = page.items;
        hasMore.value = page.hasMore;
        members.value = people;
      }
    } finally {
      if (request === selection) loading.value = false;
    }
  }

  // Infinite scroll: fetches the page that precedes the oldest loaded message.
  async function loadOlder() {
    const oldest = messages.value[0];
    if (!oldest || !hasMore.value || loadingOlder.value) return;
    const request = selection;
    loadingOlder.value = true;
    try {
      const page = await listMessages(kind.value, activeId.value, oldest.id);
      if (request === selection) {
        messages.value.unshift(...page.items);
        hasMore.value = page.hasMore;
      }
    } finally {
      loadingOlder.value = false;
    }
  }

  async function loadMembers() {
    if (kind.value !== 'channel') return;
    const id = activeId.value;
    const people = await api.listMembers(id);
    if (id === activeId.value) members.value = people;
  }

  async function send(text: string, thread = false) {
    if (sending.value) return;
    sending.value = true;
    const scopeId = activeId.value;
    const parentId = parent.value?.id;
    try {
      if (thread && parentId) {
        const result = await api.sendThreadReply(parentId, text);
        receiveReply(result.parent, result.reply);
        return;
      }
      const message =
        kind.value === 'channel'
          ? await api.sendChannelMessage(scopeId, text)
          : await api.sendDmMessage(scopeId, text);
      if (activeId.value === scopeId) messages.value.push(message);
    } finally {
      sending.value = false;
    }
  }

  // A new version of a message (other reactions, another reply count) replaces the old one
  // wherever it is shown: the history, the open thread and its parent.
  function update(message: Message) {
    for (const list of [messages.value, replies.value]) {
      const index = list.findIndex((m) => m.id === message.id);
      if (index >= 0) list[index] = message;
    }
    if (parent.value?.id === message.id) parent.value = message;
  }

  // A reply in a thread, own (the answer of send) or pushed by the server. The parent comes with
  // its reply count from the server, so receiving the same reply twice changes nothing.
  function receiveReply(updatedParent: Message, reply: Message) {
    update(updatedParent);
    if (parent.value?.id === updatedParent.id && !replies.value.some((m) => m.id === reply.id))
      replies.value.push(reply);
  }

  // A message pushed by the server. Returns true when it belongs to the open conversation.
  function receive(message: Message) {
    // channel and direct message ids are separate sequences, so compare the kind too
    const messageKind: Kind = message.channelId ? 'channel' : 'dm';
    const id = message.channelId ?? message.dmId;
    if (messageKind !== kind.value || id !== activeId.value || message.parentId) return false;
    if (!messages.value.some((m) => m.id === message.id)) messages.value.push(message);
    setTyping(kind.value, activeId.value, message.userId, '');
    return true;
  }

  function setTyping(
    conversationKind: Kind,
    conversationId: string,
    userId: string,
    draft: string,
  ) {
    if (conversationKind !== kind.value || conversationId !== activeId.value) return;
    clearTimeout(typingTimers.get(userId));
    typingTimers.delete(userId);
    if (draft) {
      typing.value[userId] = draft;
      typingTimers.set(
        userId,
        setTimeout(() => setTyping(conversationKind, conversationId, userId, ''), TYPING_TIMEOUT),
      );
    } else delete typing.value[userId];
  }

  // The text in the composer of the open conversation changed.
  function sendDraft(text: string) {
    api.sendDraft(kind.value, activeId.value, text);
  }

  function clearTyping() {
    typing.value = {};
  }

  // Keeps the copy of a user in the member list in step with their profile.
  function syncMember(user: User) {
    const index = members.value.findIndex((member) => member.id === user.id);
    if (index >= 0) members.value[index] = user;
  }

  function updateMemberState(userId: string, state: UserState) {
    const member = members.value.find((item) => item.id === userId);
    if (member) member.state = state;
  }

  // The actions behind /invite, /revoke and /kick; they act on the open channel.
  function invite(nick: string) {
    return api.inviteUser(activeId.value, nick);
  }

  async function revoke(nick: string) {
    const user = await api.revokeUser(activeId.value, nick);
    await loadMembers();
    return user;
  }

  async function kick(nick: string) {
    const result = await api.kickUser(activeId.value, nick);
    if (result.banned) await loadMembers();
    return result;
  }

  async function openThread(message: Message) {
    const request = ++threadSelection;
    parent.value = message;
    replies.value = [];
    threadLoading.value = true;
    try {
      const result = await api.listThreadReplies(message.id);
      if (request === threadSelection) replies.value = result;
    } finally {
      if (request === threadSelection) threadLoading.value = false;
    }
  }

  function closeThread() {
    threadSelection++;
    parent.value = null;
    replies.value = [];
    threadLoading.value = false;
  }

  async function react(id: string, emoji: string) {
    update(await api.toggleReaction(id, emoji));
  }

  function reset() {
    selection++;
    closeThread();
    messages.value = [];
    members.value = [];
    typing.value = {};
    hasMore.value = false;
    activeId.value = 'general';
    kind.value = 'channel';
  }

  return {
    kind,
    activeId,
    messages,
    loading,
    hasMore,
    loadingOlder,
    members,
    typing,
    parent,
    replies,
    threadLoading,
    sending,
    unreadCount,
    select,
    loadOlder,
    loadMembers,
    send,
    receive,
    update,
    receiveReply,
    setTyping,
    sendDraft,
    clearTyping,
    syncMember,
    updateMemberState,
    invite,
    revoke,
    kick,
    openThread,
    closeThread,
    react,
    reset,
  };
});

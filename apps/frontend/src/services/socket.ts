import { Socket } from '@rlanz/socket/client';
import { API_URL } from '@/boot/axios';

// One websocket connection to the server shared by all channels (SocketManager from Slek Lite
// part 3). The browser sends the session cookie with the upgrade request, so the server knows
// the user without any token.
type SocketChannel = ReturnType<Socket['channel']>;

let socket: Socket | null = null;
const channels = new Map<string, Promise<SocketChannel>>();

export async function connect(): Promise<Socket> {
  if (!socket) {
    // ws://localhost:3333/socket
    socket = new Socket({
      url: API_URL,
      onResubscribeError: ({ channel, error }) => {
        console.error(`[socket] resubscribe to ${channel} failed`, error);
      },
    });
  }
  await socket.connect();
  return socket;
}

// Subscribes to a channel once and remembers it; `setup` registers the listeners before
// the subscription, so no event can be missed.
export function channel(name: string, setup?: (channel: SocketChannel) => void) {
  let subscription = channels.get(name);
  if (!subscription) {
    subscription = connect().then(async (connection) => {
      const created = connection.channel(name);
      setup?.(created);
      await created.subscribe();
      return created;
    });
    // a failed subscription may be tried again later
    subscription.catch(() => channels.delete(name));
    channels.set(name, subscription);
  }
  return subscription;
}

export async function leave(name: string) {
  const subscription = channels.get(name);
  channels.delete(name);
  if (subscription) await (await subscription).unsubscribe().catch(() => undefined);
}

export const subscribedChannels = () => [...channels.keys()];

// The server checks the user only when the connection opens, so close it on logout.
export function disconnect() {
  socket?.disconnect();
  socket = null;
  channels.clear();
}

import app from '@adonisjs/core/services/app'
import { authenticateWithAdonisAuth, defineConfig } from '@rlanz/socket'
import type User from '#models/user'

// Taken from Slek Lite part 1 (doc. Kuric, github.com/kurice/vpwa27, prednasky/slek/part1).
const socketConfig = defineConfig({
  websocket: {
    /**
     * WebSocket endpoint (ws://localhost:3333/socket)
     */
    path: '/socket',

    /**
     * The Quasar client runs on another port, so allow it in development
     * (mirrors config/cors.ts).
     */
    origin: app.inDev ? true : [],

    /**
     * The browser sends the session cookie with the upgrade request,
     * so session and auth are initialized exactly like for HTTP.
     */
    middleware: [
      () => import('@adonisjs/session/session_middleware'),
      () => import('@adonisjs/auth/initialize_auth_middleware'),
    ],

    /**
     * Not logged in -> the upgrade is rejected with 401.
     * The user is available as "socket.user" in channels.
     */
    authenticate: authenticateWithAdonisAuth<User>(),
  },
})

export default socketConfig

import app from '@adonisjs/core/services/app'
import { authenticateWithAdonisAuth, defineConfig } from '@rlanz/socket'
import type User from '#models/user'
import env from '#start/env'

const allowedOrigins = (
  env.get('CORS_ORIGIN') ?? 'http://localhost:9000,http://127.0.0.1:9000,http://localhost:4173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

// Taken from Slek Lite part 1 (doc. Kuric, github.com/kurice/vpwa27, prednasky/slek/part1).
const socketConfig = defineConfig({
  websocket: {
    /**
     * WebSocket endpoint (ws://localhost:3333/socket)
     */
    path: '/socket',

    /**
     * The Quasar client runs on another port, so allow it in development
     * and allow configured client origins in production (mirrors config/cors.ts).
     */
    origin: app.inDev ? true : allowedOrigins,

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

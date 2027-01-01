#!/usr/bin/env node
// Stand-in for the VectoBeat bot status API (BOT_STATUS_API_URL = http://127.0.0.1:MOCK_PORT/status).
// The web app reads it on the server (lib/bot-status.ts, lib/metrics.ts, lib/commands.ts). Invented
// demo data, no dependencies. Everything else answers 404; writing paths answer 200 with {}.
import { createServer } from 'node:http'

const PORT = Number(process.env.MOCK_PORT || 8000)

const guilds = Array.from({ length: 24 }, (_, i) => ({
  id: String(300000000000000000n + BigInt(i)),
  name: ['Night Owls', 'Pixel Pals', 'Late Lounge', 'Retro Radio', 'Study Hall', 'Loop Cafe'][i % 6] + ` ${i + 1}`,
}))

const status = {
  online: true,
  guildCount: guilds.length,
  guilds,
  activePlayers: 7,
  players: 7,
  totalStreams: 18420,
  uptimeSeconds: 604800,
  uptimePercent: 99.94,
  latency: 38,
  voiceConnections: 7,
  incidents24h: 0,
  commands24h: 1260,
  shardsOnline: 2,
  shardsTotal: 2,
  listenerDetail: [
    { guildId: guilds[0].id, guildName: guilds[0].name, channelId: '400000000000000001', channelName: 'Music 1', listeners: 5 },
    { guildId: guilds[1].id, guildName: guilds[1].name, channelId: '400000000000000002', channelName: 'Lounge', listeners: 3 },
  ],
  commandReference: {
    Playback: [
      { name: '/play', description: 'Play a track or playlist from a link or a search term.' },
      { name: '/pause', description: 'Pause the current track.' },
      { name: '/resume', description: 'Resume playback.' },
      { name: '/skip', description: 'Skip to the next track in the queue.' },
      { name: '/seek', description: 'Jump to a position in the current track.' },
    ],
    Queue: [
      { name: '/queue', description: 'Show the upcoming tracks.' },
      { name: '/shuffle', description: 'Shuffle the queue.' },
      { name: '/loop', description: 'Repeat the track or the whole queue.' },
      { name: '/clear', description: 'Remove all tracks from the queue.' },
    ],
    Settings: [
      { name: '/volume', description: 'Set the playback volume.' },
      { name: '/filters', description: 'Apply an audio filter such as bass boost.' },
      { name: '/247', description: 'Keep the bot in the voice channel around the clock.' },
    ],
  },
}

const APP = `http://127.0.0.1:${process.env.APP_PORT || 3900}`

createServer((req, res) => {
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': APP,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] || 'content-type,authorization',
    Vary: 'Origin',
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, headers)
    return res.end()
  }
  req.resume()
  req.on('end', () => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname.replace(/\/+$/, '') || '/'
    let code = 404
    let body = { detail: 'not found' }
    if (path === '/') [code, body] = [200, { ok: true }]
    else if (req.method === 'GET' && (path === '/status' || path === '/api/status')) [code, body] = [200, status]
    else if (req.method !== 'GET') [code, body] = [200, {}]
    if (code === 404) console.log('404', JSON.stringify([req.method, req.url]))
    res.writeHead(code, headers)
    res.end(JSON.stringify(body))
  })
}).listen(PORT, '127.0.0.1', () => console.log(`mock api on ${PORT}`))

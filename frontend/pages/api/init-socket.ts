// Initialises the Socket.IO server. This lives on its own path because once the
// server is attached to /api/socket, engine.io answers every request there and a
// plain GET fails with 400 "Transport unknown", so clients never connected.
import handler from "./socket"

export const config = {
  api: {
    bodyParser: false,
  },
}

export default handler

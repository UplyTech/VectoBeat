import { QUEUE_ENDPOINTS, type Endpoint } from "./reference/queue"
import { PLAYER_ENDPOINTS } from "./reference/player"

export { JS_EXAMPLE, PYTHON_EXAMPLE } from "./reference/examples"
export { ERROR_EXAMPLE, ERRORS } from "./reference/errors"
export { WEBHOOK_EXAMPLE, WEBHOOK_EVENTS, VERIFY_JS, VERIFY_PYTHON } from "./reference/webhooks"
export { API_BASE } from "./reference/shared"

/** The routes under app/api/v1. Answers and limits are those of lib/api-v1.ts. */
export const ENDPOINTS: Endpoint[] = [...QUEUE_ENDPOINTS, ...PLAYER_ENDPOINTS]

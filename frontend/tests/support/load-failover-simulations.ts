/** What the tests "load-failover-simulations" share. */
import { NextRequest } from "next/server"

export const buildRequest = (url: string, init?: RequestInit) => new NextRequest(new Request(url, init))

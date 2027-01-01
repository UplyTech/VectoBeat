# Metrics

The bot offers numbers for Prometheus at `http://<bot>:3052/metrics` (`METRICS_ENABLED`, `METRICS_PORT`, `METRICS_INTERVAL`). Do not put this port on the internet.

| Name | Meaning |
| --- | --- |
| `vectobeat_uptime_seconds` | seconds since the start |
| `vectobeat_guilds` | servers the bot is on |
| `vectobeat_lavalink_players` | players that are open |
| `vectobeat_lavalink_active_players` | players that are playing |
| `vectobeat_queue_tracks` | songs in all queues together |
| `vectobeat_lavalink_node_up{node}` | 1 when the music server answers, otherwise 0 |
| `vectobeat_shard_latency_seconds{shard}` | delay to Discord |
| `vectobeat_commands_total{command, status}` | commands, with `success` or `error` |

Ready dashboards: [`docs/grafana`](../grafana/README.md). Useful alarms: a music server that is down for a minute, a delay above 0.25 seconds, and more than five in a hundred commands that end in an error.

The website counts on its own pages instead: Team, Overview shows the state of bot, database, Redis and mail, and errors go to Sentry (`docs/errors.md`). Alarms to a Discord channel or by mail are set up under Team, Settings, Alarms.

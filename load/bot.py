#!/usr/bin/env python3
"""Many servers use the bot in the same moment, without Discord and without a music server.

The commands are the real ones, the server around them is the invented one of the tests. So this measures how much
our own code can do in one process, not how fast Discord or Lavalink answer.

    PYTHONPATH=bot python load/bot.py --servers 200 --rounds 5
"""

import argparse
import asyncio
import json
import logging
import sys
import tempfile
import time
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bot"))

from tests.test_voteskip import DJ_ROLE, Server  # noqa: E402

# One answer of the music server takes about this long in the same data centre. An assumption, the same for every run.
LAVALINK = 0.02


def percentile(values, share):
    return round(sorted(values)[min(len(values) - 1, int(len(values) * share))] * 1000, 1) if values else 0


async def main(servers: int, rounds: int, out: Path) -> int:
    logging.disable(logging.CRITICAL)
    times, failed, lags = {"skip": [], "voteskip": []}, [], []

    async def watch():
        # How late the event loop is. Above roughly 100 ms people begin to notice it.
        while True:
            before = time.perf_counter()
            await asyncio.sleep(0.01)
            lags.append(time.perf_counter() - before - 0.01)

    async def use(name, server, inter):
        started = time.perf_counter()
        try:
            await getattr(server.cog, name).callback(server.cog, inter)
            assert inter.response.send_message.await_count == 1, "no answer"
        except Exception as error:  # every failure belongs into the report
            failed.append(f"{name}: {type(error).__name__}: {error}")
        times[name].append(time.perf_counter() - started)

    # The DJ log is written in a thread that may still be busy at the end.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        worlds = []
        for number in range(servers):
            place = Path(folder) / str(number)
            place.mkdir()
            server = Server(place, *range(1, 6))
            skip = server.player.skip

            async def slowly(skip=skip):
                await asyncio.sleep(LAVALINK)
                await skip()
            server.player.skip = slowly
            worlds.append(server)
        watcher = asyncio.create_task(watch())
        spent = 0.0
        for _ in range(rounds):
            # Built before the clock starts: the mocks cost more than the commands.
            work = []
            for server in worlds:
                server.player.current, server.player.queue = SimpleNamespace(title="Song", author="Artist"), []
                work += [("voteskip", server, server.interaction(1)), ("skip", server, server.interaction(2, roles=[DJ_ROLE]))]
            await asyncio.sleep(0.05)
            lags.clear()
            started = time.perf_counter()
            for name in ("voteskip", "skip"):
                await asyncio.gather(*(use(*entry) for entry in work if entry[0] == name))
            spent += time.perf_counter() - started
        watcher.cancel()
        for task in asyncio.all_tasks() - {asyncio.current_task()}:
            task.cancel()

    total = sum(map(len, times.values()))
    report = {
        "servers": servers, "rounds": rounds, "commands": total, "perSecond": round(total / spent, 1), "failed": len(failed), "errors": sorted(set(failed))[:10],
        "loopDelayMs": {"p95": percentile(lags, 0.95), "most": round(max(lags, default=0) * 1000, 1)},
        "byCommand": {name: {"p50": percentile(values, 0.5), "p95": percentile(values, 0.95), "p99": percentile(values, 0.99)} for name, values in times.items()},
    }
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--servers", type=int, default=200)
    parser.add_argument("--rounds", type=int, default=5)
    parser.add_argument("--out", type=Path, default=Path("load-report/bot.json"))
    options = parser.parse_args()
    raise SystemExit(asyncio.run(main(options.servers, options.rounds, options.out)))

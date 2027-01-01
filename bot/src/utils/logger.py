"""Utility for configuring project wide logging behaviour."""

import logging
import logging.handlers
import sys
from pathlib import Path

# Retention of the bot's log files in days (privacy policy, issue #55).
LOG_RETENTION_DAYS = 14


def setup_logging() -> None:
    """Initialise logging handlers and adjust default noisy loggers."""
    fmt = "[%(asctime)s] %(levelname)s:%(name)s: %(message)s"

    # Ensure log directory exists for file outputs.
    log_dir = Path("logs")
    log_dir.mkdir(parents=True, exist_ok=True)

    # Combined log file for all records. Issue #55: bot logs are kept for
    # LOG_RETENTION_DAYS days (privacy policy): today plus 13 daily backups.
    combined_handler = logging.handlers.TimedRotatingFileHandler(
        log_dir / "vectobeat.log",
        when="midnight",
        backupCount=LOG_RETENTION_DAYS - 1,
        encoding="utf-8",
    )
    combined_handler.setFormatter(logging.Formatter(fmt))

    # Error-only log file to quickly spot issues.
    error_handler = logging.handlers.TimedRotatingFileHandler(
        log_dir / "vectobeat.error.log",
        when="midnight",
        backupCount=LOG_RETENTION_DAYS - 1,
        encoding="utf-8",
    )
    error_handler.setLevel(logging.ERROR)
    error_handler.setFormatter(logging.Formatter(fmt))

    # Console handler for local development visibility.
    stream_handler = logging.StreamHandler(sys.stdout)
    stream_handler.setFormatter(logging.Formatter(fmt))

    logging.basicConfig(
        level=logging.INFO,
        format=fmt,
        handlers=[stream_handler, combined_handler, error_handler],
    )
    logging.getLogger("discord").setLevel(logging.INFO)
    # Lavalink handles its own server-side logging; nothing special to configure client-side.


def get_logger(name: str) -> logging.Logger:
    """Get a logger instance with the specified name."""
    return logging.getLogger(name)


def one_line(value: object) -> str:
    """Values from outside go into the log like this, so that nobody can write a line of their own into it."""
    return str(value).replace("\r", " ").replace("\n", " ")[:200]

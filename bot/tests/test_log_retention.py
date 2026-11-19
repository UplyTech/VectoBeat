"""Bot log files are kept for 14 days (privacy policy, issue #55)."""

import logging
import logging.handlers
import os

from src.utils import logger as logger_module


def test_log_files_rotate_daily_and_keep_14_days(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    root = logging.getLogger()
    before = list(root.handlers)
    for handler in before:
        root.removeHandler(handler)
    try:
        logger_module.setup_logging()
        files = [h for h in root.handlers if isinstance(h, logging.handlers.BaseRotatingHandler)]
        assert len(files) == 2
        for handler in files:
            assert isinstance(handler, logging.handlers.TimedRotatingFileHandler)
            assert handler.when == "MIDNIGHT"
            # Today's file plus 13 backups = 14 days.
            assert handler.backupCount + 1 == logger_module.LOG_RETENTION_DAYS == 14
            handler.close()
        assert os.path.isdir(tmp_path / "logs")
    finally:
        for handler in list(root.handlers):
            root.removeHandler(handler)
        for handler in before:
            root.addHandler(handler)

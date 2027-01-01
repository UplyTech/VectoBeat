"""Values that several files of this folder share."""

import os

import pytest

# A Redis that may be emptied, e.g. redis://:password@127.0.0.1:6379/15. CI has one, see .github/workflows/ci.yml.
ADDRESS = os.getenv("TEST_REDIS_URL", "")
needs_redis = pytest.mark.skipif(not ADDRESS, reason="TEST_REDIS_URL is not set")

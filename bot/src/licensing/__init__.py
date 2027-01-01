"""The licence of this installation, see docs/licence.md.

The client for it is a finished package in ``bot/vendor``. Python reads it right from there, so nothing has
to be installed for it.
"""

import sys
from pathlib import Path

for _wheel in sorted((Path(__file__).resolve().parents[2] / "vendor").glob("uplytech_license_client-*.whl")):
    if str(_wheel) not in sys.path:
        sys.path.insert(0, str(_wheel))

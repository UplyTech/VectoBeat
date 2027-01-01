# Finished packages

`uplytech_license_client` asks the licence server of UplyTech and checks its signed answers. It is built
from the private repository UplyTech/LicenseClient, version 2.0.0, and is under the Apache License 2.0. The
licence text lies inside the package.

Python reads the package right from here (`src/licensing/__init__.py`), nothing has to be installed.

For a new version, build it there with `pip wheel . --no-deps`, put the file here instead of the old one and
write its checksum to `SHA256SUMS`. The website has the same client in `frontend/vendor`. Both stay on the
same version.

# Finished packages

`@uplytech/license-client` asks the licence server of UplyTech and checks its signed answers. It is built
from the private repository UplyTech/LicenseClient, version 2.0.0, and is under the Apache License 2.0. The
licence text lies inside the package.

For a new version, build it there with `npm run build` and `npm pack`, put the file here instead of the old
one, write its checksum to `SHA256SUMS` and run `npm install`. The bot has the same client in `bot/vendor`.
Both stay on the same version.

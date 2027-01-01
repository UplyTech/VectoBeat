# Releasing a version

`release.yml` runs when a tag `v*` is pushed. It tests, builds both images, pushes them to GHCR, signs them and creates the release with the notes from the changelog. It stops if the tag is not on `main`, if the version in the files is another one, or if the changelog has no section for it.

Once a week, on Monday morning, `weekly-release.yml` does all of this by itself if something has changed since the last version: it picks the number, writes it into the files, closes the changelog, sets the tag and starts `release.yml`. It stops if CI on `main` is not green. Changes in documentation, tests and workflows alone make no version. The steps below are for a version in between.

## Which number

[Semantic Versioning](https://semver.org): the last number for corrections only, the middle one for new things, the first one when somebody who runs VectoBeat has to change something by hand. What lies under `[Unreleased]` now asks for a licence key in `.env` on public copies, so it is `3.0.0`. `python3 scripts/release.py next` names the next one: the first number if there is a `### Breaking`, the middle one if there is an `### Added`, otherwise the last one.

## Before

1. All checks on `main` are green, also Browser tests and Security.
2. Look through `[Unreleased]` in `CHANGELOG.md`. The text becomes the notes of the release as it is.
3. `python3 scripts/release.py prepare 3.0.0`, then `python3 scripts/release.py notes v3.0.0` and read the result.
4. Commit this as "Release 3.0.0" and merge it into `main`.
5. The secret `RELEASE_SIGNING_KEY` is set for the organisation and belongs to `release-signing.pub` in the repository:

   ```bash
   openssl pkey -in release-signing.key -pubout | diff - release-signing.pub && echo "they belong together"
   ```

6. Try the first run with a preliminary version: `python3 scripts/release.py prepare 3.0.0-rc.1`, tag `v3.0.0-rc.1`. GitHub marks it as a pre-release.

## The tag

```bash
git switch main && git pull --ff-only
git tag -a v3.0.0 -m "VectoBeat 3.0.0"   # -s instead of -a if you have a key for signing
git push origin v3.0.0
```

## After

On a machine that has never seen VectoBeat, in an empty folder:

1. Download all files of the release and `release-signing.pub` from the repository.
2. Go through "Check a release" in the README, line by line. Expected: `Verified OK`, then `OK` for `bot.digest` and `frontend.digest`.
3. Change one character in `bot.digest` and check again. Expected: `FAILED`.
4. `docker pull "$(cat bot.digest)"` works without signing in. If not, set the packages to public in the settings of the organisation.
5. Run `scorecard.yml` by hand and look at `Signed-Releases`.
6. Whatever was different becomes an issue, and this page is corrected.

The steps 2 and 3 were rehearsed with a throwaway key and the real scripts. The run in GitHub itself has not taken place yet.

## Looked at by a person, before every version

Tests use an invented Discord. On a private test server with the test bot:

1. `/play` with a title and with a link, sound is there for two people.
2. `/pause`, `/resume`, `/skip`, `/voteskip`, `/timeshift 1:00`, `/replay`, `/queue`, `/nowplaying`. Everything in the language of your Discord.
3. The buttons of the player message, also after the bot was restarted.
4. The same song in the Control Panel: it follows within seconds.
5. An error on purpose: a link that does not exist, a command outside a voice channel.
6. Messages on a phone and on a computer, in the dark and in the light theme.

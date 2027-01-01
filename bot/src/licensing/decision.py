"""May this installation run in public? Without network and without clock, so that every case can be tested."""

from dataclasses import dataclass

from uplytech_license import ApiError, LicenseState

# The licence was valid and only the last check is missing. An outage of UplyTech stops nobody who has a licence.
KEEPS_RUNNING = frozenset((LicenseState.ACTIVE, LicenseState.LOCKED_OFFLINE, LicenseState.LOCKED_CLOCK))


@dataclass(frozen=True)
class Standing:
    """``public`` is False in local mode. ``worry`` is a short name for what the owner should know, or empty."""

    public: bool
    reason: str
    worry: str = ""


def is_refusal(error: ApiError) -> bool:
    """Only an answer of the licence server itself counts, not an error page of something in between."""
    return error.status in (400, 401, 403, 404, 409, 410) and error.code != "api_error"


def standing(state: LicenseState, *, unreachable: bool = False) -> Standing:
    if state in KEEPS_RUNNING:
        late = unreachable or state is not LicenseState.ACTIVE
        return Standing(True, "licensed", "not_checked" if late else "")
    if state is LicenseState.NOT_ACTIVATED:
        return Standing(False, "unreachable" if unreachable else "no_license", "never_checked" if unreachable else "")
    return Standing(False, state.value.removeprefix("LOCKED_").lower(), "locked")

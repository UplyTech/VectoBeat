"""The error every part of the Control Panel service raises."""


class PanelError(Exception):
    """A request that cannot be carried out. ``code`` is shown to the website."""

    def __init__(self, code: str, status: int = 409) -> None:
        super().__init__(code)
        self.code = code
        self.status = status

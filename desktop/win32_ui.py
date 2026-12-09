"""The few Win32 calls the desktop shell needs: message boxes and a single-instance lock.

Plain ctypes, so they work before the GUI loop starts, from any thread, and without a console.
"""

from __future__ import annotations

import ctypes
import sys
from ctypes import wintypes

ERROR_ALREADY_EXISTS = 183
MB_OK = 0x0
MB_YESNO = 0x4
MB_ICONERROR = 0x10
MB_ICONINFORMATION = 0x40
MB_SETFOREGROUND = 0x10000
MB_TOPMOST = 0x40000
IDYES = 6
SW_RESTORE = 9
SPI_GETWORKAREA = 0x0030

IS_WINDOWS = sys.platform == "win32"


def show_error(title: str, message: str) -> None:
    _message_box(title, message, MB_OK | MB_ICONERROR)


def show_info(title: str, message: str) -> None:
    _message_box(title, message, MB_OK | MB_ICONINFORMATION)


def ask_yes_no(title: str, message: str) -> bool:
    return _message_box(title, message, MB_YESNO | MB_ICONERROR) == IDYES


def _message_box(title: str, message: str, flags: int) -> int:
    if not IS_WINDOWS:
        print(f"{title}: {message}", file=sys.stderr)
        return 0
    # Topmost + foreground: the window may not exist yet (or is a loading screen) when this shows.
    return int(ctypes.windll.user32.MessageBoxW(None, message, title, flags | MB_SETFOREGROUND | MB_TOPMOST))


class SingleInstanceLock:
    """A named mutex per Windows session. Holding it means this is the only running copy."""

    def __init__(self, name: str) -> None:
        self._name = name
        self._handle: int | None = None

    def acquire(self) -> bool:
        if not IS_WINDOWS:
            return True
        kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
        kernel32.CreateMutexW.restype = wintypes.HANDLE
        kernel32.CreateMutexW.argtypes = (wintypes.LPVOID, wintypes.BOOL, wintypes.LPCWSTR)
        handle = kernel32.CreateMutexW(None, False, self._name)
        if not handle:
            # Cannot tell either way; running a second copy is better than refusing to start.
            return True
        if ctypes.get_last_error() == ERROR_ALREADY_EXISTS:
            kernel32.CloseHandle(handle)
            return False
        self._handle = handle
        return True

    def release(self) -> None:
        if self._handle is not None:
            ctypes.windll.kernel32.CloseHandle(wintypes.HANDLE(self._handle))
            self._handle = None


def work_area_size() -> tuple[int, int] | None:
    """The primary monitor's usable area (without the taskbar) in logical pixels, as pywebview sizes windows."""
    if not IS_WINDOWS:
        return None
    rect = wintypes.RECT()
    if not ctypes.windll.user32.SystemParametersInfoW(SPI_GETWORKAREA, 0, ctypes.byref(rect), 0):
        return None
    # DPI-unaware: the rect is already logical and the system DPI reads as 96. DPI-aware: both are physical.
    scale = ctypes.windll.user32.GetDpiForSystem() / 96
    return round((rect.right - rect.left) / scale), round((rect.bottom - rect.top) / scale)


def focus_window(title: str) -> bool:
    """Restore and raise the top-level window with this exact title. False if there is none."""
    if not IS_WINDOWS:
        return False
    user32 = ctypes.windll.user32
    hwnd = user32.FindWindowW(None, title)
    if not hwnd:
        return False
    user32.ShowWindow(hwnd, SW_RESTORE)
    user32.SetForegroundWindow(hwnd)
    return True

/* hummingbird-edge.node: no light line around a page.
   Beside a window that Windows can snap, one pixel of its frame is seen left, right and below. Windows fills it with the backdrop
   it puts behind every window with a title bar: nearly white with the light theme, dark grey with the dark one, whatever colours
   the window asks for. So the window says that it has no backdrop, and a border, where Windows draws one, takes the page's colour.
   It also reads a small piece of the screen, for the dots around the circle, which are dark where it is light behind them.
   And it brings a window to the front that was asked for without a click, by the wheel over the circle, and tells whether something lies
   over one that belongs on top.
   Loaded by src/main/edge.js. Node's functions are looked up while running, so nothing of Node is needed to build it. */
#include <windows.h>
#include <dwmapi.h>
#include <stdint.h>

typedef struct env_ *env_t;
typedef struct value_ *value_t;
typedef struct info_ *info_t;
typedef value_t (*call_t)(env_t, info_t);

static int (*get_args)(env_t, info_t, size_t *, value_t *, value_t *, void **);
static int (*get_buffer)(env_t, value_t, void **, size_t *);
static int (*get_uint)(env_t, value_t, uint32_t *);
static int (*get_int)(env_t, value_t, int32_t *);
static int (*set_named)(env_t, value_t, const char *, value_t);
static int (*make_bool)(env_t, char, value_t *);
static int (*make_function)(env_t, const char *, size_t, call_t, void *, value_t *);

enum { CLOAKED = 14, BORDER = 34, BACKDROP = 38, NO_BACKDROP = 1 }; /* DWMWA_CLOAKED, DWMWA_BORDER_COLOR and DWMWA_SYSTEMBACKDROP_TYPE, from Windows 11 on; Windows 10 has no backdrop and says no */

/* paint(handle, colour): the handle as BrowserWindow.getNativeWindowHandle() gives it, the colour as 0xRRGGBB. True when Windows took it. */
static value_t paint(env_t env, info_t info) {
  size_t n = 2, size = 0;
  value_t args[2], out = NULL;
  void *at = NULL;
  uint32_t c = 0;
  char ok = 0;
  if (!get_args(env, info, &n, args, NULL, NULL) && n == 2 && !get_buffer(env, args[0], &at, &size) && size >= sizeof(HWND) && !get_uint(env, args[1], &c)) {
    HWND win = *(HWND *)at;
    COLORREF tone = RGB(c >> 16 & 255, c >> 8 & 255, c & 255);
    if (IsWindow(win)) {
      const int none = NO_BACKDROP;
      ok = SUCCEEDED(DwmSetWindowAttribute(win, BACKDROP, &none, sizeof none));
      DwmSetWindowAttribute(win, BORDER, &tone, sizeof tone);
    }
  }
  make_bool(env, ok, &out);
  return out;
}

/* behind(buffer, x, y, w, h): fills the buffer with that piece of the screen as it looks, in the screen's own pixels, four bytes each: blue, green, red, nothing. */
static value_t behind(env_t env, info_t info) {
  size_t n = 5, size = 0;
  value_t args[5], out = NULL;
  void *at = NULL;
  int32_t q[4];
  char ok = 0;
  if (!get_args(env, info, &n, args, NULL, NULL) && n == 5 && !get_buffer(env, args[0], &at, &size) && !get_int(env, args[1], &q[0]) && !get_int(env, args[2], &q[1]) && !get_int(env, args[3], &q[2]) && !get_int(env, args[4], &q[3])
      && q[2] > 0 && q[3] > 0 && q[2] <= 1024 && q[3] <= 1024 && size >= (size_t)q[2] * q[3] * 4) {
    HDC all = GetDC(NULL), dc = all ? CreateCompatibleDC(all) : NULL;
    HBITMAP bmp = dc ? CreateCompatibleBitmap(all, q[2], q[3]) : NULL;
    if (bmp) {
      HGDIOBJ was = SelectObject(dc, bmp);
      const int got = BitBlt(dc, 0, 0, q[2], q[3], all, q[0], q[1], SRCCOPY);
      BITMAPINFO how;
      SelectObject(dc, was);
      SecureZeroMemory(&how, sizeof how);
      how.bmiHeader.biSize = sizeof how.bmiHeader; how.bmiHeader.biWidth = q[2]; how.bmiHeader.biHeight = -q[3]; how.bmiHeader.biPlanes = 1; how.bmiHeader.biBitCount = 32;
      ok = got && GetDIBits(dc, bmp, 0, q[3], at, &how, DIB_RGB_COLORS) == q[3];
      DeleteObject(bmp);
    }
    if (dc) DeleteDC(dc);
    if (all) ReleaseDC(NULL, all);
  }
  make_bool(env, ok, &out);
  return out;
}

/* raise(handle, how): 0 only says whether the window is the one in use, 1 makes ready to bring it to the front, 2 does so. True when it is in front.
   Windows lets a program come to the front only if it is in use or had the last press of a key or button; otherwise its button in the taskbar
   just flashes. The wheel doesn't count. An empty movement of the mouse, sent by the program itself, does. Should Windows refuse all the same, the window
   is at least laid over the others: for a moment it is one that stays on top, and then the first of the ordinary ones. */
static value_t raise(env_t env, info_t info) {
  size_t n = 2, size = 0;
  value_t args[2], out = NULL;
  void *at = NULL;
  int32_t how = 0;
  char ok = 0;
  if (!get_args(env, info, &n, args, NULL, NULL) && n == 2 && !get_buffer(env, args[0], &at, &size) && size >= sizeof(HWND) && !get_int(env, args[1], &how)) {
    HWND win = *(HWND *)at;
    if (IsWindow(win)) {
      ok = GetForegroundWindow() == win;
      if (!ok && how) {
        INPUT none;
        SecureZeroMemory(&none, sizeof none);
        none.type = INPUT_MOUSE;
        SendInput(1, &none, sizeof none);
      }
      if (!ok && how == 2 && IsWindowVisible(win) && !IsIconic(win)) {
        SetForegroundWindow(win);
        ok = GetForegroundWindow() == win;
        if (!ok) {
          const UINT stay = SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE;
          SetWindowPos(win, HWND_TOPMOST, 0, 0, 0, 0, stay);
          SetWindowPos(win, HWND_NOTOPMOST, 0, 0, 0, 0, stay);
        }
      }
    }
  }
  make_bool(env, ok, &out);
  return out;
}

/* covered(handle, own): whether a window that belongs above all others has lost that place, or has one over it that can be seen. With `own` those of this
   program don't count. Asked before it is put on top again: doing so for no reason makes Windows put the whole screen together anew, and a film under it stumbles. */
static value_t covered(env_t env, info_t info) {
  size_t n = 2, size = 0;
  value_t args[2], out = NULL;
  void *at = NULL;
  int32_t own = 0;
  char yes = 1;
  if (!get_args(env, info, &n, args, NULL, NULL) && n == 2 && !get_buffer(env, args[0], &at, &size) && size >= sizeof(HWND) && !get_int(env, args[1], &own)) {
    HWND win = *(HWND *)at, w = win;
    RECT mine, r, both;
    if (IsWindow(win) && GetWindowRect(win, &mine) && (GetWindowLongW(win, GWL_EXSTYLE) & WS_EX_TOPMOST)) {
      yes = 0;
      for (int i = 0; i < 2000 && !yes && (w = GetWindow(w, GW_HWNDPREV)); i++) {
        DWORD who = 0, cloaked = 0;
        if (!IsWindowVisible(w) || IsIconic(w) || !GetWindowRect(w, &r) || !IntersectRect(&both, &mine, &r)) continue;
        if (SUCCEEDED(DwmGetWindowAttribute(w, CLOAKED, &cloaked, sizeof cloaked)) && cloaked) continue;
        GetWindowThreadProcessId(w, &who);
        if (!own || who != GetCurrentProcessId()) yes = 1;
      }
    }
  }
  make_bool(env, yes, &out);
  return out;
}

__declspec(dllexport) int32_t node_api_module_get_api_version_v1(void) { return 8; }

__declspec(dllexport) value_t napi_register_module_v1(env_t env, value_t exports) {
  HMODULE node = GetModuleHandleW(NULL);
  value_t f = NULL, g = NULL, h = NULL, k = NULL;
#define FIND(to, name) if (!(to = (void *)GetProcAddress(node, name))) return exports
  FIND(get_args, "napi_get_cb_info");
  FIND(get_buffer, "napi_get_buffer_info");
  FIND(get_uint, "napi_get_value_uint32");
  FIND(get_int, "napi_get_value_int32");
  FIND(set_named, "napi_set_named_property");
  FIND(make_bool, "napi_get_boolean");
  FIND(make_function, "napi_create_function");
  if (make_function(env, "paint", 5, paint, NULL, &f)) return exports;
  if (!make_function(env, "behind", 6, behind, NULL, &g)) set_named(env, f, "behind", g);
  if (!make_function(env, "raise", 5, raise, NULL, &h)) set_named(env, f, "raise", h);
  if (!make_function(env, "covered", 7, covered, NULL, &k)) set_named(env, f, "covered", k);
  return f;
}

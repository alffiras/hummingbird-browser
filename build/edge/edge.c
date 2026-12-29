/* hummingbird-edge.node: no light line around a page.
   Beside a window that Windows can snap, one pixel of its frame is seen left, right and below. Windows fills it with the backdrop
   it puts behind every window with a title bar: nearly white with the light theme, dark grey with the dark one, whatever colours
   the window asks for. So the window says that it has no backdrop, and a border, where Windows draws one, takes the page's colour.
   It also reads a small piece of the screen, for the dots around the circle, which are dark where it is light behind them.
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

enum { BORDER = 34, BACKDROP = 38, NO_BACKDROP = 1 }; /* DWMWA_BORDER_COLOR and DWMWA_SYSTEMBACKDROP_TYPE, from Windows 11 on; Windows 10 has no backdrop and says no */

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

__declspec(dllexport) int32_t node_api_module_get_api_version_v1(void) { return 8; }

__declspec(dllexport) value_t napi_register_module_v1(env_t env, value_t exports) {
  HMODULE node = GetModuleHandleW(NULL);
  value_t f = NULL, g = NULL;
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
  return f;
}

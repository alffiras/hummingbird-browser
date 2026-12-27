/* hummingbird-cover.node: a still picture on the screen, above everything, that Windows draws by itself.
   When the graphics process ends, everything the browser draws is gone until the new one is there, some 0.4 seconds. This
   picture isn't: Windows keeps it, whatever becomes of that process. It takes no clicks and no keys.
   Loaded by src/main/cover.js. Node's functions are looked up while running, so nothing of Node is needed to build it. */
#include <windows.h>
#include <dwmapi.h>
#include <stdint.h>
#include <string.h>

typedef struct env_ *env_t;
typedef struct value_ *value_t;
typedef struct info_ *info_t;
typedef value_t (*call_t)(env_t, info_t);

static int (*get_args)(env_t, info_t, size_t *, value_t *, value_t *, void **);
static int (*get_buffer)(env_t, value_t, void **, size_t *);
static int (*get_int)(env_t, value_t, int32_t *);
static int (*make_bool)(env_t, char, value_t *);
static int (*make_function)(env_t, const char *, size_t, call_t, void *, value_t *);

static HWND win;

static void bare(void) {
  if (win) DestroyWindow(win);
  win = NULL;
}

/* The picture: `w` by `h` pixels from the top down, blue, green, red and alpha, the colours already multiplied by alpha. */
static char show(int x, int y, int w, int h, const void *pixels) {
  static const wchar_t name[] = L"HummingbirdCover";
  WNDCLASSW c = { .lpfnWndProc = DefWindowProcW, .hInstance = GetModuleHandleW(NULL), .lpszClassName = name };
  BITMAPINFO bi = { .bmiHeader = { sizeof(BITMAPINFOHEADER), w, -h, 1, 32, BI_RGB } };
  BLENDFUNCTION blend = { AC_SRC_OVER, 0, 255, AC_SRC_ALPHA };
  POINT at = { x, y }, from = { 0, 0 };
  SIZE size = { w, h };
  void *bits = NULL;
  char ok = 0;
  HDC dc;
  HBITMAP map;
  bare();
  RegisterClassW(&c); /* the second time it is there already, which is fine */
  win = CreateWindowExW(WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, name, L"", WS_POPUP, x, y, w, h, NULL, NULL, c.hInstance, NULL);
  if (!win) return 0;
  dc = CreateCompatibleDC(NULL);
  map = CreateDIBSection(dc, &bi, DIB_RGB_COLORS, &bits, NULL, 0);
  if (map && bits) {
    HGDIOBJ old = SelectObject(dc, map);
    memcpy(bits, pixels, (size_t)w * h * 4);
    ok = UpdateLayeredWindow(win, NULL, &at, &size, dc, &from, 0, &blend, ULW_ALPHA) && SetWindowPos(win, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
    SelectObject(dc, old);
  }
  if (map) DeleteObject(map);
  DeleteDC(dc);
  if (ok) { DwmFlush(); DwmFlush(); } /* it is on the screen from here on, so what lies below may go */
  else bare();
  return ok;
}

/* cover(x, y, w, h, pixels) shows the picture, in the screen's own pixels; cover() takes it away. True when it is there. */
static value_t cover(env_t env, info_t info) {
  size_t n = 5, size = 0;
  value_t args[5], out = NULL;
  int32_t v[4];
  void *pixels = NULL;
  char ok = 0;
  if (!get_args(env, info, &n, args, NULL, NULL) && n == 5) {
    int i = 0;
    while (i < 4 && !get_int(env, args[i], &v[i])) i++;
    if (i == 4 && v[2] > 0 && v[3] > 0 && v[2] <= 16384 && v[3] <= 16384 && !get_buffer(env, args[4], &pixels, &size) && size == (size_t)v[2] * v[3] * 4) ok = show(v[0], v[1], v[2], v[3], pixels);
  } else bare();
  make_bool(env, ok, &out);
  return out;
}

__declspec(dllexport) int32_t node_api_module_get_api_version_v1(void) { return 8; }

__declspec(dllexport) value_t napi_register_module_v1(env_t env, value_t exports) {
  HMODULE node = GetModuleHandleW(NULL);
  value_t f = NULL;
#define FIND(to, name) if (!(to = (void *)GetProcAddress(node, name))) return exports
  FIND(get_args, "napi_get_cb_info");
  FIND(get_buffer, "napi_get_buffer_info");
  FIND(get_int, "napi_get_value_int32");
  FIND(make_bool, "napi_get_boolean");
  FIND(make_function, "napi_create_function");
  return make_function(env, "cover", 5, cover, NULL, &f) ? exports : f;
}

/* hummingbird-edge.node: gives the one pixel of window frame left, right and below a page the colour of that page.
   A window that Windows can snap keeps a sliver of its ordinary frame there, painted in the title bar's colour (nearly white
   with the light theme). Electron can only colour the border around it, so this asks Windows for the title bar's colour too.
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
static int (*make_bool)(env_t, char, value_t *);
static int (*make_function)(env_t, const char *, size_t, call_t, void *, value_t *);

enum { BORDER = 34, CAPTION = 35 }; /* DWMWA_BORDER_COLOR and DWMWA_CAPTION_COLOR, from Windows 11 on; Windows 10 says no and keeps its own */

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
      ok = SUCCEEDED(DwmSetWindowAttribute(win, CAPTION, &tone, sizeof tone));
      DwmSetWindowAttribute(win, BORDER, &tone, sizeof tone);
    }
  }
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
  FIND(get_uint, "napi_get_value_uint32");
  FIND(make_bool, "napi_get_boolean");
  FIND(make_function, "napi_create_function");
  return make_function(env, "paint", 5, paint, NULL, &f) ? exports : f;
}

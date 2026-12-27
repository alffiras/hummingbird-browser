/* hummingbird-edge.node: a page reaches the very edge of its window, left, right and below.
   A window that Windows can snap has a resize border around the page. Nearly all of it is invisible, but its innermost pixel is
   seen: Windows fills it with the title bar's own colour, nearly white in the light theme. So the window is told to give that
   pixel to the page too, and the border around it takes the page's colour.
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

#define KEPT L"HummingbirdEdge" /* what handled the window's messages before */

static UINT (WINAPI *dpi_of)(HWND);
static int (WINAPI *metric)(int, UINT);
static int seen = 1; /* how many pixels of the resize border are seen */

/* The width of the resize border left, right and below. */
static int rim_of(HWND win) {
  UINT dpi = dpi_of ? dpi_of(win) : 96;
  return metric ? metric(SM_CXSIZEFRAME, dpi) + metric(SM_CXPADDEDBORDER, dpi) : GetSystemMetrics(SM_CXSIZEFRAME) + GetSystemMetrics(SM_CXPADDEDBORDER);
}

/* Gives what is seen of the border left, right and below to the page. A filled or full screen, which has other borders, stays as it is. */
static LRESULT CALLBACK reach(HWND win, UINT m, WPARAM w, LPARAM l) {
  WNDPROC was = (WNDPROC)GetPropW(win, KEPT);
  if (m == WM_NCCALCSIZE && l && !IsZoomed(win) && !IsIconic(win)) {
    RECT *r = (RECT *)l, full = *r; /* also the first thing in NCCALCSIZE_PARAMS */
    LRESULT out = CallWindowProcW(was, win, m, w, l);
    int rim = rim_of(win);
#define MORE(d) ((d) > rim - seen && (d) <= rim + 2)
    if (MORE(r->left - full.left)) r->left = full.left + rim - seen;
    if (MORE(full.right - r->right)) r->right = full.right - rim + seen;
    if (MORE(full.bottom - r->bottom)) r->bottom = full.bottom - rim + seen;
    return out;
  }
  if (m == WM_NCDESTROY) { SetWindowLongPtrW(win, GWLP_WNDPROC, (LONG_PTR)was); RemovePropW(win, KEPT); }
  return CallWindowProcW(was, win, m, w, l);
}

static void stretch(HWND win) {
  HMODULE user = GetModuleHandleW(L"user32.dll");
  WNDPROC was = (WNDPROC)GetWindowLongPtrW(win, GWLP_WNDPROC);
  int new = !GetPropW(win, KEPT), before = seen;
  RECT all, lit;
  if (new) {
    if (!was || !SetPropW(win, KEPT, (HANDLE)was)) return;
    dpi_of = (void *)GetProcAddress(user, "GetDpiForWindow");
    metric = (void *)GetProcAddress(user, "GetSystemMetricsForDpi");
    SetWindowLongPtrW(win, GWLP_WNDPROC, (LONG_PTR)reach);
  }
  /* Windows says how much it shows, once the window is on the screen */
  if (IsWindowVisible(win) && !IsZoomed(win) && !IsIconic(win) && GetWindowRect(win, &all) && SUCCEEDED(DwmGetWindowAttribute(win, DWMWA_EXTENDED_FRAME_BOUNDS, &lit, sizeof lit))) {
    int n = rim_of(win) - (int)(lit.left - all.left);
    if (n > 0 && n < 4) seen = n;
  }
  if (new || seen != before) SetWindowPos(win, NULL, 0, 0, 0, 0, SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOOWNERZORDER | SWP_NOACTIVATE);
}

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
      stretch(win);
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

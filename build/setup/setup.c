/* The setup's own window, in place of the grey one that NSIS brings: hummingbird-setup.dll, called by installer.nsi.

     show <folder being filled> <bytes that go into it> <1 when the browser was here already>   gives back 1, or 0 when it can't be drawn
     done                  the browser is in its place and is about to open
     fail <0 or 1>         it didn't work: the disk, or a browser that won't close
     wait                  comes back once the window is gone
   All but the last are called with /NOUNLOAD, or NSIS takes the window's code away while it still runs.

   The window is see-through and has the shape of what is drawn in it (scene.h). It has a thread of its own, so it keeps moving
   while NSIS works. How far the work is, it sees from the size of the folder. After "done" it waits until the browser says where
   its circle is (src/main/arrive.js), flies there and is gone. */
#define COBJMACROS
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <windowsx.h>
#include <initguid.h>
#include <shobjidl.h>
#include <stdio.h>
#include "scene.h"
#include "bin/art.h"

typedef struct stack { struct stack *next; wchar_t text[1]; } Stack; /* how NSIS hands over words */
static wchar_t folder[MAX_PATH], circle[MAX_PATH];
static float bytes;
static int before;
static volatile LONG phase, broken; /* 0 working, 1 done, 2 failed */
static HANDLE thread, shown;
static HMODULE self;
static volatile LONG good, told, shut; /* it can be drawn; the message of a failure is there; the person has closed it */

static void pop(Stack **s, wchar_t *to, int max) { Stack *q = *s; *to = 0; if (!q) return; lstrcpynW(to, q->text, max); *s = q->next; GlobalFree(q); }
static void push(Stack **s, const wchar_t *t) { Stack *q = GlobalAlloc(GPTR, sizeof(Stack) + (lstrlenW(t) + 1) * sizeof(wchar_t)); if (!q) return; lstrcpyW(q->text, t); q->next = *s; *s = q; }

/** The size of everything in a folder. A file that is still being written is asked itself: its folder only knows later. */
static double weigh(const wchar_t *dir) {
  wchar_t at[MAX_PATH];
  WIN32_FIND_DATAW f;
  double sum = 0;
  if (lstrlenW(dir) > MAX_PATH - 4) return 0;
  wsprintfW(at, L"%s\\*", dir);
  HANDLE h = FindFirstFileW(at, &f);
  if (h == INVALID_HANDLE_VALUE) return 0;
  do {
    if (!lstrcmpW(f.cFileName, L".") || !lstrcmpW(f.cFileName, L"..") || lstrlenW(dir) + lstrlenW(f.cFileName) > MAX_PATH - 4) continue;
    wsprintfW(at, L"%s\\%s", dir, f.cFileName);
    if (f.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) { sum += weigh(at); continue; }
    LARGE_INTEGER n = { .LowPart = f.nFileSizeLow, .HighPart = f.nFileSizeHigh };
    HANDLE o = CreateFileW(at, 0, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
    if (o != INVALID_HANDLE_VALUE) { GetFileSizeEx(o, &n); CloseHandle(o); }
    sum += (double)n.QuadPart;
  } while (FindNextFileW(h, &f));
  FindClose(h);
  return sum;
}
/** Kept off the window's own thread, because a virus scanner can hold up each look at a file. */
static volatile LONG part; /* of 10000 */
static DWORD WINAPI watch(void *x) {
  while (!phase) { part = (LONG)(within((float)(weigh(folder) / bytes), 0, 1) * 10000); Sleep(120); }
  return 0;
}

static Pics fetch(const char *name, int w, int h) {
  HRSRC r = FindResourceA(self, name, (LPCSTR)RT_RCDATA);
  if (!r || SizeofResource(self, r) != (DWORD)w * h * 4) return (Pics){ 0 };
  return take(LockResource(LoadResource(self, r)), w, h);
}

static LRESULT CALLBACK on(HWND w, UINT m, WPARAM a, LPARAM b) {
  if (m == WM_NCHITTEST) return phase == 2 ? HTCLIENT : HTCAPTION; /* it can be dragged anywhere by the icon */
  if (m == WM_LBUTTONUP || (m == WM_KEYDOWN && (a == VK_ESCAPE || a == VK_RETURN || a == VK_SPACE)) || m == WM_CLOSE) { if (told) shut = 1; return 0; } /* while it works it can't be closed */
  if (m == WM_SETCURSOR && phase == 2) { SetCursor(LoadCursorW(NULL, (LPCWSTR)IDC_HAND)); return TRUE; }
  if (m == WM_NCLBUTTONDBLCLK || m == WM_NCRBUTTONUP) return 0;
  return DefWindowProcW(w, m, a, b);
}

/** Where the browser says its circle is, in the screen's own pixels: "x y size". */
static int called(float *to) {
  char s[80]; DWORD n = 0;
  HANDLE f = CreateFileW(circle, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
  if (f == INVALID_HANDLE_VALUE) return 0;
  ReadFile(f, s, sizeof s - 1, &n, NULL); CloseHandle(f); s[n] = 0;
  int x, y, z;
  if (sscanf(s, "%d %d %d.", &x, &y, &z) != 3 || !strchr(s, '.')) return 0; /* the full stop says that it is whole */
  to[0] = x; to[1] = y; to[2] = within(z, 16, 400);
  return 1;
}

static DWORD WINAPI run(void *nothing) {
  /* pixels as they are, also on a second screen with another size */
  typedef HANDLE (WINAPI *Aware)(HANDLE);
  Aware aware = (Aware)(void *)GetProcAddress(GetModuleHandleW(L"user32.dll"), "SetThreadDpiAwarenessContext");
  if (aware) aware((HANDLE)-4);
  POINT p; GetCursorPos(&p);
  HMONITOR screen = MonitorFromPoint(p, MONITOR_DEFAULTTOPRIMARY);
  MONITORINFO mi = { sizeof mi }; GetMonitorInfoW(screen, &mi);
  UINT dx = 96, dy = 96;
  HMODULE core = LoadLibraryW(L"shcore.dll");
  typedef HRESULT (WINAPI *Dpi)(HMONITOR, int, UINT *, UINT *);
  Dpi dpi = core ? (Dpi)(void *)GetProcAddress(core, "GetDpiForMonitor") : NULL;
  if (!dpi || dpi(screen, 0, &dx, &dy)) { HDC d = GetDC(NULL); dx = GetDeviceCaps(d, LOGPIXELSX); ReleaseDC(NULL, d); }
  float k = within(dx / 96.f, 1, 3), room = (float)(mi.rcWork.bottom - mi.rcWork.top) / SIDE;
  if (room > .5f && k > room) k = room;
  BOOL moves = TRUE; SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, &moves, 0);

  static Pics art[ART];
#define X(id, name, w, h) art[id] = fetch(name, w, h);
  EVERY(X)
#undef X
  art[LABEL] = before ? fetch("updating", UPDATING_W, UPDATING_H) : fetch("installing", INSTALLING_W, INSTALLING_H);
  Scene s = scene(art, k, !moves);
  int side = s.view.w, x = (mi.rcWork.left + mi.rcWork.right - side) / 2, y = (mi.rcWork.top + mi.rcWork.bottom - side) / 2, fine = side > 0 && s.felt.at[0].px;
  for (int i = 0; i < NOTE; i++) fine = fine && art[i].n;

  HINSTANCE app = GetModuleHandleW(NULL);
  WNDCLASSW c = { .lpfnWndProc = on, .hInstance = self, .lpszClassName = L"HummingbirdSetup", .hIcon = LoadIconW(app, MAKEINTRESOURCEW(103)), .hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW) };
  RegisterClassW(&c);
  HWND w = fine ? CreateWindowExW(WS_EX_LAYERED | WS_EX_APPWINDOW, c.lpszClassName, before ? L"Updating Hummingbird Browser" : L"Installing Hummingbird Browser", WS_POPUP | WS_SYSMENU | WS_MINIMIZEBOX, x, y, side, side, NULL, NULL, self, NULL) : NULL;
  HDC dc = CreateCompatibleDC(NULL);
  BITMAPINFO bi = { { sizeof(BITMAPINFOHEADER), side, -side, 1, 32, BI_RGB } };
  uint32_t *px = NULL;
  HBITMAP map = w ? CreateDIBSection(dc, &bi, DIB_RGB_COLORS, (void **)&px, NULL, 0) : NULL;
  good = w && dc && px;
  SetEvent(shown);
  if (!good) { if (w) DestroyWindow(w); goto out; }
  HGDIOBJ old = SelectObject(dc, map);
  SetClassLongPtrW(w, GCLP_HICONSM, (LONG_PTR)LoadImageW(app, MAKEINTRESOURCEW(103), IMAGE_ICON, GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), 0));
  CoInitialize(NULL);
  ITaskbarList3 *bar = NULL; /* the button in the taskbar fills up too */
  if (SUCCEEDED(CoCreateInstance(&CLSID_TaskbarList, NULL, CLSCTX_INPROC_SERVER, &IID_ITaskbarList3, (void **)&bar))) ITaskbarList3_HrInit(bar); else bar = NULL;
  HMODULE dwm = LoadLibraryW(L"dwmapi.dll");
  typedef HRESULT (WINAPI *Flush)(void);
  Flush flush = dwm ? (Flush)(void *)GetProcAddress(dwm, "DwmFlush") : NULL;

  LARGE_INTEGER hz, last, now; QueryPerformanceFrequency(&hz); QueryPerformanceCounter(&last);
  HANDLE eyes = CreateThread(NULL, 0, watch, NULL, 0, NULL);
  Pics whole_ = { 0 }; /* the finished icon, for its way to the bar */
  float left = 0; int first = 1, cent = -1;
  for (;;) {
    MSG m;
    while (PeekMessageW(&m, NULL, 0, 0, PM_REMOVE)) { TranslateMessage(&m); DispatchMessageW(&m); }
    QueryPerformanceCounter(&now);
    float dt = (float)(now.QuadPart - last.QuadPart) / hz.QuadPart;
    if (dt < .0145f) { if (!flush || flush()) Sleep(4); continue; } /* at most as often as an ordinary screen shows it */
    last = now; dt = within(dt, 0, .05f);
    s.want = phase == 1 ? 1 : .01f + part / 10000.f * .95f; /* the last bit is for changing places with the old one */
    if (phase == 2 && s.state != FAILED && !shut) {
      if (!art[NOTE].n) art[NOTE] = broken ? fetch("inuse", INUSE_W, INUSE_H) : fetch("nospace", NOSPACE_W, NOSPACE_H);
      to_state(&s, FAILED); told = 1;
      if (bar) { ITaskbarList3_SetProgressState(bar, w, TBPF_ERROR); }
      SetWindowTextW(w, L"Hummingbird Browser couldn\x2019t be installed"); SetForegroundWindow(w);
    }
    int leaves = 0; /* it is looked at again below: 0 stays, else the state in which it goes */
    if (whole(&s)) {
      left += dt;
      if (called(s.to)) {
        RECT r; GetWindowRect(w, &r);
        s.to[0] -= (r.left + r.right) / 2.f; s.to[1] -= (r.top + r.bottom) / 2.f;
        leaves = s.calm || IsIconic(w) ? FADING : FLYING;
      } else if (left > 15) leaves = FADING; /* the browser doesn't say anything */
    }
    if (shut && s.state == FAILED) leaves = FADING;
    if (leaves) {
      Pic q = blank(side, side); paint(&s);
      if (q.px) { memcpy(q.px, s.view.px, (size_t)side * side * 4); whole_ = (Pics){ { q }, 1 }; smaller(&whole_); }
      RECT r; GetWindowRect(w, &r); x = r.left; y = r.top;
      to_state(&s, leaves);
    }
    if (!step(&s, dt)) break;
    int going = s.state == FLYING || s.state == FADING;
    if (going) { float c_ = side / 2.f; wipe(&s.view); put(&s.view, &whole_, (Move){ s.scale, 0, 0, s.scale, c_ * (1 - s.scale), c_ * (1 - s.scale) }, 1, NULL); } else paint(&s);
    GdiFlush(); memcpy(px, s.view.px, (size_t)side * side * 4);
    POINT zero = { 0, 0 }, at = { x + (int)s.ox, y + (int)s.oy }; SIZE z = { side, side };
    BLENDFUNCTION f = { AC_SRC_OVER, 0, s.state == FADING ? (BYTE)(255 * (1 - within(s.since / .28f, 0, 1))) : s.state == FLYING ? (BYTE)(255 * (1 - within((s.since - .48f) / .1f, 0, 1))) : 255, AC_SRC_ALPHA };
    UpdateLayeredWindow(w, NULL, s.state == FLYING ? &at : NULL, &z, dc, &zero, 0, &f, ULW_ALPHA);
    if (first) { first = 0; ShowWindow(w, SW_SHOWNORMAL); SetForegroundWindow(w); }
    if (bar && s.state == SEWING && (int)(s.done * 100) != cent) { cent = (int)(s.done * 100); ITaskbarList3_SetProgressValue(bar, w, cent, 100); }
    if (bar && s.state == RESTING && cent >= 0) { cent = -1; ITaskbarList3_SetProgressState(bar, w, TBPF_NOPROGRESS); }
  }
  if (bar) ITaskbarList3_Release(bar);
  DestroyWindow(w);
  SelectObject(dc, old);
  if (eyes) { WaitForSingleObject(eyes, 3000); CloseHandle(eyes); }
  drop(&whole_); CoUninitialize();
out:
  if (map) DeleteObject(map);
  if (dc) DeleteDC(dc);
  UnregisterClassW(L"HummingbirdSetup", self);
  rid(&s);
  for (int i = 0; i < ART; i++) drop(&art[i]);
  DeleteFileW(circle);
  return 0;
}

#define CALL(name) __declspec(dllexport) void __cdecl name(HWND parent, int size, wchar_t *vars, Stack **st, void *more)
CALL(show) {
  wchar_t n[40], b[8];
  pop(st, folder, MAX_PATH); pop(st, n, 40); pop(st, b, 8);
  bytes = 0; for (wchar_t *c = n; *c >= '0' && *c <= '9'; c++) bytes = bytes * 10 + (*c - '0');
  before = *b == '1';
  if (bytes < 1) bytes = 3e8f;
  GetTempPathW(MAX_PATH - 24, circle); lstrcatW(circle, L"hummingbird-circle"); DeleteFileW(circle);
  shown = CreateEventW(NULL, TRUE, FALSE, NULL);
  thread = CreateThread(NULL, 0, run, NULL, 0, NULL);
  if (thread) WaitForSingleObject(shown, 5000);
  push(st, good ? L"1" : L"0");
}
CALL(done) { phase = 1; }
CALL(fail) { wchar_t b[8]; pop(st, b, 8); broken = *b == '1'; phase = 2; }
CALL(wait) { if (thread) { WaitForSingleObject(thread, INFINITE); CloseHandle(thread); thread = NULL; } }
BOOL WINAPI DllMain(HINSTANCE h, DWORD why, void *x) { if (why == DLL_PROCESS_ATTACH) { self = h; DisableThreadLibraryCalls(h); } return TRUE; }

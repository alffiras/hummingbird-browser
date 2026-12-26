/* Puts one picture on the Windows clipboard and says when it has been pasted.

   hummingbird-clip.exe <picture as a DIB> <picture as a PNG>

   The picture is only promised to Windows. When a program really pastes, Windows asks for it, and that is how a paste is
   noticed; merely looking at what kind of thing is on the clipboard asks for nothing. The files are read at that moment, so
   while it waits this program holds no picture in memory.

   It writes one line at a time: "ready", then "pasted" or "gone" (something else was copied). It ends by itself after either,
   and when its input is closed. A picture that was pasted, or was still waiting when it ends, stays on the clipboard.

   hummingbird-clip.exe drop

   While a clip is dragged into another program: waits until the mouse button is let go, and writes "taken" when the pointer
   showed, up to then, that the program under it would take the clip. Otherwise it writes "kept". */
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>

enum { ASKED = 1, KEYS = 2 };
static wchar_t *dib, *png;
static UINT PNG;
static HWND me;
static BOOL own, pasted, down;
static DWORD since;

static void say(const char *s) { DWORD n; WriteFile(GetStdHandle(STD_OUTPUT_HANDLE), s, lstrlenA(s), &n, NULL); }

static HGLOBAL file(const wchar_t *path) {
  HANDLE f = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ | FILE_SHARE_DELETE, NULL, OPEN_EXISTING, 0, NULL);
  if (f == INVALID_HANDLE_VALUE) return NULL;
  DWORD size = GetFileSize(f, NULL), got = 0;
  HGLOBAL h = GlobalAlloc(GMEM_MOVEABLE, size);
  if (h) {
    void *p = GlobalLock(h);
    BOOL ok = ReadFile(f, p, size, &got, NULL) && got == size;
    GlobalUnlock(h);
    if (!ok) { GlobalFree(h); h = NULL; }
  }
  CloseHandle(f);
  return h;
}

static void give(UINT format) {
  HGLOBAL h = format == PNG ? file(png) : format == CF_DIB ? file(dib) : NULL;
  if (h && !SetClipboardData(format, h)) GlobalFree(h);
}

static BOOL open(void) { for (int i = 0; i < 40; i++) { if (OpenClipboard(me)) return TRUE; Sleep(25); } return FALSE; }

/* Another program may hold the clipboard for a moment, so it is tried for a second. */
static BOOL promise(void) {
  if (!open()) return FALSE;
  EmptyClipboard();
  own = TRUE;
  /* it leaves Clips once it is pasted, so it is kept out of the clipboard history and off other devices */
  static const wchar_t *no[] = { L"ExcludeClipboardContentFromMonitorProcessing", L"CanIncludeInClipboardHistory", L"CanUploadToCloudClipboard" };
  for (int i = 0; i < 3; i++) {
    HGLOBAL h = GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, sizeof(DWORD));
    if (h && !SetClipboardData(RegisterClipboardFormatW(no[i]), h)) GlobalFree(h);
  }
  SetClipboardData(PNG, NULL);
  SetClipboardData(CF_DIB, NULL);
  CloseClipboard();
  since = GetTickCount();
  return TRUE;
}

/* A program that keeps an eye on the clipboard reads it at once, or from behind the window in use. A paste comes later, from
   the window in use, right after a key or a click. */
static BOOL paste(void) {
  DWORD now = GetTickCount(), reader = 0, front = 0;
  if (now - since < 400) return FALSE;
  HWND w = GetOpenClipboardWindow();
  if (w) GetWindowThreadProcessId(w, &reader);
  GetWindowThreadProcessId(GetForegroundWindow(), &front);
  if (reader && reader == front) return TRUE;
  LASTINPUTINFO last = { sizeof last };
  return GetLastInputInfo(&last) && now - last.dwTime < 1500;
}

static void done(void) { if (pasted) return; pasted = TRUE; KillTimer(me, KEYS); say("pasted\n"); SetTimer(me, ASKED, 600, NULL); }

static LRESULT CALLBACK on(HWND w, UINT m, WPARAM a, LPARAM b) {
  switch (m) {
    case WM_RENDERFORMAT: {
      BOOL yes = paste();
      give((UINT)a);
      /* handed to a program that only watches: from now on the paste keys are looked at, because Windows won't ask again */
      if (yes) done(); else if (!pasted) { down = TRUE; SetTimer(w, KEYS, 30, NULL); }
      return 0;
    }
    case WM_RENDERALLFORMATS:
      if (open()) { if (GetClipboardOwner() == w) { give(PNG); give(CF_DIB); } CloseClipboard(); }
      return 0;
    case WM_DESTROYCLIPBOARD:
      if (own) { own = FALSE; if (!pasted) say("gone\n"); PostQuitMessage(0); }
      return 0;
    case WM_TIMER:
      if (a == ASKED) { KillTimer(w, ASKED); DestroyWindow(w); }
      if (a == KEYS) {
        BOOL ctrl = GetAsyncKeyState(VK_CONTROL) < 0, shift = GetAsyncKeyState(VK_SHIFT) < 0, alt = GetAsyncKeyState(VK_MENU) < 0;
        BOOL is = !alt && ((ctrl && GetAsyncKeyState('V') < 0) || (shift && !ctrl && GetAsyncKeyState(VK_INSERT) < 0));
        if (is && !down && GetTickCount() - since > 400) done();
        down = is;
      }
      return 0;
    case WM_CLOSE: DestroyWindow(w); return 0; /* Windows asks for whatever is still only promised */
    case WM_DESTROY: own = FALSE; PostQuitMessage(0); return 0;
  }
  return DefWindowProcW(w, m, a, b);
}

/* the browser has closed its end: it is done with this clip, or it is gone itself */
static DWORD WINAPI hear(void *x) {
  char c[16]; DWORD n;
  while (ReadFile(GetStdHandle(STD_INPUT_HANDLE), c, sizeof c, &n, NULL) && n);
  PostMessageW(me, WM_CLOSE, 0, 0);
  return 0;
}

/* The size, hot spot and shape of a pointer, as one number. The pointers of two programs can only be told apart by looking. */
static DWORD64 look(HCURSOR c, int *w, int *h) {
  ICONINFO i;
  BITMAP b;
  DWORD64 sum = 14695981039346656037ull;
  if (!c || !GetIconInfo(c, &i)) return 0;
  sum = (sum ^ (i.xHotspot << 16 | i.yHotspot)) * 1099511628211ull;
  HBITMAP all[] = { i.hbmMask, i.hbmColor };
  HDC dc = GetDC(NULL);
  for (int k = 0; k < 2; k++) {
    if (!all[k] || !GetObjectW(all[k], sizeof b, &b)) continue;
    *w = b.bmWidth; *h = i.hbmColor ? b.bmHeight : b.bmHeight / 2;
    BITMAPINFO d = { { sizeof(BITMAPINFOHEADER), b.bmWidth, b.bmHeight, 1, 32, BI_RGB } };
    DWORD n = (DWORD)b.bmWidth * b.bmHeight, *p = HeapAlloc(GetProcessHeap(), HEAP_ZERO_MEMORY, n * 4);
    if (p && GetDIBits(dc, all[k], 0, b.bmHeight, p, &d, DIB_RGB_COLORS)) for (DWORD j = 0; j < n; j++) sum = (sum ^ p[j]) * 1099511628211ull;
    if (p) HeapFree(GetProcessHeap(), 0, p);
  }
  ReleaseDC(NULL, dc);
  if (i.hbmMask) DeleteObject(i.hbmMask);
  if (i.hbmColor) DeleteObject(i.hbmColor);
  return sum;
}

/* Windows has the pointers for dragging in ole32.dll: 1 for "not here", then move, copy and link. */
static BOOL takes(HCURSOR c) {
  int w = 0, h = 0;
  DWORD64 is = look(c, &w, &h);
  HMODULE ole = LoadLibraryW(L"ole32.dll");
  BOOL yes = FALSE;
  for (int n = 1; is && ole && n < 5; n++) {
    int x, y;
    HCURSOR o = LoadImageW(ole, MAKEINTRESOURCEW(n), IMAGE_CURSOR, w, h, 0);
    if (o && look(o, &x, &y) == is) { yes = n > 1; n = 5; }
    if (o) DestroyCursor(o);
  }
  return yes;
}

static int drop(void) {
  SetProcessDPIAware(); /* the pointers as large as the browser sees them */
  int key = GetSystemMetrics(SM_SWAPBUTTON) ? VK_RBUTTON : VK_LBUTTON;
  HCURSOR was = NULL;
  BOOL yes = FALSE;
  for (;;) {
    CURSORINFO c = { sizeof c };
    BOOL got = GetCursorInfo(&c);
    if (GetAsyncKeyState(key) >= 0) break; /* let go: what the pointer showed before this counts */
    if (GetAsyncKeyState(VK_ESCAPE) < 0) { yes = FALSE; break; } /* called off */
    if (got && c.hCursor != was) { was = c.hCursor; yes = takes(was); }
    Sleep(8);
  }
  say(yes ? "taken\n" : "kept\n");
  return 0;
}

int WINAPI wWinMain(HINSTANCE app, HINSTANCE was, wchar_t *line, int show) {
  int n;
  wchar_t **arg = CommandLineToArgvW(GetCommandLineW(), &n);
  if (n == 2 && !lstrcmpW(arg[1], L"drop")) return drop();
  if (n < 3) return 2;
  dib = arg[1]; png = arg[2];
  PNG = RegisterClipboardFormatW(L"PNG");
  WNDCLASSW c = { .lpfnWndProc = on, .hInstance = app, .lpszClassName = L"HummingbirdClip" };
  RegisterClassW(&c);
  me = CreateWindowExW(0, c.lpszClassName, L"", 0, 0, 0, 0, 0, HWND_MESSAGE, NULL, app, NULL);
  if (!me || !promise()) return 1;
  say("ready\n");
  CreateThread(NULL, 0, hear, NULL, 0, NULL);
  MSG m;
  while (GetMessageW(&m, NULL, 0, 0) > 0) DispatchMessageW(&m);
  return 0;
}

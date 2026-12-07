/* Test driver: run Triang.exe on a document, choose a method in Triangulate Points, save the
 * result (File > Save writes back to the document) and print the Spanning Ratio dialog's value.
 * Usage: drive.exe Triang.exe document buttonId   (1003 = Delaunay, 1010 = Greedy) */
#include <windows.h>
#include <stdio.h>
#define ID_TOOLS_TRIANGULATEPOINTS 32778
#define ID_TOOLS_SPANNINGRATIO     32787
#define IDC_MEASURE_SR 1013
static DWORD pid;
static HWND found; static const char *want;
static BOOL CALLBACK findTop(HWND h, LPARAM l) {
  DWORD p; char t[256]; GetWindowThreadProcessId(h, &p);
  if (p != pid || !IsWindowVisible(h)) return TRUE;
  GetWindowTextA(h, t, sizeof t);
  if (strstr(t, want)) { found = h; return FALSE; }
  return TRUE;
}
static HWND waitFor(const char *title, int ms) {
  for (int t = 0; t < ms; t += 100) { found = NULL; want = title; EnumWindows(findTop, 0); if (found) return found; Sleep(100); }
  return NULL;
}
int main(int argc, char **argv) {
  if (argc < 4) return 2;
  char cmd[1024]; snprintf(cmd, sizeof cmd, "\"%s\" \"%s\"", argv[1], argv[2]);
  STARTUPINFOA si = { sizeof si }; PROCESS_INFORMATION pi;
  if (!CreateProcessA(NULL, cmd, NULL, NULL, FALSE, 0, NULL, NULL, &si, &pi)) { printf("launch failed %lu\n", GetLastError()); return 1; }
  pid = pi.dwProcessId;
  HWND main = waitFor("Triang", 20000);
  if (!main) { printf("no main window\n"); return 1; }
  Sleep(1500);
  char title[256]; GetWindowTextA(main, title, sizeof title); printf("main window: %s\n", title);
  PostMessageA(main, WM_COMMAND, ID_TOOLS_TRIANGULATEPOINTS, 0);
  HWND dlg = waitFor("Triangulate Points", 10000);
  if (!dlg) { printf("no Triangulate dialog\n"); goto done; }
  Sleep(300);
  SendDlgItemMessageA(dlg, atoi(argv[3]), BM_CLICK, 0, 0); Sleep(200);
  SendDlgItemMessageA(dlg, IDOK, BM_CLICK, 0, 0);
  for (int t = 0; t < 120000 && IsWindow(dlg); t += 100) Sleep(100);
  Sleep(1500);
  PostMessageA(main, WM_COMMAND, 0xE103 /* ID_FILE_SAVE */, 0); Sleep(1500);
  printf("saved\n");
  DWORD t0 = GetTickCount();
  PostMessageA(main, WM_COMMAND, ID_TOOLS_SPANNINGRATIO, 0);
  HWND sr = waitFor("Spanning Ratio", 300000);
  if (!sr) { printf("no Spanning Ratio dialog\n"); goto done; }
  Sleep(300);
  char val[64] = ""; GetDlgItemTextA(sr, IDC_MEASURE_SR, val, sizeof val);
  printf("spanning ratio: %s (%lu ms)\n", val, GetTickCount() - t0);
  SendDlgItemMessageA(sr, IDOK, BM_CLICK, 0, 0);
done:
  Sleep(300);
  { DWORD code; GetExitCodeProcess(pi.hProcess, &code); printf("still running: %s\n", code == STILL_ACTIVE ? "yes" : "no (exited/crashed)"); }
  TerminateProcess(pi.hProcess, 0);
  return 0;
}

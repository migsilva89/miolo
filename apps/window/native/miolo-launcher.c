// The updater of Miolo 0.1.71 and earlier opens only an app that has a program with this name. It starts Miolo itself,
// the program beside it. scripts/window-pack.ts compiles it into the macOS app.
#include <mach-o/dyld.h>
#include <stdint.h>
#include <string.h>
#include <unistd.h>

int main(int count, char **words) {
  char path[4096];
  uint32_t size = sizeof path;

  (void)count;

  if (_NSGetExecutablePath(path, &size) != 0) {
    return 1;
  }

  strcpy(strrchr(path, '/') + 1, "Miolo");

  return execv(path, words);
}

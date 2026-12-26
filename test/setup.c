/* Draws the setup's picture without Windows: sh test/setup.sh. With a folder given it also leaves the frames there, to look at. */
#include <stdio.h>
#include "../build/setup/scene.h"
#include "../build/setup/bin/art.h"

static int bad;
static void ok(const char *name, int v) { printf("%s %s\n", v ? "ok  " : "FAIL", name); bad += !v; }
static Pics from(const char *n, int w, int h) {
  char at[300]; snprintf(at, sizeof at, "build/setup/bin/%s.bin", n);
  FILE *f = fopen(at, "rb"); void *b = malloc((size_t)w * h * 4);
  if (!f || fread(b, 4, (size_t)w * h, f) != (size_t)w * h) { printf("no %s\n", at); exit(1); }
  fclose(f); Pics p = take(b, w, h); free(b); return p;
}
static void leave(const char *dir, int n, const Pic *p) { /* on a plain desktop colour */
  if (!dir) return;
  char at[300]; snprintf(at, sizeof at, "%s/%04d.ppm", dir, n);
  FILE *f = fopen(at, "wb"); fprintf(f, "P6 %d %d 255\n", p->w, p->h);
  for (int i = 0; i < p->w * p->h; i++) { uint32_t v = p->px[i], r = 255 - (v >> 24); unsigned char c[3] = { (v >> 16 & 255) + 0x6f * r / 255, (v >> 8 & 255) + 0x8f * r / 255, (v & 255) + 0xb8 * r / 255 }; fwrite(c, 1, 3, f); }
  fclose(f);
}
static int solid(const Pic *p, float x, float y) { return p->px[(int)(p->h / 2.f + y) * p->w + (int)(p->w / 2.f + x)] >> 24; }

int main(int n, char **arg) {
  const char *dir = n > 1 && *arg[1] ? arg[1] : NULL; float k = n > 2 ? atof(arg[2]) : 1, takes = n > 3 ? atof(arg[3]) : 10;
  Pics art[ART] = { 0 };
#define X(id, name, w, h) art[id] = from(name, w, h);
  EVERY(X)
#undef X
  art[NOTE] = art[NOTE].n ? art[NOTE] : from("nospace", NOSPACE_W, NOSPACE_H);
  art[LABEL] = from("installing", INSTALLING_W, INSTALLING_H);
  Scene s = scene(art, k, 0);
  int f = 0, edge = 0, back = 0; float was = 0, most = 0;
  for (; f < 60 * 40 && !whole(&s); f++) {
    s.want = within(f / 60.f / takes, 0, .97f); if (f > 60 * takes) s.want = 1;
    step(&s, 1 / 60.f); paint(&s);
    if (s.done < was) back = 1;
    was = s.done;
    for (int i = 0; i < s.view.w && s.t > .4f; i++) if ((s.view.px[i] | s.view.px[(size_t)(s.view.h - 1) * s.view.w + i] | s.view.px[(size_t)i * s.view.w] | s.view.px[(size_t)i * s.view.w + s.view.w - 1]) >> 24) edge++;
    if (s.state == SEWING && s.since > 1.2f) { float r = s.b.turn * .0174533f, z = s.b.size / 100, x, y; needle(&s, s.done * STITCHES, &x, &y); float bx = s.b.x + (beak[0] * cosf(r) - beak[1] * sinf(r)) * z * s.b.face, by = s.b.y + (beak[0] * sinf(r) + beak[1] * cosf(r)) * z; most = fmaxf(most, hypotf(bx - x, by - y) / k); }
    leave(dir, f, &s.view);
  }
  printf("     %.1f s, beak at most %.0f px from the thread\n", s.t, most);
  ok("every stitch is sewn, and the bird comes home", s.sewn == STITCHES && whole(&s));
  ok("the thread never goes back", !back);
  ok("nothing is cut off at the edge of the window", !edge);
  ok("the beak stays at the thread", most < 45);
  ok("the icon is there, and the desktop around it is free", solid(&s.view, 0, 0) == 255 && !solid(&s.view, -330 * k, -330 * k));
  s.to[0] = 600; s.to[1] = -200; s.to[2] = 46 * k; to_state(&s, FLYING);
  int g = 0; while (step(&s, 1 / 60.f) && g < 200) g++;
  ok("it ends as the circle in the bar", g < 60 && fabsf(s.ox - 600) < 1 && fabsf(s.oy + 200) < 1 && fabsf(s.scale * ICON - 46) < .5f);
  rid(&s);
  s = scene(art, k, 0); s.want = .4f;
  for (int i = 0; i < 180; i++) step(&s, 1 / 60.f);
  to_state(&s, FAILED); for (int i = 0; i < 120; i++) step(&s, 1 / 60.f);
  paint(&s); leave(dir, 9999, &s.view);
  ok("a failure says so under the icon", solid(&s.view, 0, 200 * k) == 255);
  return !!bad;
}

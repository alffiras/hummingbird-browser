/* The picture on the desktop while the browser is being put in place: its icon, whose thread is sewn as the files arrive, with the
   hummingbird as the needle. Nothing here is about Windows, so test/setup.c can draw it on any computer.
   Lengths are the icon's: 0 to 100 across, from its middle and with y down once they reach the screen. */
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include "stitches.h"

typedef struct { int w, h; uint32_t *px; } Pic;   /* blue, green, red, alpha; colours already multiplied by alpha */
typedef struct { Pic at[6]; int n; } Pics;        /* the picture, and again at half the size, a quarter ... */
typedef struct { float a, b, c, d, x, y; } Move;  /* X = a x + c y + x', Y = b x + d y + y' */
enum { FELT, THREAD, BACK1, BACK2, BODY, EYE, WING1, WING2, WING3, DIGITS, PERCENT, LABEL, NAME, NOTE, ART };

static float mixf(float a, float b, float t) { return a + (b - a) * t; }
static float within(float v, float a, float b) { return v < a ? a : v > b ? b : v; }
static float smooth(float t) { t = within(t, 0, 1); return t * t * (3 - 2 * t); }
static float easeout(float t) { t = 1 - within(t, 0, 1); return 1 - t * t * t * t; }

static Pic blank(int w, int h) { Pic p = { w, h, calloc((size_t)w * h, 4) }; if (!p.px) p.w = p.h = 0; return p; }
static void wipe(Pic *p) { if (p->px) memset(p->px, 0, (size_t)p->w * p->h * 4); }

static void smaller(Pics *p) {
  for (p->n = 1; p->n < 6; p->n++) {
    Pic s = p->at[p->n - 1];
    if (s.w < 12 || s.h < 12) return;
    Pic d = blank(s.w / 2, s.h / 2);
    if (!d.px) return;
    for (int y = 0; y < d.h; y++) for (int x = 0; x < d.w; x++) {
      const uint32_t *q = s.px + 2 * y * s.w + 2 * x, f[4] = { q[0], q[1], q[s.w], q[s.w + 1] };
      uint32_t o = 0;
      for (int k = 0; k < 32; k += 8) o |= (((f[0] >> k & 255) + (f[1] >> k & 255) + (f[2] >> k & 255) + (f[3] >> k & 255) + 2) >> 2) << k;
      d.px[y * d.w + x] = o;
    }
    p->at[p->n] = d;
  }
}
/** Takes a picture as it lies in the file, with colours that are not multiplied yet. */
static Pics take(const void *raw, int w, int h) {
  Pics p = { { blank(w, h) }, 1 };
  const uint32_t *s = raw;
  for (int i = 0; i < p.at[0].w * p.at[0].h; i++) {
    uint32_t v = s[i], a = v >> 24, o = a << 24;
    for (int k = 0; k < 24; k += 8) o |= ((v >> k & 255) * a + 127) / 255 << k;
    p.at[0].px[i] = o;
  }
  smaller(&p);
  return p;
}
static void drop(Pics *p) { for (int i = 0; i < p->n; i++) free(p->at[i].px); p->n = 0; }

static Move turned(Move m, float deg) { float s = sinf(deg * .0174532925f), c = cosf(deg * .0174532925f); return (Move){ m.a * c + m.c * s, m.b * c + m.d * s, m.c * c - m.a * s, m.d * c - m.b * s, m.x, m.y }; }
static Move moved(Move m, float x, float y) { m.x += m.a * x + m.c * y; m.y += m.b * x + m.d * y; return m; }
static Move sized(Move m, float x, float y) { m.a *= x; m.b *= x; m.c *= y; m.d *= y; return m; }

/** Draws a picture. `line`, when given, is a piece of a stitch: only what lies along it is drawn. */
static void put(Pic *to, const Pics *p, Move m, float alpha, const float *line) {
  if (!p->n || !p->at[0].px || alpha <= 0) return;
  float across = sqrtf(m.a * m.a + m.b * m.b), down = sqrtf(m.c * m.c + m.d * m.d), k = across > down ? across : down;
  int l = 0;
  while (l < p->n - 1 && k < .56f) { l++; k *= 2; }
  const Pic *s = &p->at[l];
  if (!s->px) return;
  m = sized(m, (float)p->at[0].w / s->w, (float)p->at[0].h / s->h);
  float det = m.a * m.d - m.b * m.c;
  if (fabsf(det) < 1e-5f) return;
  float x0 = 1e9f, y0 = 1e9f, x1 = -1e9f, y1 = -1e9f;
  for (int i = 0; i < 4; i++) {
    float u = i & 1 ? s->w : 0, v = i & 2 ? s->h : 0, x = m.a * u + m.c * v + m.x, y = m.b * u + m.d * v + m.y;
    x0 = fminf(x0, x); x1 = fmaxf(x1, x); y0 = fminf(y0, y); y1 = fmaxf(y1, y);
  }
  float lx = 0, ly = 0, len = 1, wide = 0;
  if (line) {
    lx = line[2] - line[0]; ly = line[3] - line[1]; len = sqrtf(lx * lx + ly * ly) + 1e-6f; lx /= len; ly /= len; wide = line[4];
    x0 = fmaxf(x0, fminf(line[0], line[2]) - wide); x1 = fminf(x1, fmaxf(line[0], line[2]) + wide);
    y0 = fmaxf(y0, fminf(line[1], line[3]) - wide); y1 = fminf(y1, fmaxf(line[1], line[3]) + wide);
  }
  int X0 = x0 < 0 ? 0 : (int)x0, Y0 = y0 < 0 ? 0 : (int)y0, X1 = x1 > to->w - 1 ? to->w - 1 : (int)x1, Y1 = y1 > to->h - 1 ? to->h - 1 : (int)y1;
  float ia = m.d / det, ib = -m.b / det, ic = -m.c / det, id = m.a / det;
  int32_t du = (int32_t)(ia * 65536), dv = (int32_t)(ib * 65536);
  int much = (int)(within(alpha, 0, 1) * 256 + .5f);
  for (int y = Y0; y <= Y1; y++) {
    float px = X0 + .5f - m.x, py = y + .5f - m.y;
    int32_t u = (int32_t)((ia * px + ic * py - .5f) * 65536), v = (int32_t)((ib * px + id * py - .5f) * 65536);
    uint32_t *o = to->px + (size_t)y * to->w + X0;
    for (int x = X0; x <= X1; x++, o++, u += du, v += dv) {
      int su = u >> 16, sv = v >> 16;
      if (su < -1 || sv < -1 || su >= s->w || sv >= s->h) continue;
      int here = much;
      if (line) {
        float dx = x + .5f - line[0], dy = y + .5f - line[1], t = dx * lx + dy * ly;
        if (t < -wide || t > len + (line[5] ? wide : 0) || fabsf(dx * ly - dy * lx) > wide) continue;
      }
      uint32_t fu = (u >> 8) & 255, fv = (v >> 8) & 255, w[4] = { (256 - fu) * (256 - fv), fu * (256 - fv), (256 - fu) * fv, fu * fv };
      uint32_t q[4] = { 0 };
      if (sv >= 0) { const uint32_t *r = s->px + (size_t)sv * s->w; if (su >= 0) q[0] = r[su]; if (su + 1 < s->w) q[1] = r[su + 1]; }
      if (sv + 1 < s->h) { const uint32_t *r = s->px + (size_t)(sv + 1) * s->w; if (su >= 0) q[2] = r[su]; if (su + 1 < s->w) q[3] = r[su + 1]; }
      if (!(q[0] | q[1] | q[2] | q[3])) continue;
      uint32_t c[4], out = 0, was = *o;
      for (int i = 0; i < 4; i++) c[i] = (((q[0] >> 8 * i & 255) * w[0] + (q[1] >> 8 * i & 255) * w[1] + (q[2] >> 8 * i & 255) * w[2] + (q[3] >> 8 * i & 255) * w[3]) >> 8) * here >> 8; /* 0 to 65280 */
      uint32_t rest = 65280 - c[3];
      for (int i = 0; i < 4; i++) { uint32_t n = (c[i] + ((was >> 8 * i & 255) * rest) / 255 + 128) >> 8; out |= (n > 255 ? 255 : n) << 8 * i; }
      *o = out;
    }
  }
}

/* ---------- the bird ---------- */
typedef struct { float x, y, size, turn, face, flap; } Bird; /* its middle, and how it holds itself */
static const struct { int pic, x, y; float ox, oy, z, wide, soft; } parts[] = { /* as in src/ui/settings/bird.js; x and y less the 20 px its shadow needs */
  { BACK1, 420, 12, 60, 50, -1, -46, 2.2f }, { BACK2, 400, -16, 60, 50, -.7f, -34, 1.6f }, { BODY, 96, 136, 0, 0, 0, 0, 0 }, { EYE, 476, 212, 69.6f, 66.8f, .3f, 0, 0 },
  { WING1, 40, 232, 66, 47, .5f, 34, 2.6f }, { WING2, 76, 112, 66, 47, .8f, 44, 2 }, { WING3, 176, 4, 66, 47, 1.1f, 54, 1.5f } };
static const float beak[2] = { 47, -26 }; /* its tip */

static void bird(Pic *to, const Pics *art, Bird b, float t, float shut, float alpha) {
  float u = b.size / 100, f = fabsf(b.face) < .08f ? (b.face < 0 ? -.08f : .08f) : b.face;
  Move at = turned((Move){ f * u, 0, 0, u, b.x, b.y }, b.turn);
  for (int i = 0; i < 7; i++) {
    float px = 100 / 720.f, ox = parts[i].ox - 50, oy = 50 - parts[i].oy, wide = parts[i].wide;
    int back = i < 2, eye = parts[i].pic == EYE, ghosts = wide && b.flap > .25f;
    for (int g = ghosts ? 0 : 2; g < 3; g++) {
      Move m = at;
      if (wide) {
        float rest = sinf(t * 1.7f - parts[i].z) * parts[i].soft, beat = (back ? -.8f : 1) * fabsf(wide) * (.15f + .85f * sinf(t * 52 - 1.1f + .55f * g));
        m = moved(turned(moved(m, ox, oy), mixf(rest, beat, b.flap)), -ox, -oy);
      }
      if (eye && shut > 0) m = moved(sized(moved(m, ox, oy), 1, 1 - .92f * shut), -ox, -oy);
      put(to, &art[parts[i].pic], sized(moved(m, parts[i].x * px - 50, parts[i].y * px - 50), px, px), alpha * (ghosts ? g == 2 ? .64f : .34f : 1), NULL);
    }
  }
}

/* ---------- the whole ---------- */
enum { SEWING, RESTING, FLYING, FADING, FAILED };
enum { SIDE = 700, ICON = 380 }; /* the window and the icon on an ordinary screen */
typedef struct {
  const Pics *art;
  float k;                 /* 2 on a screen at 200% */
  Pic view; Pics felt;     /* what is shown, and the felt with the thread it has so far */
  int sewn, state, calm;   /* calm: Windows is asked not to move things */
  float want, done, rate;  /* how far the work is, and how far the thread */
  float t, since;          /* seconds, in all and in this state */
  Bird b, from;
  float nx, ny;            /* the needle */
  float to[3];             /* the circle in the bar: its middle from the window's middle, and its size */
  float ox, oy, scale;     /* where the window has gone, and how large the icon is */
} Scene;

static float unit(const Scene *s) { return ICON * s->k / 100; }
static void to_state(Scene *s, int state) { s->state = state; s->since = 0; s->from = s->b; }

static Scene scene(const Pics *art, float k, int calm) {
  Scene s = { .art = art, .k = k, .calm = calm, .scale = 1, .view = blank((int)(SIDE * k), (int)(SIDE * k)) };
  s.felt = (Pics){ { s.view.px ? blank(s.view.w, s.view.h) : (Pic){ 0 } }, 1 };
  float u = unit(&s), c = s.view.w / 2.f;
  if (s.felt.at[0].px) put(&s.felt.at[0], &art[FELT], (Move){ u / 7.68f, 0, 0, u / 7.68f, c - (50 + 48 / 7.68f) * u, c - (50 + 48 / 7.68f) * u }, 1, NULL);
  s.nx = (stitches[0][0] - 50) * u; s.ny = (50 - stitches[0][1]) * u;
  s.b = (Bird){ s.nx * 1.5f, s.ny - 130 * k, .3f * ICON * k, 10, -1, 1 };
  s.from = s.b;
  return s;
}
static void rid(Scene *s) { free(s->view.px); drop(&s->felt); }

/** One stitch of the thread, or its beginning. */
static void sew(Scene *s, Pic *to, int i, float much) {
  float u = unit(s), c = to->w / 2.f;
  const float *p = stitches[i];
  Move m = { u / 7.68f, 0, 0, u / 7.68f, c - 50 * u, c - 50 * u };
  for (int h = 0; h < 2; h++) {
    float q = within(much * 2 - h, 0, 1), x = c + (p[2 * h] - 50) * u, y = c + (50 - p[2 * h + 1]) * u, X = c + (p[2 * h + 2] - 50) * u, Y = c + (50 - p[2 * h + 3]) * u;
    if (q > 0) put(to, &s->art[THREAD], m, 1, (float[]){ x, y, mixf(x, X, q), mixf(y, Y, q), 1.25f * u, h == 1 && q >= 1 });
  }
}

/** Where the needle is after `n` stitches, from the middle. */
static void needle(const Scene *s, float n, float *x, float *y) {
  int i = (int)within(n, 0, STITCHES - 1);
  float f = within(n - i, 0, 1), u = unit(s);
  const float *p = stitches[i], *q = i + 1 < STITCHES ? stitches[i + 1] : p + 4;
  float a[2] = { p[0], p[1] }, b[2] = { p[2], p[3] }, g = f / .28f;
  if (f > .28f) { a[0] = p[2]; a[1] = p[3]; b[0] = p[4]; b[1] = p[5]; g = (f - .28f) / .28f; }
  if (f > .56f) { a[0] = p[4]; a[1] = p[5]; b[0] = q[0]; b[1] = q[1]; g = (f - .56f) / .44f; }
  *x = (mixf(a[0], b[0], g) - 50) * u; *y = (50 - mixf(a[1], b[1], g)) * u;
}

/** Moves everything on by `dt` seconds. False once there is nothing left to show. */
static int step(Scene *s, float dt) {
  float u = unit(s), was = s->done;
  s->t += dt; s->since += dt;
  if (s->state == SEWING) {
    float ease = s->want >= 1 ? 7 : 3; /* the rest of the thread goes in quickly once the files are there */
    if (s->since > .5f || s->calm) s->done += (s->want - s->done) * (1 - expf(-dt * ease)) + (s->want >= 1 ? dt * .12f : 0);
    s->done = within(s->done, was, 1);
    s->rate = mixf(s->rate, (s->done - was) * STITCHES / dt, 1 - expf(-dt * 4));
    float n = s->done * STITCHES, x, y;
    while (s->sewn < (int)n && s->sewn < STITCHES) sew(s, &s->felt.at[0], s->sewn++, 1);
    needle(s, n, &x, &y);
    float quick = 1 - expf(-dt / .055f), slow = 1 - expf(-dt / .1f);
    s->nx = mixf(s->nx, x, quick); s->ny = mixf(s->ny, y, quick);
    /* its body stays outside the sheets, its beak points in */
    float face = s->nx > 0 ? -1 : 1, in = atan2f(-s->ny, fabsf(s->nx)) * 57.29578f, turn = within((in + 22) * .7f, -35, 62);
    s->b.face = mixf(s->b.face, face, slow); s->b.turn = mixf(s->b.turn, turn, slow);
    s->b.size = mixf(s->b.size, .43f * ICON * s->k, slow); s->b.flap = 1;
    float tug = fabsf(sinf((n - (int)n) * 3.14159f)) * within(1.4f - s->rate / 14, 0, 1) * 1.6f * u, out = sqrtf(s->nx * s->nx + s->ny * s->ny) + 1;
    float r = s->b.turn * .0174533f, k = s->b.size / 100, bx = (beak[0] * cosf(r) - beak[1] * sinf(r)) * k * s->b.face, by = (beak[0] * sinf(r) + beak[1] * cosf(r)) * k;
    float px = s->nx * (1 + tug / out) - bx, py = s->ny * (1 + tug / out) - by + sinf(s->t * 3.1f) * .35f * u, in_ = s->calm ? 1 : smooth(s->since / .9f);
    s->b.x = mixf(s->from.x, px, in_); s->b.y = mixf(s->from.y, py, in_) - sinf(in_ * 3.14159f) * 4 * u * (in_ < 1);
    if (s->done >= 1 && s->since > 1) to_state(s, RESTING);
  } else if (s->state == RESTING || s->state == FAILED) { /* it settles where it belongs: the icon is whole */
    float q = s->calm ? 1 : smooth(s->since / .95f), soft = s->state == RESTING ? 1 : .8f;
    s->b.x = mixf(s->from.x, 0, q) - sinf(q * 3.14159f) * 9 * u; s->b.y = mixf(s->from.y, 0, q) - sinf(q * 3.14159f) * 12 * u;
    s->b.size = mixf(s->from.size, ICON * s->k * soft, easeout(s->since / 1.1f)); s->b.turn = mixf(s->from.turn, 0, q); s->b.face = mixf(s->from.face, 1, smooth(s->since / .5f));
    s->b.flap = 1 - smooth((s->since - .75f) / .45f);
  } else { /* off to the bar, where it becomes the circle */
    float q = within(s->since / (s->state == FLYING ? .58f : .3f), 0, 1), e = q * q * (3 - 2 * q);
    if (s->state == FLYING) {
      s->scale = mixf(1, s->to[2] / (ICON * s->k), e); s->ox = s->to[0] * e; s->oy = s->to[1] * e - sinf(e * 3.14159f) * 60 * s->k;
    }
    return q < 1;
  }
  return 1;
}
/** Whether the bird is home, so the icon may leave. */
static int whole(const Scene *s) { return s->state == RESTING && s->since > 1.25f; }

static void text(Scene *s, float alpha) {
  const Pics *a = s->art;
  float k = s->k / 2, c = s->view.w / 2.f, x = c + 1 * unit(s), y = c - 1.5f * unit(s);
  int n = (int)(s->done * 100 + .001f), d[3] = { n / 100, n / 10 % 10, n % 10 }, from = n > 99 ? 0 : n > 9 ? 1 : 2, one = a[DIGITS].at[0].w / 10, high = a[DIGITS].at[0].h;
  float w = ((3 - from) * one + a[PERCENT].at[0].w + 6) * k, l = x - w / 2;
  for (int i = from; i < 3; i++, l += one * k) {
    Pic g = { one, high, NULL };
    Pics p = { { g }, 1 };
    p.at[0].px = malloc((size_t)one * high * 4);
    if (!p.at[0].px) return;
    for (int r = 0; r < high; r++) memcpy(p.at[0].px + r * one, a[DIGITS].at[0].px + (size_t)r * one * 10 + d[i] * one, one * 4u);
    smaller(&p); put(&s->view, &p, (Move){ k, 0, 0, k, l, y - (high - 16) * k }, alpha, NULL); drop(&p);
  }
  put(&s->view, &a[PERCENT], (Move){ k, 0, 0, k, l + 6 * k, y - (a[PERCENT].at[0].h - 16) * k }, alpha, NULL);
  for (int i = 0; i < 2; i++) { const Pics *p = &a[LABEL + i]; put(&s->view, p, (Move){ k, 0, 0, k, x - p->at[0].w * k / 2, y + (18 + 44 * i) * k }, alpha, NULL); }
}

static void paint(Scene *s) {
  float c = s->view.w / 2.f, in = s->calm ? 1 : s->state == SEWING ? within(s->since / .2f, 0, 1) : 1, grow = 1;
  if (s->state == SEWING && !s->calm) { float q = within(s->since / .55f, 0, 1) - 1; grow = 1 + .3f * (q * q * (2.7f * q + 1.7f)); } /* a little past its size, and back */
  if (in >= 1 && fabsf(grow - 1) < .0005f) memcpy(s->view.px, s->felt.at[0].px, (size_t)s->view.w * s->view.h * 4);
  else { wipe(&s->view); put(&s->view, &s->felt, (Move){ grow, 0, 0, grow, c * (1 - grow), c * (1 - grow) }, in, NULL); }
  float words = s->state == SEWING ? within((s->since - .15f) / .25f, 0, 1) : 1 - within(s->since / .2f, 0, 1);
  if (s->state == SEWING && s->sewn < STITCHES) { float f = s->done * STITCHES - s->sewn; if (f > 0) sew(s, &s->view, s->sewn, f / .56f); }
  if (words > 0 && s->state != FLYING && s->state != FADING) text(s, words);
  float blink = fmodf(s->t, 3.7f);
  Bird b = s->b; b.x += c; b.y += c;
  bird(&s->view, s->art, b, s->t, blink < .16f && s->t > 1 ? 1 - fabsf(blink - .08f) / .08f : 0, in);
  if (s->state == FAILED) {
    const Pics *p = &s->art[NOTE]; float k = s->k / 2, q = easeout(s->since / .4f);
    put(&s->view, p, (Move){ k, 0, 0, k, c - p->at[0].w * k / 2, c + (150 + 24 * (1 - q)) * s->k }, q, NULL);
  }
}

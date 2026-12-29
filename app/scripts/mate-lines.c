/*
 * Finds every right line of a mate puzzle and prints it in the format of
 * src/puzzle-lines.ts, preceded by the number of moves the mate takes.
 *
 *   gcc -O3 -march=native -o mate-lines mate-lines.c
 *   ./mate-lines "<fen>" <most moves> <seconds>
 *
 * The search is exhaustive. It follows the puzzle rules: the general may pass in place,
 * generals may not be left facing each other (bikjang), and two passes in a row end the
 * game without a mate. A right line is one in which the attacker always keeps the shortest
 * forced mate and the defender always holds out as long as it can.
 *
 * Squares are rank * 9 + file from a1; Cho (upper case in FEN) is positive, Han negative.
 * A move is from * 90 + to. The table takes 512 MB; long puzzles run for minutes.
 */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
enum { K = 1, R, C, N, B, A, P };
typedef uint64_t u64;
typedef int8_t i8;
static int nray[90], rlen[90][8];
static i8 ray[90][8][10];
static int nps[90];
static i8 ps[90][8];
static int nh[90];
static i8 hm[90][8][2];
static int ne[90];
static i8 em[90][8][3];
static int nso[2][90];
static i8 so[2][90][6];
// Reverse tables: the squares a horse, elephant or soldier attacks a square from.
static int rh[90], re_[90], rs[2][90];
static i8 rhm[90][8][2], rem[90][8][3], rsm[2][90][6];
static u64 Z[15][90], ZT = 0x9E3779B97F4A7C15ull, ZP = 0xD1B54A32D192ED03ull;
static i8 bd[90];
static int ks[2];
static int turn;
static int lp;
static u64 h;
#define F(s) ((s) % 9)
#define RK(s) ((s) / 9)
static int at(int f, int r) { return f >= 0 && f < 9 && r >= 0 && r < 10 ? r * 9 + f : -1; }
static void init() {
  int D[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
  u64 x = 88172645463325252ull;
  for (int i = 0; i < 15; i++)
    for (int j = 0; j < 90; j++) {
      x ^= x << 13;
      x ^= x >> 7;
      x ^= x << 17;
      Z[i][j] = x;
    }
  for (int s = 0; s < 90; s++)
    for (int d = 0; d < 4; d++) {
      int f = F(s) + D[d][0], r = RK(s) + D[d][1], n = 0;
      while (at(f, r) >= 0) {
        ray[s][nray[s]][n++] = at(f, r);
        f += D[d][0];
        r += D[d][1];
      }
      if (n) rlen[s][nray[s]++] = n;
    }
  for (int s = 0; s < 90; s++) {
    for (int u = 0; u < 2; u++) {
      int c[3] = {at(F(s) + 1, RK(s)), at(F(s) - 1, RK(s)), at(F(s), RK(s) + (u ? 1 : -1))};
      for (int i = 0; i < 3; i++)
        if (c[i] >= 0) so[u][s][nso[u][s]++] = c[i];
    }
    for (int d = 0; d < 4; d++)
      for (int k = -1; k < 2; k += 2) {
        int sf = D[d][0] ? D[d][0] : k, sr = D[d][1] ? D[d][1] : k;
        int l = at(F(s) + D[d][0], RK(s) + D[d][1]),
            H = at(F(s) + D[d][0] + sf, RK(s) + D[d][1] + sr),
            E = at(F(s) + D[d][0] + 2 * sf, RK(s) + D[d][1] + 2 * sr);
        if (H >= 0) {
          hm[s][nh[s]][0] = H;
          hm[s][nh[s]++][1] = l;
        }
        if (E >= 0) {
          em[s][ne[s]][0] = E;
          em[s][ne[s]][1] = l;
          em[s][ne[s]++][2] = H;
        }
      }
  }
  for (int b = 0; b < 8; b += 7) {
    int c = at(4, b + 1);
    for (int r = b; r < b + 3; r++)
      for (int f = 3; f < 6; f++) {
        int s = at(f, r);
        for (int d = 0; d < 4; d++) {
          int g = f + D[d][0], q = r + D[d][1];
          if (g >= 3 && g <= 5 && q >= b && q <= b + 2) ps[s][nps[s]++] = at(g, q);
        }
      }
    int cs[4][2] = {{3, b}, {5, b}, {3, b + 2}, {5, b + 2}};
    for (int i = 0; i < 4; i++) {
      int s = at(cs[i][0], cs[i][1]), o = at(8 - cs[i][0], 2 * (b + 1) - cs[i][1]);
      ps[s][nps[s]++] = c;
      ps[c][nps[c]++] = s;
      ray[s][nray[s]][0] = c;
      ray[s][nray[s]][1] = o;
      rlen[s][nray[s]++] = 2;
      ray[c][nray[c]][0] = s;
      rlen[c][nray[c]++] = 1;
      for (int u = 0; u < 2; u++) {
        int up = u ? 1 : -1;
        if ((RK(c) - RK(s)) * up > 0)
          so[u][s][nso[u][s]++] = c;
        else
          so[u][c][nso[u][c]++] = s;
      }
    }
  }
  for (int s = 0; s < 90; s++) {
    for (int i = 0; i < nh[s]; i++) {
      int t = hm[s][i][0];
      rhm[t][rh[t]][0] = s;
      rhm[t][rh[t]++][1] = hm[s][i][1];
    }
    for (int i = 0; i < ne[s]; i++) {
      int t = em[s][i][0];
      rem[t][re_[t]][0] = s;
      rem[t][re_[t]][1] = em[s][i][1];
      rem[t][re_[t]++][2] = em[s][i][2];
    }
    for (int u = 0; u < 2; u++)
      for (int i = 0; i < nso[u][s]; i++) {
        int t = so[u][s][i];
        rsm[u][t][rs[u][t]++] = s;
      }
  }
}
static inline void put(int s, int p) {
  if (bd[s]) h ^= Z[bd[s] + 7][s];
  bd[s] = p;
  if (p) h ^= Z[p + 7][s];
  if (p == K)
    ks[1] = s;
  else if (p == -K)
    ks[0] = s;
}
typedef struct {
  int m, t, lp;
} U;
static inline U play(int m) {
  int f = m / 90, t = m % 90;
  U u = {m, f == t ? 0 : bd[t], lp};
  lp = f == t;
  if (f != t) {
    int p = bd[f];
    put(f, 0);
    put(t, p);
  }
  turn = -turn;
  return u;
}
static inline void undo(U u) {
  int f = u.m / 90, t = u.m % 90;
  if (f != t) {
    int p = bd[t];
    put(t, u.t);
    put(f, p);
  }
  lp = u.lp;
  turn = -turn;
}
// Is the general of `side` attacked?
static int att(int side) {
  int k = ks[side > 0], o = -side;
  for (int i = 0; i < nray[k]; i++) {
    int sc = 0;
    for (int j = 0; j < rlen[k][i]; j++) {
      int p = bd[ray[k][i][j]] * o;
      if (!p) continue;
      if (!sc && p == R) return 1;
      if (p == C || p == -C) {
        if (sc == 1 && p == C) return 1;
        break;
      }
      if (++sc == 2) break;
    }
  }
  for (int i = 0; i < rh[k]; i++)
    if (bd[rhm[k][i][0]] * o == N && !bd[rhm[k][i][1]]) return 1;
  for (int i = 0; i < re_[k]; i++)
    if (bd[rem[k][i][0]] * o == B && !bd[rem[k][i][1]] && !bd[rem[k][i][2]]) return 1;
  int u = o > 0;
  for (int i = 0; i < rs[u][k]; i++)
    if (bd[rsm[u][k][i]] * o == P) return 1;
  return 0;
}
// Do the generals face each other?
static int facing() {
  int a = ks[0] < ks[1] ? ks[0] : ks[1], b = ks[0] + ks[1] - a;
  if (F(a) != F(b)) return 0;
  for (int s = a + 9; s < b; s += 9)
    if (bd[s]) return 0;
  return 1;
}
// Legal moves of the side to move.
static int gen(int* mv) {
  int n = 0;
#define ADD(t)                                   \
  do {                                           \
    int T = t;                                   \
    if (bd[T] * turn <= 0) mv[n++] = f * 90 + T; \
  } while (0)
  for (int f = 0; f < 90; f++) {
    int p = bd[f] * turn;
    if (p <= 0) continue;
    switch (p) {
      case K:
        mv[n++] = f * 91;
      case A:
        for (int i = 0; i < nps[f]; i++) ADD(ps[f][i]);
        break;
      case P: {
        int u = turn > 0;
        for (int i = 0; i < nso[u][f]; i++) ADD(so[u][f][i]);
        break;
      }
      case N:
        for (int i = 0; i < nh[f]; i++)
          if (!bd[hm[f][i][1]]) ADD(hm[f][i][0]);
        break;
      case B:
        for (int i = 0; i < ne[f]; i++)
          if (!bd[em[f][i][1]] && !bd[em[f][i][2]]) ADD(em[f][i][0]);
        break;
      case R:
        for (int i = 0; i < nray[f]; i++)
          for (int j = 0; j < rlen[f][i]; j++) {
            int t = ray[f][i][j];
            ADD(t);
            if (bd[t]) break;
          }
        break;
      case C:
        for (int i = 0; i < nray[f]; i++) {
          int jm = 0;
          for (int j = 0; j < rlen[f][i]; j++) {
            int t = ray[f][i][j], q = bd[t];
            if (q == C || q == -C) break;
            if (jm) {
              ADD(t);
              if (q) break;
            } else if (q)
              jm = 1;
          }
        }
        break;
    }
  }
  int me = turn, k = 0;
  for (int i = 0; i < n; i++) {
    U u = play(mv[i]);
    int ok = !facing() && !att(me);
    undo(u);
    if (ok) mv[k++] = mv[i];
  }
  return k;
}
#define TB 26
typedef struct {
  uint32_t key;
  i8 won, fail;
  int16_t best;
} E;
static E* T;
static u64 nodes;
static double dl;
static double now() {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC, &t);
  return t.tv_sec + t.tv_nsec * 1e-9;
}
#include <setjmp.h>
static jmp_buf jb;
static inline u64 hk() { return h ^ (turn > 0 ? ZT : 0) ^ (lp ? ZP : 0); }
static inline E* slot() {
  if ((++nodes & 0xfffff) == 0 && now() > dl) longjmp(jb, 1);
  u64 x = hk();
  E* e = T + (x >> (64 - TB));
  uint32_t k = (uint32_t)x | 1;
  if (e->key != k) {
    e->key = k;
    e->won = 127;
    e->fail = -1;
    e->best = 0;
  }
  return e;
}
static inline void note(int left, int w, int m) {
  E* e = slot();
  if (w) {
    if (left < e->won) e->won = left;
  } else if (left > e->fail)
    e->fail = left;
  if (m) e->best = m;
}
static int loses(int);
// Attacker to move: is there a forced mate within `left` attacking moves?
static int wins(int left) {
  if (left <= 0) return 0;
  E* e = slot();
  if (e->won <= left) return 1;
  if (e->fail >= left) return 0;
  int hint = e->best;
  if (left > 1 && wins(left - 1)) return 1;
  int mv[256], n = gen(mv), ck[256], a = 0, q[256], b = 0;
  int d = -turn;
  for (int i = 0; i < n; i++) {
    if (mv[i] % 91 == 0) continue;
    U u = play(mv[i]);
    int c = att(d);
    undo(u);
    if (c)
      ck[a++] = mv[i];
    else if (left > 1)
      q[b++] = mv[i];
  }
  for (int i = 0; i < b; i++) ck[a + i] = q[i];
  n = a + b;
  for (int i = 1; i < n; i++)
    if (ck[i] == hint) {
      int t = ck[i];
      memmove(ck + 1, ck, i * sizeof(int));
      ck[0] = t;
      break;
    }
  for (int i = 0; i < n; i++) {
    U u = play(ck[i]);
    int w = loses(left - 1);
    undo(u);
    if (w) {
      note(left, 1, ck[i]);
      return 1;
    }
  }
  note(left, 0, 0);
  return 0;
}
// Defender to move: is it mated, or mated within `left` more attacking moves?
static int loses(int left) {
  E* e = slot();
  if (e->won <= left) return 1;
  if (e->fail >= left) return 0;
  int hint = e->best, ap = lp;
  int mv[256], n = gen(mv);
  if (!n) {
    int m = att(turn);
    note(m ? 0 : 127, m, 0);
    return m;
  }
  if (!left) return 0;
  for (int i = 0; i < n; i++)
    if (mv[i] % 91 == 0) {
      int t = mv[0];
      mv[0] = mv[i];
      mv[i] = t;
    }
  for (int i = 1; i < n; i++)
    if (mv[i] == hint) {
      int t = mv[0];
      mv[0] = mv[i];
      mv[i] = t;
    }
  for (int i = 0; i < n; i++) {
    int w = 0;
    if (!(mv[i] % 91 == 0 && ap)) {
      U u = play(mv[i]);
      w = wins(left);
      undo(u);
    }
    if (!w) {
      note(left, 0, mv[i]);
      return 0;
    }
  }
  note(left, 1, 0);
  return 1;
}
static void name(int m, char* o) {
  sprintf(o, "%c%d%c%d", 'a' + F(m / 90), RK(m / 90) + 1, 'a' + F(m % 90), RK(m % 90) + 1);
}
static void setfen(const char* s) {
  memset(bd, 0, 90);
  h = 0;
  lp = 0;
  int r = 9, f = 0;
  for (; *s && *s != ' '; s++) {
    if (*s == '/') {
      r--;
      f = 0;
    } else if (*s >= '0' && *s <= '9')
      f += *s - '0';
    else {
      const char* q = "?krcnbap";
      int l = *s | 32;
      int k = strchr(q, l) - q;
      put(r * 9 + f, *s == l ? -k : k);
      f++;
    }
  }
  turn = s[1] == 'w' ? 1 : -1;
}
// Attacker nodes met so far, by position and distance to mate.
typedef struct {
  u64 x;
  int id;
} S;
static S* seen;
static char** text;
static int count;
// Attacker to move, mate forced in exactly d. Records its sound moves and returns its id.
static int walk(int d) {
  u64 x = hk() ^ (u64)d * 0x9E3779B1u, i = x & 0xfffff;
  for (; seen[i].id; i = (i + 1) & 0xfffff)
    if (seen[i].x == x) return seen[i].id - 1;
  int id = count++;
  seen[i].x = x;
  seen[i].id = id + 1;
  int mv[256], n = gen(mv);
  size_t cap = 65536, len = 0;
  char *o = malloc(cap), nm[12];
  o[0] = 0;
  for (int a = 0; a < n; a++) {
    if (mv[a] % 91 == 0) continue;
    U u = play(mv[a]);
    if (loses(d - 1)) {
      name(mv[a], nm);
      len += sprintf(o + len, "%s%s", len ? "|" : "", nm);
      int r[256], m = d > 1 ? gen(r) : 0;
      for (int b = 0; b < m; b++) {
        U v = play(r[b]);
        if (!wins(d - 2)) {
          int c = walk(d - 1);
          name(r[b], nm);
          len += sprintf(o + len, " %s>%d", nm, c);
        }
        undo(v);
        if (len > cap - 4096) o = realloc(o, cap *= 2);
      }
    }
    undo(u);
  }
  text[id] = realloc(o, len + 1);
  return id;
}
// usage: mate-lines "<fen>" <most moves> <seconds>
int main(int c, char** v) {
  if (c < 4) {
    fprintf(stderr, "usage: %s \"<fen>\" <most moves> <seconds>\n", v[0]);
    return 2;
  }
  init();
  T = calloc(1ull << TB, sizeof(E));
  seen = calloc(1 << 20, sizeof(S));
  text = calloc(1 << 20, sizeof(char*));
  setfen(v[1]);
  int most = atoi(v[2]);
  double t0 = now();
  dl = t0 + atof(v[3]);
  static int k;
  if (setjmp(jb)) {
    fprintf(stderr, "LIMIT at %d after %.0fs\n", k, now() - t0);
    return 1;
  }
  for (k = 1; k <= most; k++)
    if (wins(k)) break;
  if (k > most) {
    fprintf(stderr, "NONE\n");
    return 1;
  }
  walk(k);
  printf("%d ", k);
  for (int i = 0; i < count; i++) printf("%s%s", i ? ";" : "", text[i]);
  printf("\n");
  fprintf(stderr, "MIN %d nodes %d %.1fs\n", k, count, now() - t0);
  return 0;
}

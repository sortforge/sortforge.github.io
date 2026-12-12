#include <immintrin.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
void record1(int *), regular1(int *), record8(__m256i *), regular8(__m256i *);
void ttsort_avx2_int32(int *, long long);
enum { N = 256, M = 128 };
static _Alignas(64) int src[M][N], work[M][N], packed[M / 8][N][8], ref[M][N];
static unsigned seed = 42;
static int random32(void) {
  seed ^= seed << 13;
  seed ^= seed >> 17;
  seed ^= seed << 5;
  return (int)seed;
}
static int cmp(const void *x, const void *y) {
  int a = *(const int *)x, b = *(const int *)y;
  return (a > b) - (a < b);
}
static long long now(void) {
  struct timespec t;
  clock_gettime(CLOCK_MONOTONIC_RAW, &t);
  return 1000000000LL * t.tv_sec + t.tv_nsec;
}
int main(void) {
  puts("round,record1,regular1,record8,regular8,native_avx2");
  for (int r = -8; r < 101; r++) {
    for (int m = 0; m < M; m++) {
      for (int i = 0; i < N; i++) {
        int x = random32();
        if (r == -8)
          x = m % 4 == 0   ? i
              : m % 4 == 1 ? -i
              : m % 4 == 2 ? 7
                           : (x & 1 ? INT32_MAX : INT32_MIN);
        packed[m / 8][i][m % 8] = src[m][i] = ref[m][i] = x;
      }
      qsort(ref[m], N, sizeof(int), cmp);
    }
    double times[5];
    for (int s = 0; s < 5; s++) {
      int k = (r + 10 + s) % 5, batch = k == 2 || k == 3;
      memcpy(work, batch ? (void *)packed : (void *)src, sizeof work);
      long long start = now();
      switch (k) {
      case 0:
        for (int m = 0; m < M; m++)
          record1(work[m]);
        break;
      case 1:
        for (int m = 0; m < M; m++)
          regular1(work[m]);
        break;
      case 2:
        for (int m = 0; m < M; m += 8)
          record8((__m256i *)work[m]);
        break;
      case 3:
        for (int m = 0; m < M; m += 8)
          regular8((__m256i *)work[m]);
        break;
      case 4:
        for (int m = 0; m < M; m++)
          ttsort_avx2_int32(work[m], N);
      }
      times[k] = (double)(now() - start) / M;
      for (int m = 0; m < M; m++)
        for (int i = 0; i < N; i++)
          if ((batch ? work[m / 8 * 8 + i / 32][i % 32 * 8 + m % 8]
                     : work[m][i]) != ref[m][i]) {
            fprintf(stderr, "Mismatch %d %d %d %d\n", r, k, m, i);
            return 1;
          }
    }
    if (r >= 0)
      printf("%d,%.3f,%.3f,%.3f,%.3f,%.3f\n", r, times[0], times[1], times[2],
             times[3], times[4]);
  }
}

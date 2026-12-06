#define _GNU_SOURCE
#include <dlfcn.h>
#include <fcntl.h>
#include <stdatomic.h>
#include <stdlib.h>
#include <time.h>
#include <unistd.h>

/* Test-only interposer: offset CLOCK_REALTIME in this process, never the host. */
typedef int (*clock_fn)(clockid_t, struct timespec *);
static _Atomic(clock_fn) real_clock;

int clock_gettime(clockid_t id, struct timespec *value) {
    clock_fn call = atomic_load(&real_clock);
    if (!call) {
        call = (clock_fn)dlsym(RTLD_NEXT, "clock_gettime");
        if (!call) _exit(126);
        atomic_store(&real_clock, call);
    }
    int result = call(id, value);
    if (result != 0 || id != CLOCK_REALTIME) return result;

    const char *path = getenv("HMR_CLOCK_OFFSET_FILE");
    int fd = path ? open(path, O_RDONLY) : -1;
    if (fd < 0) return result;
    char buffer[32] = {0};
    ssize_t bytes = read(fd, buffer, sizeof(buffer) - 1);
    close(fd);
    if (bytes < 0) return result;
    long milliseconds = strtol(buffer, NULL, 10);
    value->tv_sec += milliseconds / 1000;
    value->tv_nsec += (milliseconds % 1000) * 1000000;
    if (value->tv_nsec < 0) {
        value->tv_sec--;
        value->tv_nsec += 1000000000;
    } else if (value->tv_nsec >= 1000000000) {
        value->tv_sec++;
        value->tv_nsec -= 1000000000;
    }
    return result;
}

# Instructions and cycles a process of ours has run so far (macOS): `python3 -I work.py <pid>`, then a line in for each
# reading wanted. Milliseconds depend on the clock, which the chip lowers when a page has little to do and raises when
# it has much; the instructions do not.
import ctypes
import sys

lib = ctypes.CDLL('/usr/lib/libproc.dylib')


class Usage(ctypes.Structure):  # rusage_info_v4, <sys/resource.h>
    _fields_ = [('uuid', ctypes.c_uint8 * 16), ('n', ctypes.c_uint64 * 60)]


pid = int(sys.argv[1])
for _ in sys.stdin:
    u = Usage()
    if lib.proc_pid_rusage(pid, 4, ctypes.byref(u)):
        print('0 0', flush=True)
    else:
        print(u.n[29], u.n[30], flush=True)

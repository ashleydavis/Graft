#
# Prints every step of the wall clock: a jump of the wall clock against the monotonic clock, which never steps. Runs until killed.
#
import time, datetime
last = time.time() - time.monotonic()
while True:
    time.sleep(0.01)
    offset = time.time() - time.monotonic()
    if abs(offset - last) > 0.005:
        print(f"CLOCK STEP {(offset - last) * 1000:+.0f} ms at {datetime.datetime.now(datetime.timezone.utc).isoformat()}", flush=True)
        last = offset

#
# Steps the wall clock a second forward and then back again, over and over, as a time service does when it corrects the clock.
#
import time
step = 1.0
while True:
    time.clock_settime(time.CLOCK_REALTIME, time.time() + step)
    step = -step
    time.sleep(0.25)

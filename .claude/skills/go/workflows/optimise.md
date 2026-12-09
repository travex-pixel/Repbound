# OPTIMISE — profile and improve performance with reproducible measurements

**Frame (P1).** One primary metric with a unit (load time, bundle kB, frame time, ticks/second, memory),
the exact command that measures it, and a target or a minimum improvement that would be worth keeping.
Acceptance: metric meets the target *measured the same way as the baseline*; tests still pass.

**Run.**
1. **Baseline.** Run the measurement at least 5 times (3 if each run takes over a minute). Record the
   median and the spread: `hx note measure "<metric> baseline" --value "<median> (min–max)" --how "<command>"`.
   If the spread is larger than the improvement you are hoping for, fix the measurement first.
2. **Profile before changing anything.** Find where the time or bytes actually go. Record the finding
   as a decision. Do not optimise by guesswork.
3. **One change at a time.** Re-measure the same way after each. Keep a change only if the improvement
   is clearly outside the baseline spread and tests pass. Otherwise revert it and
   `hx note failed "<change>" --why "<measured result>"` so nobody retries it.
4. **Stop** at the target, when the next candidate is small relative to noise, or after 3 consecutive
   failed experiments (then report what the profile says is left).
5. **Final measurement**, same procedure → `hx note measure` and the acceptance evidence.

**Honesty.** A container without a GPU, or an emulated phone, gives relative numbers, not device truth.
Never report a percentage without the two measurements and the command behind it.

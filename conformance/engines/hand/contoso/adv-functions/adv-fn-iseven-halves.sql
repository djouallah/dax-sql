-- The number is rounded half away from zero before the parity test.
SELECT round(2.5) % 2 = 0, round(-2.5) % 2 = 0, round(3.5) % 2 = 0, abs(round(0.5)) % 2 = 1, round(-0.4) % 2 = 0, abs(round(1.5)) % 2 = 1

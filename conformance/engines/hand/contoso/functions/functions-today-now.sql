-- Conditions on the clock that hold whenever the query runs.
SELECT current_date > DATE '2020-01-01', now() >= current_date, abs(epoch(now()) - epoch(now())) / 86400 < 1,
       abs(current_date - current_date) <= 1, now() >= current_date, year(current_date) >= 2026

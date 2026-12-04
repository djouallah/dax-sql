-- FACT of the whole part; REPT the text the count rounded times.
SELECT (SELECT coalesce(product(i), 1) FROM range(1, trunc(0)::INT + 1) t(i)),
       (SELECT coalesce(product(i), 1) FROM range(1, trunc(5)::INT + 1) t(i)),
       (SELECT coalesce(product(i), 1) FROM range(1, trunc(5.9)::INT + 1) t(i)),
       repeat('ab', trunc(0)::INT), repeat('ab', round(2.7)::INT), repeat('ab', 3)

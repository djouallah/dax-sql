SELECT (i * 0.25)::DOUBLE FROM range(0, CAST(1 / 0.25 AS BIGINT) + 1) t(i)

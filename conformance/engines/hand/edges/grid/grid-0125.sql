-- one row: total over dates other than 2024-10-01 (a blank date is unequal, so kept)
SELECT (SELECT SUM(t.Target) FROM Target AS t
        WHERE t."Date" IS NULL OR t."Date" <> DATE '2024-10-01') AS v

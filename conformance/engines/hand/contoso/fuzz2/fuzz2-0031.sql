-- Quarter 3 kept with quarter 1: no date, so no year and no row.
SELECT k.Category, d."Year", NULL::BIGINT, NULL::DOUBLE FROM Category k, "Date" d WHERE d.Quarter IN (3) AND d.Quarter IN (1)

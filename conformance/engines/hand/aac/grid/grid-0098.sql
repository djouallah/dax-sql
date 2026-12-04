-- one row per Region and the grand total (Region blank), blanks last
SELECT Region, sum(RegCapMW) AS v FROM dim_duid GROUP BY ROLLUP (Region)
ORDER BY (Region IS NULL OR Region = ''), Region

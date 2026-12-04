SELECT count(*) AS v FROM dim_duid d WHERE d.Region IN (SELECT Region FROM dim_region WHERE Region IS NOT NULL AND Region <> '')

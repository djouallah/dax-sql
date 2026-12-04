SELECT d.Storage, round(avg(f.mw), 4) AS v FROM fct_summary f JOIN dim_duid d ON d.DUID = f.DUID
WHERE d.Region IS NOT NULL AND d.Region <> '' GROUP BY d.Storage

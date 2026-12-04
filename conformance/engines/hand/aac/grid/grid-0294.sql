SELECT r.State, min(f.price) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID
WHERE r.Region <> 'SA1' GROUP BY r.State

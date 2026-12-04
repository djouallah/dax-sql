-- [Lowest price] over the fct_region rows of a region
SELECT min(f.price) AS v FROM fct_region f JOIN dim_region r ON r.Region = f.REGIONID

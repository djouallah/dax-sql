WITH r AS (SELECT DISTINCT State FROM dim_region),
     x AS (SELECT g.State, sum(d.StorageMWh) AS x FROM dim_duid d JOIN dim_region g ON g.Region = d.Region GROUP BY g.State),
     y AS (SELECT g.State, sum(c.curtailed_mwh) AS y FROM fct_curtailment_region c JOIN dim_region g ON g.Region = c.REGIONID GROUP BY g.State)
SELECT r.State, x.x, y.y FROM r LEFT JOIN x ON x.State IS NOT DISTINCT FROM r.State LEFT JOIN y ON y.State IS NOT DISTINCT FROM r.State

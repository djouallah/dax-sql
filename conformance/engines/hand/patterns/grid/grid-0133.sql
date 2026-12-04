SELECT CategoryKey, SUM(Budget) * 2 AS a, SUM(Budget) + 1 AS b, COALESCE(SUM(Budget), 0) AS c FROM Budget GROUP BY CategoryKey

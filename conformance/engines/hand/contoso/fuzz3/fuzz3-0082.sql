SELECT (SELECT sum(Target) FROM CityTarget),
  greatest((SELECT count(*) FROM Customer), (SELECT coalesce(sum(ReturnQty), 0) FROM Returns))::DOUBLE / nullif((SELECT max(Amount) FROM Sales), 0)

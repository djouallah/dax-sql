SELECT NULLIF(count(*), 0) FROM Sales WHERE coalesce(CustomerKey, 0) < 1

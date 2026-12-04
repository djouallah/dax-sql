SELECT return_id, COUNT(*) AS v FROM returns GROUP BY ROLLUP (return_id) ORDER BY GROUPING(return_id), return_id

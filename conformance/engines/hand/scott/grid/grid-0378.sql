SELECT sal, sum(comm) * 2, coalesce(sum(comm), 0) + 1, coalesce(sum(comm), 0) FROM bonus GROUP BY sal

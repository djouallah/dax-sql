SELECT
  substr('aaaa', 1, CAST(round(2.5) AS INT) - 1) || 'b' || substr('aaaa', CAST(round(2.5) AS INT) + 1),
  substr('aaaa', 1, CAST(round(1.4) AS INT) - 1) || 'b' || substr('aaaa', CAST(round(1.4) AS INT) + 1),
  substr('aaaa', 1, CAST(round(3.5) AS INT) - 1) || 'b' || substr('aaaa', CAST(round(3.5) AS INT) + 1)

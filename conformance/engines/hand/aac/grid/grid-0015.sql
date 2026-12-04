-- BLANK * 2 = BLANK, BLANK + 1 = 1, COALESCE(BLANK, 0) = 0
SELECT Participant, sum(RegCapMW) * 2 AS a, coalesce(sum(RegCapMW), 0) + 1 AS b, coalesce(sum(RegCapMW), 0) AS c
FROM dim_duid GROUP BY Participant

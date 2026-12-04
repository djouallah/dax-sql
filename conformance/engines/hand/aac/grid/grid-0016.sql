-- x / x: BLANK / BLANK is BLANK
SELECT Participant, CASE WHEN sum(RegCapMW) IS NULL THEN NULL ELSE sum(RegCapMW)::DOUBLE / sum(RegCapMW) END AS r
FROM dim_duid GROUP BY Participant

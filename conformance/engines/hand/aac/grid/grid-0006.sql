-- two filters, both hold
SELECT Participant, count(*) AS v FROM dim_duid
WHERE (StationName IS NULL OR StationName = '') AND TechnologyType = 'Wind - Onshore' GROUP BY Participant

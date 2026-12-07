-- note: a one-to-one both-way profile table and a visits fact
SELECT StoreProfile.Format, AGG("Sales Amount") AS sales, SUM(StoreVisit.Visitors) AS visitors FROM model GROUP BY ALL

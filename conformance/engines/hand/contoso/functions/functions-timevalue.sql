-- TIMEVALUE: the time of day on day zero (1899-12-30).
SELECT DATE '1899-12-30' + TIME '14:30:15', DATE '1899-12-30' + strptime('2:30 PM', '%I:%M %p')::TIME,
       DATE '1899-12-30' + CAST(TIMESTAMP '2024-03-05 08:15:00' AS TIME)

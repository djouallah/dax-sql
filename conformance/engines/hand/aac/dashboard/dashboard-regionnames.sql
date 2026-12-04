-- The regions with a name and a state, the blank row left out.
SELECT DISTINCT Region, State FROM dim_region WHERE Region IS NOT NULL AND State IS NOT NULL

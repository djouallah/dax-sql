-- note: unit and regional curtailment by region
SELECT dim_region.Region, AGG("Curtailment rate") AS unit_rate, AGG("Wind and solar curtailment rate") AS region_rate FROM model GROUP BY ALL

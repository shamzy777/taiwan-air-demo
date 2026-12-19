# Taiwan Air

[Open the dashboard](https://shamzy777.github.io/taiwan-air-demo/)

English-language public replay of NCCU Group 5's Taiwan international passenger forecasts. Start with TPE–NRT outbound, October 2026. Reveal the observed count and change seat supply under Capacity. Compare January 2025 or choose December 2026 for an unscored prospective Ridge forecast.

Source: Taiwan Civil Aeronautics Administration monthly traffic statistics (Table 33), OurAirports, Natural Earth. Group 5 results from final_predictions.csv.gz, capacity_scenarios.csv.gz, prospective.csv, sensitivity.csv, validation_results.csv and order_summary.csv. The public app loads saved results, computes seat scenarios and scores locally, and has no training backend. Run locally with python3 -m http.server 8000.

IBM Plex, world geometry and Plotly notices are included in the license files.

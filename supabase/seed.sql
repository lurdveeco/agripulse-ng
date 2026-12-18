-- 12 SAMPLE outbreak reports across Kwara LGAs (sample = true). Same data as
-- src/data/sampleReports.ts. Ages are relative to the time the seed runs.
-- No names or phone numbers.
insert into public.farm_reports (created_at, crop, lga, state, lat, lon, disease, severity, confidence, status, sample)
values
  (now() - interval '1 day',              'Maize',   'Ilorin West',  'Kwara', 8.48, 4.55, 'Fall Armyworm',          'Critical', 89, 'received', true),
  (now() - interval '2 days 1 hour',      'Maize',   'Ilorin South', 'Kwara', 8.43, 4.58, 'Fall Armyworm',          'Moderate', 82, 'received', true),
  (now() - interval '3 days 2 hours',     'Maize',   'Asa',          'Kwara', 8.37, 4.47, 'Fall Armyworm',          'Moderate', 77, 'received', true),
  (now() - interval '5 days 3 hours',     'Maize',   'Ilorin East',  'Kwara', 8.58, 4.72, 'Fall Armyworm',          'Critical', 91, 'received', true),
  (now() - interval '4 days 4 hours',     'Maize',   'Oyun',         'Kwara', 8.05, 4.63, 'Fall Armyworm',          'Moderate', 80, 'received', true),
  (now() - interval '2 days 5 hours',     'Cassava', 'Offa',         'Kwara', 8.15, 4.72, 'Cassava Mosaic Disease', 'Moderate', 85, 'received', true),
  (now() - interval '6 days 6 hours',     'Cassava', 'Irepodun',     'Kwara', 8.14, 5.10, 'Cassava Mosaic Disease', 'Low',      72, 'received', true),
  (now() - interval '3 days 7 hours',     'Tomato',  'Ifelodun',     'Kwara', 8.82, 4.97, 'Early Blight',           'Moderate', 84, 'received', true),
  (now() - interval '9 days 8 hours',     'Maize',   'Moro',         'Kwara', 8.93, 4.78, 'Fall Armyworm',          'Low',      70, 'visited',  true),
  (now() - interval '5 days 9 hours',     'Rice',    'Edu',          'Kwara', 8.85, 5.42, 'Rice Blast',             'Moderate', 76, 'received', true),
  (now() - interval '12 days 10 hours',   'Sorghum', 'Kaiama',       'Kwara', 9.62, 3.95, 'Fall Armyworm',          'Low',      68, 'visited',  true),
  (now() - interval '1 day 11 hours',     'Cassava', 'Pategi',       'Kwara', 8.73, 5.75, 'Cassava Mosaic Disease', 'Critical', 88, 'received', true);

insert into public.farm_report_private (report_id, pathogen, leaf_area_pct, source)
select id, null, null, 'preset' from public.farm_reports where sample;

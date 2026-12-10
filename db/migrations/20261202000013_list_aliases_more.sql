-- List helper: list wording that differs from the shop's product names
insert into public.list_aliases (alias, alias_norm, term) values
  ('mouth mirror', public.list_norm('mouth mirror'), 'mirror'),
  ('dental mirror', public.list_norm('dental mirror'), 'mirror'),
  ('mirror head', public.list_norm('mirror head'), 'mirror'),
  ('مراية فم', public.list_norm('مراية فم'), 'mirror'),
  ('tweezers', public.list_norm('tweezers'), 'tweezer'),
  ('cotton pliers', public.list_norm('cotton pliers'), 'tweezer'),
  ('dressing forceps', public.list_norm('dressing forceps'), 'tweezer'),
  ('periodontal probe', public.list_norm('periodontal probe'), 'probe'),
  ('glass slab', public.list_norm('glass slab'), 'glass mixing slab'),
  ('mixing slab', public.list_norm('mixing slab'), 'glass mixing slab'),
  ('k-file', public.list_norm('k-file'), 'k file'),
  ('h-file', public.list_norm('h-file'), 'h file')
on conflict (alias_norm) do nothing;

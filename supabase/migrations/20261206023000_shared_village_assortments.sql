begin;

-- Keep the existing allowlist check for the venue's own profile. Read the shared
-- assortment with the caller's normal permissions on the published catalog.
alter function public.get_village_catalog_preview(text) rename to get_village_profile_snapshot;

create function public.get_village_catalog_preview(catalog_slug text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with venue as materialized (
    select public.get_village_profile_snapshot(catalog_slug) as profile
  ), source as materialized (
    select public.get_catalog_menu_snapshot(c.slug) as menu
    from venue join public.catalogs c on c.slug = case venue.profile #>> '{catalog,business_type}'
      when 'restaurant' then 'mangal'
      when 'grocery' then 'kokos-geldagan'
    end
    where c.status='published' and not c.is_test and not c.is_template
  )
  select case when source.menu is null then venue.profile else
    venue.profile || jsonb_build_object(
      'categories', source.menu->'categories',
      'products', source.menu->'products',
      'productImages', source.menu->'productImages',
      'tags', source.menu->'tags',
      'productModifierGroups', source.menu->'productModifierGroups',
      'productModifierOptions', source.menu->'productModifierOptions',
      'sections',
        coalesce((select jsonb_agg(item) from jsonb_array_elements(venue.profile->'sections') item
                  where item->>'key' not in ('product-config','product-choices')), '[]'::jsonb)
        || coalesce((select jsonb_agg(item) from jsonb_array_elements(source.menu->'sections') item
                     where item->>'key' in ('product-config','product-choices')), '[]'::jsonb)
    ) end
  from venue left join source on true
$$;
revoke all on function public.get_village_catalog_preview(text) from public;
grant execute on function public.get_village_catalog_preview(text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;

-- AstraWeave update 6: the sample invite pointed at two files that were never uploaded
-- (assets/couple-hero.webp and assets/invite-scene.glb). Clear them so the page uses the shipped event photos and 3D scenes.
-- Safe to run more than once. Your RSVPs are not touched.
update public.invites
   set assets = coalesce(assets, '{}'::jsonb) - 'hero' - 'scene' - 'couple'
 where id = '00000000-0000-4000-8000-000000000001'
   and (assets ->> 'hero' like 'assets/%' or assets ->> 'scene' like 'assets/%' or assets ->> 'couple' like 'assets/%');

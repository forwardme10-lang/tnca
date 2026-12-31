// Veloxo settings, used by tools/nationals-snapshot.mjs to save the Nationals results into the site.
//
// The results desk enters races and results in the Veloxo console (Live page of the event).
//
// SUPABASE_URL and SUPABASE_KEY are Veloxo's public values (the publishable key, never the service key):
// the database only lets them read live pages that are switched on ("Show on the club site").
// The same values are in Vercel → Veloxo web project → Environment variables:
// NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
export const VELOXO = {
  SUPABASE_URL: 'https://xswtyoiocwafeekkznox.supabase.co',
  SUPABASE_KEY: 'sb_publishable_3OIBSTjlNmVXqFfvNxTekQ_TzyNLVeh',
  CLUB: 'tnca',           // the club's Veloxo address: tnca.veloxo.in
  EVENT_CODE: 'PRXEQBKP'  // the event's share code (Veloxo console → event → "On your website")
};

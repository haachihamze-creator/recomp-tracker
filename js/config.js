// App settings. Fill these in after creating your Supabase project (see SETUP-ONLINE.md).
// The "publishable" key is meant to be public: it is safe to put in this file.
// NEVER put a "secret" / "service_role" key here.
window.R = window.R || {};
window.R.CONFIG = {
  // Supabase → Project Settings → API (or "Connect"): Project URL and publishable key.
  supabaseUrl: 'https://htwavaxwegdhkwltzocd.supabase.co',
  supabaseKey: 'sb_publishable_O8s2TF61zkq3L074neKTtA_aZWde3Xf',

  // Public key for phone notifications (the private half is kept on the server).
  vapidPublicKey: 'BEEcXY7bm4GBrSCpY5xWlrtJyihG6Ge4-sa77QOc82O8vERPobBc1fy-kesQRu0FwQZ5cwOfExqiMb3rMgJBFkk',

  // Turn on after setting up Sign in with Apple in Supabase (needs an Apple Developer account).
  appleEnabled: false,

  // Shown in the Privacy Policy and Terms.
  appName: 'Recomp',
  // Your name, hand-written on the opening screen of the app (leave empty to turn it off).
  creatorName: 'Hamse',
  ownerName: '',              // your name or business name
  contactEmail: '',           // where users can reach you about their data
  jurisdiction: '',           // e.g. 'the State of Texas, USA'
};

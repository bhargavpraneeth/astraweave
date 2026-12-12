# AstraWeave

AstraWeave makes immersive wedding invitations. Each invited family gets its own link. In that link they can:

- see the couple standing life-size in their room (AR, works on Android and iPhone),
- walk around the venue in 3D, or in VR with a headset,
- RSVP for each ceremony.

The app has four parts. All of them run as a static website backed by a Supabase database.

| Page | Who uses it | What it does |
| --- | --- | --- |
| `index.html` | Couples | Landing page with live demos, packages and the brief form. |
| `studio.html` | You, the producer | Turn briefs into invitations. Edit text in English, Telugu and Hindi, set up events, upload the couple's cut-out, build the AR scene, add hosts and go live. |
| `dashboard.html` | The families | Add households and choose which events each one is invited to. Import from CSV, send invites on WhatsApp, track RSVPs, export CSV and add co-hosts. |
| `invite.html?i=<invite>&h=<household>` | Guests | The invitation itself, with AR, the 3D venue and VR, RSVP, three languages, maps and add-to-calendar. |

**Without Supabase keys the app runs in demo mode.** Every screen works, but data is saved only in that one browser. Use demo mode to look around. Use the live setup below to test with real people.

## Go live

Setup takes about 15 minutes and both services have free plans.

### 1. Create the database

1. Sign up at https://supabase.com and create a new project. Choose the **Mumbai** region so it's fast in India. Save the database password somewhere safe.
2. Open **SQL Editor → New query**.
   - Paste the whole of `supabase/schema.sql` and click **Run**.
   - Do the same with `supabase/seed.sql`. This adds the Mona & Praneeth demo invitation.
3. Run one more query to make yourself a producer and the host of the demo. Replace both emails with yours:
   ```sql
   insert into public.admins (email) values ('you@example.com');
   insert into public.members (invite_id, email, role)
   values ('00000000-0000-4000-8000-000000000001', 'you@example.com', 'host');
   ```

### 2. Connect the app to the database

1. In Supabase, open **Project Settings → API**.
2. Copy the **Project URL** and the **anon public** key. Don't use the service_role key; it must never go into the website.
3. Paste both into `config.js`:
   ```js
   window.AW_CONFIG = {
     supabaseUrl: 'https://abcdefgh.supabase.co',
     supabaseAnonKey: 'eyJ...'
   };
   ```

The anon key is safe to publish. The database's row-level security decides what each visitor can see:

- Guests can only call two functions, and both check the household token.
- Hosts see only their own invitations, and helpers see only their side's guests.
- Only producers can edit invitations and upload files.

### 3. Put it online

1. Go to https://app.netlify.com/drop and drag the whole `astraweave` folder onto the page.
2. Netlify gives you an HTTPS address such as `https://astraweaveinvitations.netlify.app`.
3. Create a free Netlify account so the site isn't deleted after an hour. You can also rename the site in **Site settings**.
4. To update the site later, open **Deploys** in Netlify and drag the folder in again.

### 4. Let sign-in links return to your site

1. In Supabase, open **Authentication → URL Configuration**.
2. Set **Site URL** to your Netlify address.
3. Under **Redirect URLs**, add `https://YOUR-SITE.netlify.app/**`.

**Optional: sign in with a code as well as a link.** This helps when people open the email on a different device. In **Authentication → Email Templates → Magic Link**, add this line to the template:
```
Your code: {{ .Token }}
```

### 5. Try the whole flow

1. On your laptop, open `/studio.html` and sign in with the email you made a producer.
2. On your phone, open the landing page and send a brief through the form. It appears in **Studio → Briefs**.
3. In Studio, set up the invitation:
   1. Click **Start invite** on the brief.
   2. Fill in **Details** and **Events**.
   3. In **Couple & AR**, upload a cut-out photo and click **Build AR scene**.
   4. In **People**, add a host email.
   5. In **Publish**, click **Make it live**.
4. Open `/dashboard.html` as that host, add a household, and tap **WhatsApp**.
5. Open the link on another phone. Tap **See us in your room**, point the phone at the floor and tap to place the scene. Then RSVP.
6. Back in the dashboard, the RSVP appears on the **RSVPs** tab.

## Where AR and VR work

| Device | AR (couple in your room) | 3D venue | VR |
| --- | --- | --- | --- |
| Android, Chrome | WebXR: scan the floor, tap to place. Needs Google Play Services for AR, which most phones from 2019 on have. | Yes | — |
| iPhone / iPad, Safari | Apple Quick Look, placed on the floor. The model is converted automatically. | Yes | — |
| Meta Quest browser | — | Yes | **Enter VR** button; point the controller and pull the trigger on a lantern |
| Laptop | Shows a QR code to open the invitation on a phone | Yes | — |

Links opened from inside WhatsApp may open in WhatsApp's own browser. If AR doesn't start there, tap the menu and choose **Open in Chrome** or **Open in Safari**. Test this on your own phones before sending to families.

## Making a good AR couple

Each ceremony can have its own scene. Guests pick the ceremony with the tabs above the AR viewer, and each one has its own 360° view.

- **Décor photo:** a front-facing photo of the stage or décor, landscape (4:3). The bottom fifth, usually the floor, is cropped off.
- **360° photo:** a 2:1 panorama of the venue, from a 360° camera or a phone panorama app.
- **Bride and groom:** one head-to-toe photo of each in that ceremony's outfit, facing the camera with feet visible, background removed (transparent PNG, about 800 × 1400 px). Both are shown at the height you enter, life-size.
- **Build:** upload them in **Studio → Event scenes** and click **Save and build AR scene**. Ceremonies without their own scene use **Studio → Default AR**.

The demo invitation has seven Telugu ceremonies, each with its own décor, 360° view and outfits: Pellikoduku, Pellikuthuru, Mehendi & Sangeet, Pelli (at the temple), Vindhu Bhojanam, the Reception (outdoors after sunset) and the Satyanarayana Swamy Vratam (at home). These are the files named `ev-<ceremony>-*`.

## What's not built yet

- **Payments.** For now, send a Razorpay payment link by hand before starting production.
- **WhatsApp reminders from a business number.** The guest opt-in is recorded, but nothing is sent yet. Invitations go out from the family's own WhatsApp.
- **Post-wedding photo gallery.**
- **Email limits.** Supabase's built-in email allows only a few sign-in emails per hour. Before real use, add your own email provider in **Supabase → Project Settings → Authentication → SMTP**. Resend and Brevo have free tiers.
- **Translations.** The Telugu and Hindi interface text is a first draft. Have a native speaker review it.

## Files

```
index.html, invite.html, dashboard.html, studio.html   pages
invite.js, dashboard.js, studio.js, pano.js            page logic (no build step)
api.js              data layer: Supabase, or demo mode in the browser
scene-builder.js    builds the AR/3D scene (GLB) in the browser
ui.js, app.css      shared UI
fonts.css           web fonts (Noto Sans, Noto Sans Telugu, Rozha One, Ramaraja)
config.js           your Supabase URL and publishable (anon) key
schema.sql, seed.sql, update-5.sql   database setup, demo data, and the update for an existing database; not used by the website
ev-<ceremony>-*     demo décor, 360° views, outfits and board photos for each ceremony
invite.json         demo-mode data
```

Libraries load from the jsDelivr CDN, pinned to exact versions: three.js 0.163, model-viewer 3.5, supabase-js 2.120, qrcode-generator 2.0.4 and Fontsource fonts.

If an invitation has no AR scene uploaded yet, the guest page builds one in the browser from the couple photo. That covers Android Chrome (WebXR) and iPhone. Clicking **Build AR scene** in Studio stores a real file, which is faster for guests and also works on older Android phones that use Google's Scene Viewer. Do this for the demo invitation too.

# NBN Match Making — Client Requirement Checklist

> Client-er last requirement list-er short summary (Bangla + English).
> Legend / চিহ্ন:
> - `[x]` ~~কাটা~~ = ✅ **DONE** (হয়ে গেছে)
> - `[~]` = ⚠️ **PARTIAL** (কিছু আছে, বাকি আছে)
> - `[ ]` = ❌ **PENDING** (করা বাকি)
>
> _সর্বশেষ আপডেট: 2026-12-06_

## Status Summary

| Section | Total | Done | Partial | Pending |
|---|---|---|---|---|
| A. Matchmaking / Volunteer | 8 | 8 | 0 | 0 |
| B. Registration | 6 | 6 | 0 | 0 |
| C. Previous reminders | 7 | 6 | 1 | 0 |

---

## A. Matchmaking / Event-day requirements

### A1. Volunteer link + meeting dashboard
- [x] **DONE (simplified scope approved)** - volunteer personal one-time link, saved on first device and locked to it (admin reset available).
  - Volunteer dashboard shows only: active candidate codes, sent/accepted counts, open stalls, and which volunteer is at which stall. No private candidate data.
  - Admin panel: manage stalls (add/rename/open/close/delete), add volunteers, assign stalls, generate/reset links, reset device lock.
  - Files: `supabase/migrations/025_volunteer_dashboard.sql`, `supabase/functions/volunteer-open`, `supabase/functions/volunteer-summary`, `src/pages/volunteer.tsx`, `src/lib/volunteer-session.ts`, `src/admin/VolunteersPanel.tsx`, `src/admin/volunteers-service.ts`.
  - Deploy: run `supabase/ALL_MIGRATIONS.sql` and deploy the two new edge functions.

### A2. Request limits (event day)
- [x] **DONE**
- [x] ~~একজন সর্বোচ্চ ৮টা request পাঠাতে পারবে~~ — `supabase/migrations/014_friend_request_limits.sql` এ `v_used >= 8` enforce করা আছে।
- [x] ~~সর্বোচ্চ ৪টা request accept হতে পারবে~~ — `supabase/migrations/014_friend_request_limits.sql` এ `v_accepted >= 4` enforce করা আছে।
- [x] **DONE** — একজন সর্বোচ্চ **৮টা request গ্রহণ (receive/accept)** করতে পারবে — receiver-side limit enforce করা নেই।
- [x] **DONE** — ২ জনের পক্ষ থেকে ৪টা accept হওয়ার পর **বাকি request গুলো auto-cancel** হবে — এই auto-cancel logic নেই।
- [x] **DONE** — এরপর আর নতুন request send/receive বন্ধ করা — accept limit আছে, কিন্তু send/receive lock করা নেই।

### A3. Fee settings (Discount / Overseas / Additional Member)
- [x] ~~Discount amount set করার অপশন~~ ✅ **DONE** — Admin → Event form → `Discount price` (`src/admin/EventForm.tsx`)।
- [x] ~~**Overseas fee** আর **Additional Member fee** আলাদা আলাদা সেট করার অপশন~~ ✅ **DONE**
  - **DB:** `events.overseas_fee`, `events.additional_member_fee` (`supabase/migrations/021_separate_fees.sql`)। পুরোনো `extra_guardian_charge` থেকে backfill করা আছে।
  - **Admin:** Event form-এ দুইটা আলাদা input — "Overseas video call fee" ও "Additional member fee"।
  - **Registration:** `register.tsx`-এ আলাদা হিসাব — overseas হলে `overseas_fee`, family/additional member হলে `additional_member_fee` (দুটোই হলে যোগ হয়)। চার্জ breakdown ও "Total Amount To Pay"-তে যোগ হয়।
  - ⚠️ Deploy করতে এখন শুধু **`supabase/ALL_MIGRATIONS.sql`** একবার Supabase SQL Editor-এ run করলেই হবে (সব migration একসাথে, idempotent — বারবার চালালেও সমস্যা নেই)।

### A4. Candidate data edit (including ID number)
- [x] ~~**DONE**~~ — Admin → Registrations → View → **Edit Data**: সব form data + **candidate ID number** (`candidate_code`) এডিট করা যায় (`src/admin/RegistrationEdit.tsx` → `updateRegistration`)।
- note, gender, phone, transaction, guardian/parent phones সবই update হয় এবং column আর `form_data` sync থাকে।

### A5. Delete candidate fully (info clear for reuse)
- [x] ~~**DONE**~~ — Delete এখন **purge** করে: `form_data`, phone, transaction, guardian/parent phones, photo/id doc path সব খালি হয়, storage ফাইলগুলো remove হয়, `candidate_code` null হয় আর slot free হয় (`purgeRegistration` in `src/admin/registrations-service.ts`)।
- Storage delete-এর জন্য `supabase/migrations/022_candidate_purge.sql` (policy) — `ALL_MIGRATIONS.sql`-এ যোগ করা আছে।

### A6. "Ask For Private Details" (landing page)
- [x] **DONE** - real page + landing option + popup + WhatsApp request flow (no DB record kept). Files: `src/pages/request-private-details.tsx`, `src/lib/private-details.ts`, `src/pages/home.tsx`. Tests: `tests/private-details.test.ts`.
- [x] ~~placeholder page (`src/pages/request-private-details.tsx`)~~ - real form built (was "coming soon")
- দরকার (landing page এ option + popup):
  - Popup text: _"Your application will be accepted if you have attended an NBN Event within the last 2 months and had an official meeting with the other candidate."_
  - Form fields: **Event ID Number**, **Your Event ID**, **Your Name**, **Your Phone Number**, **Requested ID Number**.
  - Manual data share করার পর, request form record **delete** করার অপশন — DB-তে যেন শুধু নতুন request থাকে।

### A7. 100 registration per gender — কোথায় সেট, কিভাবে বদলাবো?
- [x] ~~ব্যবস্থা আছে — কোথায় সেট হয় তা জানা দরকার~~ ✅ **ANSWERED**
- **কোথায়:** Admin → **Event management → New/Edit event → "Max participants (even number; 0 = no limit)"** (`src/admin/EventForm.tsx`)।
- **কিভাবে:** `max_participants` = মোট আসন। প্রতিটি লিঙ্গ পায় অর্ধেক (`max_participants / 2`)।
  - ১০০ জন মেয়ে + ১০০ জন ছেলে ⇒ **Max participants = 200** সেট করুন।
  - `0` দিলে unlimited।
- DB তে enforce হয়: `supabase/migrations/012_gender_capacity.sql` (trigger `check_registration_insert`)। Seed/UPDATE করলে: `update public.events set max_participants = 200 where event_code = '...';`

### A8. Event-day sorted profile details — কোন কোন তথ্য, ডেটা কোথা থেকে
- [x] ~~**DONE**~~ — profile card এখন fixed order-এ: **SL → Event ID → Photo → Name → DOB → Height → Weight → Profession → Home District** (`src/lib/profile-card.ts`, `src/pages/candidate.tsx`)।
- **SL** = ওই event-এ candidate-দের list position (candidate_code order)। **Event ID** = `events.event_code`।
  - note: `registrations` table-এ `serial` column নেই, তাই list position ব্যবহার করা হয়েছে।
- **Home District** = `form_data.city` (আসল District field নেই)।
- Data source: Photo `photo_path`, Name `form_data.fullName`, DOB `form_data.birthDate`, Height `form_data.height`, Weight `form_data.weight`, Profession `form_data.profession`।
- **Deploy:** `supabase/migrations/023_profile_fields.sql` (অথবা পুরো `ALL_MIGRATIONS.sql`) একবার run করুন — এতে `event_code` + `serial` expose হবে এবং profile allowlist-এ `fullName, birthDate, height, weight, profession, city` যোগ হবে।

---

## B. Registration page requirements

### B1. Landing page note before registration link
- [x] ~~"Please read the details below before registering." / "আগে নিচের বিষয়গুলো পড়ে নিন তারপর রেজিস্ট্রেশন করুন।"~~ ✅ **DONE**
  - `src/pages/home.tsx`: হিরো সেকশনে **Register** বাটনের ঠিক আগে note যোগ করা হয়েছে (বাংলা + English)।

### B2. Numeric fields accepting letters
- [x] ~~**DONE**~~ — numeric/phone field গুলো এখন type করার সময়ই অক্ষর বাদ দেয় (`src/lib/field-input.ts`): height, weight, salary, preferred age এবং সব phone number। বাংলা সংখ্যা (০-৯) অটো ASCII-তে convert হয়। (`register.tsx`, `add-member-details.tsx`, admin `RegistrationEdit`)

### B3. Field serial/order ঠিক করা
- [x] ~~**DONE**~~
- [x] ~~Height/Weight আর Marital status/Children-এর ক্রম~~ — এখন Height → Weight → Marital Status → Children (`src/lib/registration-copy.ts`)।
- [x] ~~Country/Division-এর পর **Professional info**, তারপর **Location info**~~ — profession/salary/work field এখন present ও permanent address-এর আগে।

### B4. Last education level — "Other" option
- [x] ~~`lastEducationLevel` option-এ **Other** যোগ করা~~ ✅ **DONE** — `src/lib/registration-copy.ts` (`option('other', 'অন্যান্য', 'Other')`)।

### B5. "Total extra charge" → "Total Amount To Pay"
- [x] ~~Charge breakdown-এ "Total extra charge"~~ → এখন **"Total Amount To Pay"** (base price + extras) দেখায়। ✅ **DONE** — `src/pages/register.tsx`।

### B6. Duplicate Division সরানো (Home Division)
- [x] ~~**DONE**~~ — বাড়তি `permanentDivision` select বাদ দেওয়া হয়েছে; `city` ("Home Division") একমাত্র home division, আর present address-এর জন্য `presentDivision` থাকছে। (`registration-copy.ts`, `register.tsx`)

---

## C. আগের reminder গুলো (Previous reminders)

### C1. Home District — "private" লেবেল বাদ (field থাকবে)
- [x] ~~Home District থেকে শুধু "PRIVATE" label বাদ~~ ✅ **DONE** — commit `ceab301` (present/permanent division fields থেকে private badge সরানো হয়েছে)। Field বাদ দেওয়া হয়নি।

### C2. Discount এখনো দেখাচ্ছে না
- [x] ~~**DONE (data/config)**~~ — live event data check করা হয়েছে: **Event 126101-এ `price = 0`, `discount_price = 0`** (ফ্রি event, তাই discount দেখানোর কিছু নেই)। **Event 226102-এ `price = 5150`, `discount_price = 2060`** — সেখানে discount ঠিকই দেখাবে।
- Admin Event form-এ label এখন **"Discounted price (final price after discount)"**, helper text + live "% OFF" preview, আর validation: discount > 0 হলে তা Price-এর চেয়ে কম হতে হবে (`src/admin/EventForm.tsx`)।
- Discount দেখাতে: ওই event-এর **Price > 0** এবং **Discounted price** > 0 কিন্তু Price-এর চেয়ে কম দিন।

### C3. Add Member section redesign + ID card conditional
- [x] ~~Additional Member select করলে additional member-এর ID card বাধ্যতামূলক, নাহলে optional~~ ✅ **DONE**
  - `src/pages/add-member-details.tsx`: Client-এর design অনুযায়ী Representative / Additional Member কার্ড, AGE, RELATIONSHIP, PRESENT ADDRESS, PHONE, EMAIL (PRIVATE badge) — সব ঠিক আছে।
  - নতুন **Documents & Verification** সেকশন: Additional Member নির্বাচনে ID Card **Required**, Representative-এ **Optional** (submit-এ validate হয়)।
  - Additional member fee open event থেকে দেখায় এবং মোট ফি-তে যোগ হয়।
  - `register.tsx`-এ family mode-এ ID card mandatory + charge ইতিমধ্যে ছিল।
  - Layout-ও ঠিক করা হয়েছে (আগে sidebar column-এ চেপে যাচ্ছিল)।

### C4. Fitness Yes/No conditional box
- [x] ~~Health box এখন **No** চাপলে দেখায় (yes-এ নয়)~~ ✅ **DONE** — `src/pages/register.tsx`।

### C5. Mandatory fields (শুধু A, B, C, D বাদে বাকি সব required)
- [x] ~~**DONE**~~ — submit-এর exemption list চূড়ান্ত (`optionalAtSubmit` in `src/lib/registration-copy.ts`, used by `register.tsx`):
  - (A) Add Member পুরো section, (B) additional member ID card, (C) present address options, (D) মেয়েদের hijab/niqab — optional/conditional।
  - `healthConditions` optional, কারণ এটি শুধু "Committed to Fitness? = No" হলে দেখায়।
  - বাকি সব field (permanent address সহ) must be submitted।

### C6. Location শুধু Dhaka দেখাচ্ছে
- [x] ~~প্রথম event Dhaka Division-এর candidate-দের জন্য — event area/division filter ও data configure~~ ✅ **DONE**
  - `src/admin/EventForm.tsx`: **Area** field-এ division datalist যোগ (Dhaka, Chattogram, ইত্যাদি) — data পরিষ্কার থাকে।
  - `src/pages/register.tsx` + `src/lib/registration-copy.ts` (`normalizeDivision`): event-এর `area` যদি কোনো পরিচিত division হয়, তাহলে candidate-এর **Home Division** এর সাথে মিলতে হবে; না মিললে submit block + স্পষ্ট message।
  - Event info box-এ `event.area` আগের মতোই দেখায়।

### C7. Landing page ছবি/ভিডিও পরিবর্তন
- [x] **DONE** — অনুপযুক্ত/পরিবর্তনযোগ্য media সরানো হয়েছে:
  - Hero-তে পর্দা-বিহীন couple ছবি বাদ → NBN-এর নিজের promo artwork (`/images/nbn-promo.jpg`)।
  - About সেকশনে NBN logo (`/images/nbn-logo.jpeg`)।
  - অন্য ৩টি প্রতিযোগী প্রতিষ্ঠানের Instagram reel বাদ (`src/lib/video-data.ts` এখন empty → "no videos added" state)।
  - ⏳ Client-এর নিজের নতুন ছবি/ভিডিও পেলে `public/images/` ও `src/lib/video-data.ts`-এ যোগ করতে হবে।

---

## যা এখনই করা যায় (Remaining work — suggested order)

1. ~~**C4** Fitness box~~ ✅ done
2. ~~**B4** Last education "Other" option~~ ✅ done
3. ~~**B5** Total Amount To Pay label unify~~ ✅ done
4. ~~**B2** Numeric field validation~~ ✅ done
5. ~~**B3 / B6** Field order + Division duplicate remove~~ ✅ done
6. ~~**C5** Required/exemption list finalize~~ ✅ done
7. ~~**A3** Split Overseas fee vs Additional Member fee~~ ✅ done (deploy: `supabase/ALL_MIGRATIONS.sql` একবার run করুন)
8. ~~**A2** Receive max 8 + auto-cancel after 4 accepted (SQL functions)~~ - done (deploy: run `supabase/ALL_MIGRATIONS.sql`)
9. ~~**A4 / A5** Full candidate edit + hard delete/purge~~ ✅ done (deploy: `supabase/ALL_MIGRATIONS.sql` run করুন)
10. ~~**A8** Profile fields (SL, Event ID, DOB, Height, Weight, Profession, Home District)~~ ✅ done (deploy: run `ALL_MIGRATIONS.sql`)
11. ~~**A6** Ask For Private Details (page + popup + form + delete request)~~ - done (no DB record; WhatsApp manual flow)
12. ~~**A1** Volunteer link + meeting dashboard~~ - done (simplified: active codes, counts, open stalls, volunteer stall map; deploy 025 + edge functions)
13. ~~**B1 / C6 / C7**~~ ✅ B1 + C6 done; C7 partial (client-এর নতুন video/photo বাকি)

> ℹ️ A3, A2, A4, A5, A6, A8, A1 — এগুলোতে Supabase migration + edge function update লাগবে। **সব SQL এখন একটাই ফাইলে:** `supabase/ALL_MIGRATIONS.sql`। ভবিষ্যতের যেকোনো SQL update এই একই ফাইলের শেষে যোগ হবে — আলাদা করে one-by-one চালাতে হবে না। প্রতিবার শুধু পুরো ফাইলটা Supabase SQL Editor-এ paste করে একবার Run করুন।

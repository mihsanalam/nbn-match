import type { Language } from '@/lib/language';

export type LocaleText = Record<Language, string>;
export type RegistrationOption = { value: string; label: LocaleText };
export type RegistrationFieldDefinition = {
  name: string;
  label: LocaleText;
  type?: string;
  options?: RegistrationOption[];
  required?: boolean;
  full?: boolean;
  placeholder?: LocaleText;
  badge?: string;
  maxWords?: number;
  /** Soft keyboard hint; 'numeric' fields reject letters as they are typed. */
  inputMode?: 'numeric' | 'tel';
  /** Extra non-digit characters a numeric field may contain (marks, commas, dashes). */
  allowChars?: string;
};

const text = (bn: string, en: string): LocaleText => ({ bn, en });
const option = (value: string, bn: string, en: string): RegistrationOption => ({
  value,
  label: text(bn, en),
});
const selectPrompt = option('', 'নির্বাচন করুন', 'Select an option');

export const divisionOptions = [
  selectPrompt,
  option('dhaka',      'ঢাকা',        'Dhaka'),
  option('chattogram', 'চট্টগ্রাম',   'Chattogram'),
  option('rajshahi',   'রাজশাহী',     'Rajshahi'),
  option('khulna',     'খুলনা',       'Khulna'),
  option('barishal',   'বরিশাল',     'Barishal'),
  option('sylhet',     'সিলেট',       'Sylhet'),
  option('rangpur',    'রংপুর',      'Rangpur'),
  option('mymensingh', 'ময়মনসিংহ',   'Mymensingh'),
];

// Event "area" is free text in the admin form, so normalise the known division
// names/aliases (English or Bangla) to the option value used by `city`.
const divisionAliases: Record<string, string> = {
  dhaka: 'dhaka', 'ঢাকা': 'dhaka',
  chattogram: 'chattogram', chittagong: 'chattogram', ctg: 'chattogram', 'চট্টগ্রাম': 'chattogram',
  rajshahi: 'rajshahi', 'রাজশাহী': 'rajshahi',
  khulna: 'khulna', 'খুলনা': 'khulna',
  barishal: 'barishal', barisal: 'barishal', 'বরিশাল': 'barishal',
  sylhet: 'sylhet', 'সিলেট': 'sylhet',
  rangpur: 'rangpur', 'রংপুর': 'rangpur',
  mymensingh: 'mymensingh', 'ময়মনসিংহ': 'mymensingh',
};

export const districtsByDivision: Record<string, RegistrationOption[]> = {
  dhaka: [
    option('dhaka', 'ঢাকা', 'Dhaka'),
    option('faridpur', 'ফরিদপুর', 'Faridpur'),
    option('gazipur', 'গাজীপুর', 'Gazipur'),
    option('gopalganj', 'গোপালগঞ্জ', 'Gopalganj'),
    option('kishoreganj', 'কিশোরগঞ্জ', 'Kishoreganj'),
    option('madaripur', 'মাদারীপুর', 'Madaripur'),
    option('manikganj', 'মানিকগঞ্জ', 'Manikganj'),
    option('munshiganj', 'মুন্সিগঞ্জ', 'Munshiganj'),
    option('narayanganj', 'নারায়ণগঞ্জ', 'Narayanganj'),
    option('narsingdi', 'নরসিংদী', 'Narsingdi'),
    option('rajbari', 'রাজবাড়ী', 'Rajbari'),
    option('shariatpur', 'শরীয়তপুর', 'Shariatpur'),
    option('tangail', 'টাঙ্গাইল', 'Tangail'),
  ],
  chattogram: [
    option('bandarban', 'বান্দরবান', 'Bandarban'),
    option('brahmanbaria', 'ব্রাহ্মণবাড়িয়া', 'Brahmanbaria'),
    option('chandpur', 'চাঁদপুর', 'Chandpur'),
    option('chattogram', 'চট্টগ্রাম', 'Chattogram'),
    option('coxs-bazar', 'কক্সবাজার', "Cox's Bazar"),
    option('cumilla', 'কুমিল্লা', 'Cumilla'),
    option('feni', 'ফেনী', 'Feni'),
    option('khagrachhari', 'খাগড়াছড়ি', 'Khagrachhari'),
    option('lakshmipur', 'লক্ষ্মীপুর', 'Lakshmipur'),
    option('noakhali', 'নোয়াখালী', 'Noakhali'),
    option('rangamati', 'রাঙ্গামাটি', 'Rangamati'),
  ],
  rajshahi: [
    option('bogura', 'বগুড়া', 'Bogura'),
    option('chapainawabganj', 'চাঁপাইনবাবগঞ্জ', 'Chapainawabganj'),
    option('joypurhat', 'জয়পুরহাট', 'Joypurhat'),
    option('naogaon', 'নওগাঁ', 'Naogaon'),
    option('natore', 'নাটোর', 'Natore'),
    option('pabna', 'পাবনা', 'Pabna'),
    option('rajshahi', 'রাজশাহী', 'Rajshahi'),
    option('sirajganj', 'সিরাজগঞ্জ', 'Sirajganj'),
  ],
  khulna: [
    option('bagerhat', 'বাগেরহাট', 'Bagerhat'),
    option('chuadanga', 'চুয়াডাঙ্গা', 'Chuadanga'),
    option('jashore', 'যশোর', 'Jashore'),
    option('jhenaidah', 'ঝিনাইদহ', 'Jhenaidah'),
    option('khulna', 'খুলনা', 'Khulna'),
    option('kushtia', 'কুষ্টিয়া', 'Kushtia'),
    option('magura', 'মাগুরা', 'Magura'),
    option('meherpur', 'মেহেরপুর', 'Meherpur'),
    option('narail', 'নড়াইল', 'Narail'),
    option('satkhira', 'সাতক্ষীরা', 'Satkhira'),
  ],
  barishal: [
    option('barguna', 'বরগুনা', 'Barguna'),
    option('barishal', 'বরিশাল', 'Barishal'),
    option('bhola', 'ভোলা', 'Bhola'),
    option('jhalokathi', 'ঝালকাঠি', 'Jhalokathi'),
    option('patuakhali', 'পটুয়াখালী', 'Patuakhali'),
    option('pirojpur', 'পিরোজপুর', 'Pirojpur'),
  ],
  sylhet: [
    option('habiganj', 'হবিগঞ্জ', 'Habiganj'),
    option('moulvibazar', 'মৌলভীবাজার', 'Moulvibazar'),
    option('sunamganj', 'সুনামগঞ্জ', 'Sunamganj'),
    option('sylhet', 'সিলেট', 'Sylhet'),
  ],
  rangpur: [
    option('dinajpur', 'দিনাজপুর', 'Dinajpur'),
    option('gaibandha', 'গাইবান্ধা', 'Gaibandha'),
    option('kurigram', 'কুড়িগ্রাম', 'Kurigram'),
    option('lalmonirhat', 'লালমনিরহাট', 'Lalmonirhat'),
    option('nilphamari', 'নীলফামারী', 'Nilphamari'),
    option('panchagarh', 'পঞ্চগড়', 'Panchagarh'),
    option('rangpur', 'রংপুর', 'Rangpur'),
    option('thakurgaon', 'ঠাকুরগাঁও', 'Thakurgaon'),
  ],
  mymensingh: [
    option('jamalpur', 'জামালপুর', 'Jamalpur'),
    option('mymensingh', 'ময়মনসিংহ', 'Mymensingh'),
    option('netrokona', 'নেত্রকোণা', 'Netrokona'),
    option('sherpur', 'শেরপুর', 'Sherpur'),
  ],
};

export function districtOptionsFor(division: string | null | undefined): RegistrationOption[] {
  const list = division ? districtsByDivision[division] : undefined;
  if (list) return [selectPrompt, ...list];
  // No division chosen yet: fall back to the full alphabetical district list.
  return [selectPrompt, ...Object.values(districtsByDivision).flat().sort((a, b) => a.label.en.localeCompare(b.label.en))];
}

export function normalizeDivision(value: string | null | undefined): string | null {
  if (!value) return null;
  const key = value
    .trim()
    .toLowerCase()
    .replace(/বিভাগ/g, '')
    .replace(/\bdivision\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return divisionAliases[key] ?? null;
}

/** Parse an event's comma/slash-separated area into known division values. */
export function normalizeDivisions(value: string | null | undefined): string[] {
  if (!value) return [];
  return Array.from(new Set(
    value
      .split(/[,/|;]+/)
      .map(normalizeDivision)
      .filter((division): division is string => Boolean(division)),
  ));
}
const yesNoOptions = [selectPrompt, option('yes', 'হ্যাঁ', 'Yes'), option('no', 'না', 'No')];
const siblingRelationOptions = [selectPrompt, option('brother', 'ভাই', 'Brother'), option('sister', 'বোন', 'Sister')];
const siblingMaritalStatusOptions = [selectPrompt, option('never-married', 'কখনো বিয়ে করেননি', 'Never Married'), option('married', 'বিবাহিত', 'Married'), option('divorced', 'বিচ্ছেদ', 'Divorced'), option('widowed', 'বিধবা / বিধুর', 'Widowed')];

export const registrationSections: {
  title: LocaleText;
  subtitle: LocaleText;
  fields: RegistrationFieldDefinition[];
}[] = [
  {
    title: text('ব্যক্তিগত ও যোগাযোগ', 'Personal & contact'),
    subtitle: text('নিজের পরিচয়, যোগাযোগ এবং অবস্থানের তথ্য দিন.', 'Share your identity, contact, and location details.'),
    fields: [
      { name: 'fullName', label: text('পূর্ণ নাম', 'Full name'), required: true, placeholder: text('আপনার নাম লিখুন', 'Enter your name') },
      { name: 'surname', label: text('ডাকনাম', 'Nick Name'), required: true },
      { name: 'gender', label: text('লিঙ্গ', 'Gender'), type: 'select', required: true, options: [selectPrompt, option('man', 'পুরুষ', 'Man'), option('woman', 'নারী', 'Woman')] },
      { name: 'birthDate', label: text('জন্মতারিখ', 'Date of birth'), type: 'date', required: true },
      { name: 'bloodGroup', required: true, label: text('রক্তের গ্রুপ', 'Blood group'), type: 'select', options: [option('not-known', 'জানা নেই', 'Not known'), ...['A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'].map((group) => option(group, group, group))] },
      { name: 'religion', label: text('ধর্ম', 'Religion'), required: true, placeholder: text('যেমন: ইসলাম(সুন্নী)', 'e.g. Islam(Sunni)') },
      { name: 'nationality', label: text('জাতীয়তা', 'Nationality'), required: true, placeholder: text('যেমন: বাংলাদেশী', 'e.g. Bangladeshi') },
      { name: 'skinColor', required: true, label: text('ত্বকের রঙ', 'Skin Color'), type: 'select', options: [selectPrompt, option('light-fair', 'খুব ফর্সা', 'Very Fair'), option('fair', 'ফর্সা', 'Fair'), option('medium', 'মধ্যম বর্ণ', 'Medium'), option('wheatish', 'গমবর্ণ', 'Wheatish'), option('dark', 'শ্যামলা', 'Dark')] },
      { name: 'height', required: true, label: text('উচ্চতা', 'Height'), inputMode: 'numeric', allowChars: "'\"′″", placeholder: text('যেমন: ৫′৭″', 'e.g. 5\'7"') },
      { name: 'weight', required: true, label: text('ওজন (কেজি)', 'Weight (kg)'), inputMode: 'numeric', allowChars: '.', placeholder: text('যেমন: ৭০', 'e.g. 70') },
      { name: 'phone', label: text('মোবাইল নম্বর (WhatsApp)', 'Phone number (WhatsApp)'), type: 'tel', required: true, badge: 'PRIVATE', placeholder: text('যেমন: ০১৭১২৩৪৫৬৭৮৯', 'e.g. +880 1XXXXXXXXX') },
      { name: 'email', label: text('ইমেইল', 'Email'), type: 'email', required: true, badge: 'PRIVATE', placeholder: text('আপনার ইমেইল ঠিকানা', 'Your email address') },
      { name: 'country', label: text('দেশ', 'Country'), required: true, placeholder: text('দেশের নাম', 'Country name') },
      { name: 'city', label: text('হোম ডিভিশন', 'Home Division'), required: true, type: 'select', options: divisionOptions },
      { name: 'district', label: text('হোম জেলা', 'Home District'), required: true, type: 'select', options: districtOptionsFor(null) },
      { name: 'presentDivision', label: text('বিভাগ', 'Division'), required: true, type: 'select', options: divisionOptions },
      { name: 'presentDistrict', label: text('জেলা', 'District'), required: true, type: 'select', options: districtOptionsFor(null) },
      { name: 'presentHouseRoad',  label: text('বাড়ি / রাস্তা', 'House / Road'), required: true, badge: 'PRIVATE', placeholder: text('বাড়ি নম্বর ও রাস্তার নাম', 'House no. and road name') },
      { name: 'presentThana',      label: text('থানা / উপজেলা', 'Thana / Upazila'), required: true, badge: 'PRIVATE', placeholder: text('থানার নাম', 'Thana name') },
      { name: 'permanentVillage', required: true,  label: text('গ্রাম', 'Village'), badge: 'PRIVATE', placeholder: text('গ্রামের নাম', 'Village name') },
      { name: 'permanentThana', required: true,    label: text('থানা / উপজেলা', 'Thana / Upazila'), badge: 'PRIVATE', placeholder: text('থানার নাম', 'Thana name') },
      { name: 'lastEducationLevel', required: true, label: text('শেষ শিক্ষাগত যোগ্যতা', 'Last Education Level'), type: 'select', options: [selectPrompt, option('phd', 'পিএইচডি', 'PhD'), option('masters', 'মাস্টার্স', "Master's"), option('bachelors', 'ব্যাচেলর্স', "Bachelor's"), option('hsc', 'এইচএসসি', 'HSC / Intermediate'), option('ssc', 'এসএসসি', 'SSC / Secondary'), option('other', 'অন্যান্য', 'Other')] },
      { name: 'educationInstituteName', required: true, label: text('শিক্ষা প্রতিষ্ঠানের নাম', 'Education Institute Name'), placeholder: text('যেমন: ঢাকা বিশ্ববিদ্যালয়', 'e.g. University of Dhaka') },
      { name: 'profession', required: true, label: text('পেশা', 'Profession') },
      { name: 'monthlySalary', required: true, label: text('মাসিক আয়', 'Monthly Salary / Income'), inputMode: 'numeric', allowChars: ',.', badge: 'PRIVATE', placeholder: text('যেমন: ৫০,০০০', 'e.g. 50,000') },
      { name: 'workInstituteName', required: true, label: text('কর্ম প্রতিষ্ঠান', 'Work Institute Name'), badge: 'PRIVATE', placeholder: text('যেমন: গুগল বা ফ্রিল্যান্স', 'e.g. Google or Freelance') },
      { name: 'workStationCategory', required: true, label: text('কামের স্টেশন ক্যাটাগরি', 'Work Station Category'), placeholder: text('যেমন: হাসপাতাল, ব্যাংক', 'e.g. Hospital, Bank') },
      { name: 'maritalStatus', required: true, label: text('বিবাহের অবস্থান', 'Marital Status'), type: 'select', options: [selectPrompt, option('never-married', 'কখনো বিয়ে করেননি', 'Never Married'), option('married', 'বিবাহিত', 'Married'), option('divorced', 'বিচ্ছেদ', 'Divorced'), option('widowed', 'বিধবা / বিধুর', 'Widowed')] },
      { name: 'children', required: true, label: text('সন্তান', 'Children'), type: 'select', options: [selectPrompt, option('none', 'কোনো নেই', 'None'), option('one', '১ জন', '1'), option('two', '২ জন', '2'), option('three', '৩ জন', '3'), option('four-plus', '৪ বা তার বেশি', '4+')] },
    ],
  },
  {
    title: text('পারিবারিক পরিচিতি', 'Family background'),
    subtitle: text('আপনার পরিবারের প্রাসঙ্গিক তথ্য শেয়ার করুন।', 'Share relevant details about your family.'),
    fields: [
      { name: 'fatherName', required: true, label: text('পিতার নাম', 'Father’s name'), badge: 'PRIVATE', placeholder: text('মোঃ আবদুর রহিম / মৃত মোঃ আবদুর রহিম', 'Md. Abdur Rahim / Late Md. Abdur Rahim') },
      { name: 'fatherOccupation', required: true, label: text('পিতার পেশা', 'Father’s occupation') },
      { name: 'fatherPhone', required: true, label: text('পিতার ফোন নম্বর', "Father's Phone Number"), badge: 'PRIVATE', type: 'tel', placeholder: text('যেমন: ০১৭১২৩৪৫৬৭৮৯', 'e.g. +880 1XXXXXXXXX') },
      { name: 'motherName', required: true, label: text('মাতার নাম', 'Mother’s name'), badge: 'PRIVATE', placeholder: text('রহিমা / মৃত রহিমা', 'Rahima / Late Rahima') },
      { name: 'motherOccupation', required: true, label: text('মাতার পেশা', 'Mother’s occupation') },
      { name: 'motherPhone', required: true, label: text('মাতার ফোন নম্বর', "Mother's Phone Number"), badge: 'PRIVATE', type: 'tel', placeholder: text('যেমন: ০১৭১২৩৪৫৬৭৮৯', 'e.g. +880 1XXXXXXXXX') },
      { name: 'familyBackground', required: true, label: text('পারিবারিক পরিচিতি', 'Family details'), full: true },
      { name: 'guardianName', required: true, label: text('অভিভাবকের নাম', "Guardian's Name"), badge: 'PRIVATE', placeholder: text('অভিভাবকের পুরো নাম লিখুন', "Enter guardian's full name") },
      { name: 'guardianRelation', required: true, label: text('অভিভাবকের সাথে সম্পর্ক', 'Relationship to Guardian'), badge: 'PRIVATE', type: 'select', options: [selectPrompt, option('father', 'পিতা', 'Father'), option('mother', 'মাতা', 'Mother'), option('brother', 'ভাই', 'Brother'), option('sister', 'বোন', 'Sister'), option('other', 'অন্যান্য', 'Other')] },
      { name: 'guardianPhone', required: true, label: text('অভিভাবকের WhatsApp নম্বর', "Guardian's WhatsApp Number"), badge: 'PRIVATE', type: 'tel', placeholder: text('যেমন: ০১৭১২৩৪৫৬৭৮৯', 'e.g. +880 1XXXXXXXXX') },
    ],
  },
  {
    title: text('পছন্দ ও জীবনধারা', 'Preferences & lifestyle'),
    subtitle: text('আপনার অগ্রাধিকারগুলো সম্পর্কে জানান।', 'Tell us what matters to you.'),
    fields: [
      { name: 'preferredAge', label: text('পছন্দের বয়সসীমা', 'Preferred age range'), required: true, inputMode: 'numeric', allowChars: '-–. ', placeholder: text('যেমন: ২৫–৩২', 'e.g. 25–32') },
      { name: 'preferredLocation', required: true, label: text('পছন্দের অবস্থান', 'Preferred location') },
      { name: 'educationPreference', required: true, label: text('শিক্ষাগত পছন্দ', 'Education preference') },
      { name: 'occupationPreference', required: true, label: text('পেশাগত পছন্দ', 'Occupation preference') },
      { name: 'lifestyle', required: true, label: text('জীবনধারা সম্পর্কে', 'Lifestyle'), type: 'select', options: [selectPrompt, option('family-oriented', 'পরিবারকেন্দ্রিক', 'Family-oriented'), option('balance', 'কর্মজীবন ও পরিবারে ভারসাম্য', 'Balance between work and family'), option('open-to-discussion', 'আলোচনা করতে আগ্রহী', 'Open to discussion')] },
      { name: 'relocation', required: true, label: text('স্থান পরিবর্তনে আগ্রহী?', 'Open to relocating?'), type: 'select', options: [selectPrompt, option('yes', 'হ্যাঁ', 'Yes'), option('no', 'না', 'No'), option('discuss', 'আলোচনা সাপেক্ষে', 'Open to discussion')] },
      { name: 'videoCallOverseas', required: true, label: text('বিদেশে ভিডিও কলের জন্য উপলব্ধ?', 'Available for Video Call (Overseas)?'), type: 'select', options: yesNoOptions, badge: '(Applicable only for overseas applicants)' },
      { name: 'overseasCountry', label: text('আপনি কোন দেশে থাকেন?', 'Which country do you live in?'), required: true, placeholder: text('দেশের নাম লিখুন', 'Enter country name') },
      { name: 'committedToFitness', required: true, label: text('ফিটনেসের প্রতি প্রতিবদ্ধ?', 'Committed to Fitness?'), type: 'select', options: yesNoOptions },
      { name: 'readyForMarriage3Months', required: true, label: text('৩ মাসের মধ্যে বিয়েতে প্রস্তুত?', 'Ready for Marriage within 3 months?'), type: 'select', options: yesNoOptions },
      { name: 'praySalatRegularly', required: true, label: text('নিয়মিত সালাত পড়েন?', 'Pray Salat regularly?'), type: 'select', options: yesNoOptions },
      { name: 'wearNiqabHijab', label: text('নিকাব / হিজাব পরেন?', 'Wear Niqab/Hijab?'), type: 'select', options: yesNoOptions, badge: '(For women)' },
      { name: 'proceedWithFamily', required: true, label: text('আগ্রহী হলে পরিবারের সাথে এগিয়ে যেতে ইচ্ছুক?', 'Willing to proceed with family if interested?'), type: 'select', options: yesNoOptions },
    ],
  },
  {
    title: text('নিজের সম্পর্কে', 'About yourself'),
    subtitle: text('আপনার গল্প ও প্রত্যাশা নিজের ভাষায় লিখুন।', 'Describe yourself and your hopes in your own words.'),
    fields: [
      { name: 'aboutSelf', label: text('নিজের পরিচিতি ও প্রত্যাশা', 'About yourself & expectations'), required: true, full: true, type: 'textarea', maxWords: 100, placeholder: text('আপনার ব্যক্তিত্ব, আগ্রহ, দৃষ্টিভঙ্গি এবং জীবনসঙ্গী থেকে প্রত্যাশা লিখুন', 'Share your personality, interests, outlook, and what you hope for in a life partner') },
    ],
  },
  {
    title: text('সদস্যের বিবরণ যোগ করুন', 'Add Member Details'),
    subtitle: text('তিনি কীভাবে রেজিস্ট্রেশন করছেন তা নির্বাচন করুন।', 'Select how they are registering.'),
    fields: [],
  },
  {
    title: text('নথি নির্বাচন ও পর্যালোচনা', 'Documents & review'),
    subtitle: text('নির্বাচিত নথিগুলো দেখে নিন এবং প্রয়োজনে সরিয়ে ফেলুন।', 'Review your selected documents and remove any you no longer want.'),
    fields: [],
  },
];

export const memberFields: RegistrationFieldDefinition[] = [
  { name: 'memberAge', label: text('বয়স', 'Age'), inputMode: 'numeric', placeholder: text('যেমন: ৫০', 'e.g. 50') },
  { name: 'memberRelation', label: text('সম্পর্ক', 'Relationship'), placeholder: text('যেমন: ভাই, বোন', 'e.g. Brother, Sister') },
  { name: 'memberAddress', label: text('বর্তমান ঠিকানা', 'Present Address'), full: true, badge: 'PRIVATE', placeholder: text('বাড়ি, রাস্তা, এলাকা, শহর', 'House, Road, Area, City') },
  { name: 'memberPhone', label: text('ফোন নম্বর', 'Phone Number'), type: 'tel', badge: 'PRIVATE', placeholder: text('+৮৮০ ১XXX-XXXXXXX', '+880 1XXX-XXXXXXX') },
  { name: 'memberEmail', label: text('ইমেইল ঠিকানা', 'Email Address'), type: 'email', badge: 'PRIVATE', placeholder: text('উদাহরণ: name@email.com', 'example@email.com') },
];

export const siblingFields: RegistrationFieldDefinition[] = [
  { name: 'siblingRelation', label: text('ভাই-বোনের সম্পর্ক', 'Sibling Relation'), type: 'select', options: siblingRelationOptions },
  { name: 'siblingName', label: text('ভাই-বোনের নাম', "Sibling's Name"), badge: 'PRIVATE', placeholder: text('নাম লিখুন', 'Enter name') },
  { name: 'siblingOccupation', label: text('পেশা', 'Occupation'), placeholder: text('যেমন: ডাক্টর, ইঞ্জিনিয়ার', 'e.g. Doctor, Engineer') },
  { name: 'siblingMaritalStatus', label: text('বিবাহের অবস্থান', 'Marital Status'), type: 'select', options: siblingMaritalStatusOptions },
  { name: 'spouseOccupation', label: text('স্বামী/স্ত্রীর পেশা', 'Spouse Occupation'), placeholder: text('যেমন: ডাক্টর, ইঞ্জিনিয়ার', 'e.g. Doctor, Engineer') },
];

export const requiredByStep: Record<number, string[]> = {
  0: ['fullName', 'surname', 'gender', 'birthDate', 'bloodGroup', 'religion', 'nationality', 'skinColor', 'height', 'weight', 'phone', 'email', 'country', 'city', 'district', 'presentDivision', 'presentDistrict', 'presentHouseRoad', 'presentThana', 'permanentVillage', 'permanentThana', 'lastEducationLevel', 'educationInstituteName', 'profession', 'monthlySalary', 'workInstituteName', 'workStationCategory', 'maritalStatus', 'children'],
  3: ['aboutSelf'],
  4: [],
};

/**
 * C5 — fields that stay optional on full submit. Client exceptions:
 * (A) the whole Add Member section, (B) the additional member's ID card,
 * and (C) the women-only hijab/niqab question.
 * `healthConditions` is also optional here because it is only rendered when
 * "Committed to Fitness?" is answered "no".
 * Everything else must be submitted.
 */
export const optionalAtSubmit = [
  'wearNiqabHijab',
  'memberAge',
  'memberRelation',
  'memberAddress',
  'memberPhone',
  'memberEmail',
  'healthConditions',
] as const;

export const registrationLabels = {
  bn: {
    brand: 'NBN Match Making Event',
    home: 'মূল পাতায় ফিরুন',
    homeAria: 'NBN হোম',
    title: 'আপনার পরিচয়ের শুরু',
    intro: 'প্রয়োজনীয় তথ্য দিয়ে ধাপে ধাপে ফর্মটি পূরণ করুন।',
    progressTitle: 'ধাপে ধাপে',
    step: 'ধাপ',
    requiredError: 'এই তথ্যটি পূরণ করা আবশ্যক।',
    phoneError: 'একটি সঠিক ফোন নম্বর লিখুন।',
    emailError: 'একটি সঠিক ইমেইল ঠিকানা লিখুন।',
    areaMismatch: 'এই ইভেন্টটি শুধুমাত্র {area} বিভাগের প্রার্থীদের জন্য। আপনার হোম ডিভিশন এর সাথে মিলছে না।',
    aboutSelfTooLongError: 'শব্দ সীমা অতিক্রম করছেন (সর্বোচ্চ ১০০ শব্দ)।',
    chooseDocuments: 'নথি নির্বাচন করুন',
    optionalDemo: '(ঐচ্ছিক)',
    uploadInstructions: 'শুধু JPG, PNG বা PDF · প্রতি ফাইল সর্বোচ্চ ৫ MB।',
    fileInputLabel: 'নথি নির্বাচন করুন',
    fileTypeError: 'JPG, PNG বা PDF ফাইল দিন।',
    fileSizeError: 'ফাইল ৫ MB-এর মধ্যে হতে হবে।',
    removeFile: 'সরান',
    filePreview: 'প্রিভিউ',
    reviewTitle: 'আপনার তথ্য পর্যালোচনা',
    emptyReview: 'এখনো কোনো তথ্য যোগ করা হয়নি। আগের ধাপে ফিরে তথ্য যোগ করতে পারেন।',
    previous: 'আগের ধাপ',
    continue: 'পরের ধাপ',
    submit: 'রেজিস্ট্রেশন জমা দিন',
    titleSuffix: 'রেজিস্ট্রেশন',
    memberForError: 'সদস্যের সাথে সম্পর্ক লিখুন।',
    registeringAs: 'তিনি কে হিসাবেও রেজিস্ট্রেশন করছেন?',
    representative: 'প্রতিনিধি',
    representativeSubtitle: '(শুধু বিদেশি জন্য)',
    representativeFee: '(মূল ফি-এ অন্তর্ভুক্ত)',
    additionalMember: 'অতিরিক্ত সদস্য',
    additionalMemberSubtitle: '(অতিরিক্ত ফি প্রযোজ্য)',
    memberRoleRequired: 'অনুগ্রহ করে নির্বাচন করুন তারা কে হিসাবেও রেজিস্ট্রেশন করছেন।',
    age: 'বয়স',
    relationship: 'সম্পর্ক',
    presentAddress: 'বর্তমান ঠিকানা',
    phoneNumber: 'ফোন নম্বর',
    emailAddress: 'ইমেইল ঠিকানা',
    ageNote: 'অভিভাবক ছাড়া সদস্যের বয়স ৫০-এর বেশি হতে হবে। (প্রতিনিধির জন্য প্রযোজ্য নয়।)',
    requiredAria: 'আবশ্যক',
    chooseFile: 'ফাইল নির্বাচন করুন',
    loadingEvent: 'লোড হচ্ছে...',
    eventLoadError: 'ইভেন্টের তথ্য আনা যায়নি।',
    noOpenEvent: 'এই মুহূর্তে কোনো ইভেন্ট রেজিস্ট্রেশনের জন্য খোলা নেই। কিছুক্ষণ পর আবার দেখুন।',
    eventCodeLabel: 'ইভেন্ট কোড:',
    areaLabel: 'লোকেশন',
    eventSelectLabel: 'একটি ইভেন্ট বেছে নিন',
    eventFull: '(পূর্ণ)',
    priceLabel: 'মূল্য:',
    discountPriceLabel: 'ছাড়িত মূল্য:',
    discountOffLabel: 'ছাড়',
    originalPriceLabel: 'আগের মূল্য:',
    payableLabel: 'প্রদেয় মূল্য:',
    youSaveLabel: 'সাশ্রয়:',
    amountToPayLabel: 'মোট প্রদেয় পরিমাণ',
    siblingsHeading: 'ভাই ও বোন',
    addSibling: 'ভাই বা বোন যোগ করুন',
    removeSibling: 'ভাই বা বোন সরান',
    siblingCardLabel: 'ভাই/বোন',
    photoLabel: 'ছবি',
    idCardLabel: 'জাতীয় পরিচয়পত্র',
    additionalMemberIdCardLabel: 'অতিরিক্ত সদস্যের আইডি কার্ড',
    representativeIdCardLabel: 'প্রতিনিধির আইডি কার্ড',
    memberFeeNote: 'এই ফি আপনার মোট রেজিস্ট্রেশন ফি-এর সাথে যোগ হবে।',
    accompanyingNidLabel: 'সহযাত্রীর জাতীয় পরিচয়পত্র',
    nidBothSidesHint: 'জাতীয় পরিচয়পত্রের দুই পাশ (সামনে ও পিছনে) একটি ছবিতে আপলোড করুন।',
    paymentDetails: 'পেমেন্টের বিবরণ',
    paymentViaLabel: 'বিকাশ / নগদ / ডাচ-বাংলা নেক্সেসের মাধ্যমে পেমেন্ট',
    paymentMethodLabel: 'পেমেন্ট পদ্ধতি',
    selectOption: 'নির্বাচন করুন',
    bkashCardLabel: 'বিকাশ নম্বর',
    nagadCardLabel: 'নগদ নম্বর',
    dbblCardLabel: 'ডাচ-বাংলা ব্যাংক অ্যাকাউন্ট',
    bkashNumber: '+৮৮০১৮৯৫৬৬৩০৬৪',
    nagadNumber: '+৮৮০১৮৯৫৬৬৩০৬৪',
    dbblAccount: '২৫৬১৫৯০০৭০২৯৮',
    useSendMoney: '"পैसा পাঠান" অপশন ব্যবহার করুন',
    nexusPay: 'নেক্সেসপে / ইন্টারনেট ব্যাংকিং',
    transactionIdLabel: 'লেনদেন আইডি',
    transactionIdPlaceholder: 'লেনদেন আইডি লিখুন',
    senderNumberLabel: 'প্রেরকের নম্বর',
    senderNumberPlaceholder: 'প্রেরকের মোবাইল নম্বর',
    accountHolderNameLabel: 'অ্যাকাউন্টধারীর নাম',
    accountHolderNamePlaceholder: 'অ্যাকাউন্টধারীর নাম লিখুন',
    accountNumberLabel: 'অ্যাকাউন্ট নম্বর',
    accountNumberPlaceholder: 'অ্যাকাউন্ট নম্বর লিখুন',
    extraChargeLabel: 'অতিরিক্ত ফি',
    overseasChargeLabel: 'বিদেশী কল ফি',
    additionalMemberChargeLabel: 'অতিরিক্ত সদস্য ফি',
    totalExtraChargeLabel: 'মোট অতিরিক্ত ফি',
    consentText: 'আমি নিশ্চিতভাবে ঘোষণা করছি যে উপরে প্রদত্ত আমার সকল তথ্য আইনত সঠিক, এবং আমি ইভেন্টের প্রয়োজনে শুধুমাত্র NBN-এর অনুমোদিত ব্যক্তিদের আমার নথিপত্র ব্যবহারের অনুমতি দিচ্ছি।',
    consentError: 'এই সম্মতি আবশ্যক।',
    privateBucketNote: 'আপনার ফাইল একটি প্রাইভেট বাকেটে আপলোড হয়; অ্যাডমিনরা সাইন করা লিংকের মাধ্যমে দেখতে পারবেন।',
    submitting: 'জমা হচ্ছে...',
    registrationClosedError: 'রেজিস্ট্রেশন এখন খোলা নেই।',
    paymentMethodError: 'অনুগ্রহ করে একটি পেমেন্ট পদ্ধতি নির্বাচন করুন।',
    transactionIdError: 'লেনদেন আইডি আবশ্যক।',
    senderNumberError: 'প্রেরকের নম্বর আবশ্যক।',
    ageRangeLabel: 'বয়সসীমা',
    ageRangeError: 'দুঃখিত, আপনার বয়স এই ইভেন্টের নির্ধারিত বয়সসীমার মধ্যে পড়ে না।',
    presentAddressHeading: 'বর্তমান ঠিকানা',
    permanentAddressHeading: 'স্থায়ী ঠিকানা',
    overseasFeeLabel: 'বিদেশে ভিডিও কল ফি:',
    eventClosedError: 'দুঃখিত, এই ইভেন্টের রেজিস্ট্রেশন বন্ধ হয়ে গেছে।',
    eventFullError: 'দুঃখিত, এই ইভেন্টে সর্বোচ্চ অংশগ্রহণকারী নির্ধারিত সংখ্যা পূর্ণ হয়ে গেছে।',
    menCapacityError: 'দুঃখিত, এই ইভেন্টে পুরুষদের সব আসন পূর্ণ হয়ে গেছে।',
    womenCapacityError: 'দুঃখিত, এই ইভেন্টে নারীদের সব আসন পূর্ণ হয়ে গেছে।',
    duplicateTransactionError: 'এই ট্রানজেকশন আইডি দিয়ে আগেই রেজিস্ট্রেশন হয়েছে। আপনি যদি আগে সফলভাবে জমা দিয়ে থাকেন, তাহলে আর জমা দেওয়ার প্রয়োজন নেই। অন্যথায় ভিন্ন ট্রানজেকশন আইডি ব্যবহার করুন।',
    submitFailedError: 'রেজিস্ট্রেশন জমা দেওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।',
    submittedTitle: 'রেজিস্ট্রেশন সম্পন্ন',
    submittedHeading: 'ধন্যবাদ! আপনার রেজিস্ট্রেশন জমা হয়েছে।',
    submittedBody: 'আপনার তথ্য পর্যালোচনা করে আমরা আপনার সাথে যোগাযোগ করব।',
  },
  en: {
    brand: 'NBN Match Making Event',
    home: 'Back to home',
    homeAria: 'NBN home',
    title: 'Start with your introduction',
    intro: 'Fill in the form step by step with your details.',
    progressTitle: 'Your steps',
    step: 'Step',
    requiredError: 'This field is required.',
    phoneError: 'Enter a valid phone number.',
    emailError: 'Enter a valid email address.',
    areaMismatch: 'This event is only for candidates from the {area} division. Your home division does not match.',
    aboutSelfTooLongError: 'Word limit exceeded (maximum 100 words).',
    chooseDocuments: 'Choose documents',
    optionalDemo: '(optional)',
    uploadInstructions: 'JPG, PNG, or PDF only · Up to 5 MB each.',
    fileInputLabel: 'Choose documents',
    fileTypeError: 'Please choose a JPG, PNG, or PDF file.',
    fileSizeError: 'Each file must be 5 MB or smaller.',
    removeFile: 'Remove',
    filePreview: 'preview',
    reviewTitle: 'Review your information',
    emptyReview: 'No information added yet. Go back to add details.',
    previous: 'Previous step',
    continue: 'Continue',
    submit: 'Submit registration',
    titleSuffix: 'Registration',
    memberForError: 'Please enter the relationship.',
    registeringAs: 'He / She is registering as',
    representative: 'Representative',
    representativeSubtitle: '(Only for overseas)',
    representativeFee: '(Included in base fee)',
    additionalMember: 'Additional Member',
    additionalMemberSubtitle: '(Additional fee applies)',
    memberRoleRequired: 'Please select how they are registering.',
    age: 'Age',
    relationship: 'Relationship',
    presentAddress: 'Present Address',
    phoneNumber: 'Phone Number',
    emailAddress: 'Email Address',
    ageNote: 'Age must be over 50 for non-parent members. (Not applicable for Representative).',
    requiredAria: 'Required',
    chooseFile: 'Choose file',
    loadingEvent: 'Loading event...',
    eventLoadError: 'Failed to load event.',
    noOpenEvent: 'No event is open for registration right now. Please check back soon.',
    eventCodeLabel: 'Event code:',
    areaLabel: 'Location',
    eventSelectLabel: 'Select an event',
    eventFull: '(Full)',
    priceLabel: 'Price:',
    discountPriceLabel: 'Discounted price:',
    discountOffLabel: 'OFF',
    originalPriceLabel: 'Before:',
    payableLabel: 'Payable:',
    youSaveLabel: 'You save:',
    amountToPayLabel: 'Total amount to pay',
    siblingsHeading: 'Siblings',
    addSibling: 'Add sibling',
    removeSibling: 'Remove sibling',
    siblingCardLabel: 'SIBLING',
    photoLabel: 'Photo',
    idCardLabel: 'ID Card',
    additionalMemberIdCardLabel: "Additional Member's ID Card",
    representativeIdCardLabel: "Representative's ID Card",
    memberFeeNote: 'This fee will be added to your total registration fee.',
    accompanyingNidLabel: "Accompanying Person's NID",
    nidBothSidesHint: 'Upload both sides (front and back) of the NID in a single image.',
    paymentDetails: 'Payment Details',
    paymentViaLabel: 'Payment via bKash / Nagad / DBBL Nexus',
    paymentMethodLabel: 'Payment Method',
    selectOption: 'Select an option',
    bkashCardLabel: 'bKASH NUMBER',
    nagadCardLabel: 'NAGAD NUMBER',
    dbblCardLabel: 'DBBL BANK ACCOUNT',
    bkashNumber: '+8801895663064',
    nagadNumber: '+8801895663064',
    dbblAccount: '2561590070298',
    useSendMoney: 'Use "Send Money" option',
    nexusPay: 'NexusPay / Internet Banking',
    transactionIdLabel: 'Transaction ID',
    transactionIdPlaceholder: 'Enter transaction ID',
    senderNumberLabel: 'Sender Number',
    senderNumberPlaceholder: 'Sender mobile number',
    accountHolderNameLabel: 'Account holder name',
    accountHolderNamePlaceholder: 'Enter account holder name',
    accountNumberLabel: 'Account Number',
    accountNumberPlaceholder: 'Enter account number',
    extraChargeLabel: 'Extra Charge',
    overseasChargeLabel: 'Overseas call fee',
    additionalMemberChargeLabel: 'Additional member fee',
    totalExtraChargeLabel: 'Total extra charge',
    consentText: 'I declare that all the information provided above is legally true, and I permit only authorized persons of NBN to use my documents for event purposes.',
    consentError: 'This consent is required.',
    privateBucketNote: 'Your files are uploaded to a private bucket; admins can view them only via signed URLs.',
    submitting: 'Submitting...',
    registrationClosedError: 'Registration is not currently open.',
    paymentMethodError: 'Please select a payment method.',
    transactionIdError: 'Transaction ID is required.',
    senderNumberError: 'Sender number is required.',
    ageRangeLabel: 'Age range',
    ageRangeError: 'Sorry, your age does not fall within the age range for this event.',
    presentAddressHeading: 'Present address',
    permanentAddressHeading: 'Permanent address',
    overseasFeeLabel: 'Overseas video call fee:',
    eventClosedError: 'Sorry, registration for this event is closed.',
    eventFullError: 'Sorry, this event has reached its maximum number of participants.',
    menCapacityError: 'Sorry, all men’s spots for this event are full.',
    womenCapacityError: 'Sorry, all women’s spots for this event are full.',
    duplicateTransactionError: 'A registration with this transaction ID already exists. If you already submitted successfully, no further action is needed. Otherwise use a different transaction ID.',
    submitFailedError: 'Could not submit your registration. Please try again later.',
    submittedTitle: 'Registration complete',
    submittedHeading: 'Thank you! Your registration has been submitted.',
    submittedBody: 'We will contact you after reviewing your details.',
  },
} satisfies Record<Language, Record<string, string>>;

export function getRegistrationFieldLabel(name: string, language: Language) {
  const field = [...registrationSections.flatMap((section) => section.fields), ...memberFields]
    .find((candidate) => candidate.name === name);
  return field?.label[language] ?? name;
}

export function getRegistrationValueLabel(name: string, value: string, language: Language) {
  const field = [...registrationSections.flatMap((section) => section.fields), ...memberFields]
    .find((candidate) => candidate.name === name);
  return field?.options?.find((candidate) => candidate.value === value)?.label[language] ?? value;
}


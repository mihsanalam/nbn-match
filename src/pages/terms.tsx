import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage } from '@/lib/language';

const copy = {
  bn: {
    eyebrow: 'গুরুত্বপূর্ণ তথ্য',
    title: 'শর্তাবলি',
    intro: 'NBN Match Making Event-এ রেজিস্ট্রেশন ও অংশগ্রহণের আগে অনুগ্রহ করে নিচের শর্তাবলি পড়ে নিন।',
    back: 'হোমে ফিরুন',
    items: [
      ['রেজিস্ট্রেশন ও ফি', 'রেজিস্ট্রেশন ফর্মের কোনো তথ্য আপনার সাথে একেবারেই প্রাসঙ্গিক না হলে আপনি সেটা স্কিপ করতে পারেন। সেটা গ্রহণযোগ্য হলে এবং বাকি সকল তথ্য সঠিক হলে রেজিস্ট্রেশন এপ্রুভ হবে, তবে ইচ্ছাকৃতভাবে ভুয়া বা ভুল তথ্য দিলে রেজিস্ট্রেশন এবং ভবিষ্যতে অংশগ্রহণের সুযোগ বাতিল হবে (ফি অফেরতযোগ্য)।'],
      ['প্রবেশাধিকার', 'কেবল নিবন্ধিত সদস্যগণ প্রবেশ করতে পারবেন। প্রবেশের সময় NID / Passport সাথে আনা বাধ্যতামূলক।'],
      ['অভিভাবকদের অবস্থান', 'অভিভাবকগণ ইভেন্টের মধ্যে ‘প্যারেন্টস কর্নার’-এ অবস্থান করবেন; প্রয়োজনবোধে পাত্র-পাত্রী সেখানে গিয়ে দেখা করতে পারবেন।'],
      ['সতর্কতা', 'ইভেন্ট চলাকালীন অনুমতি ছাড়া কোনো অংশগ্রহণকারীর ছবি, ভিডিও বা স্ক্রিনশট নেওয়া যাবে না। এছাড়াও অনাকাঙ্ক্ষিত আচরণের ক্ষেত্রে কর্তৃপক্ষ ব্যবস্থা নিতে পারবে।'],
      ['তথ্য যাচাই', 'পাত্র-পাত্রীর যাবতীয় তথ্য পরবর্তীতে আবার যাচাই বাছাই করে বিয়ের সিদ্ধান্ত নিবেন।'],
      ['প্রাইভেট তথ্য ও মেয়াদ', 'ইভেন্টের পর সর্বোচ্চ ২ মাস পর্যন্ত অনুমতিসাপেক্ষে প্রাইভেট তথ্য শেয়ার করা যাবে। এরপর সুরক্ষার স্বার্থে সব ডাটা মুছে ফেলা হবে।'],
      ['তারিখ পরিবর্তন', 'জরুরি প্রয়োজনে ইভেন্টের তারিখ পরিবর্তিত হতে পারে।'],
      ['নীতিমালা', 'বিবাহ আল্লাহ্‌ কর্তৃক নির্ধারিত, NBN কেবল একটি যোগাযোগের ক্ষেত্র। তারা কারো ইচ্ছা অন্যের উপর চাপিয়ে দেয় না।'],
    ],
  },
  en: {
    eyebrow: 'Information',
    title: 'Terms & Conditions',
    intro: 'Please read the following terms before registering for or attending the NBN Match Making Event.',
    back: 'Back to home',
    items: [
      ['Registration & Fee', 'You can skip any irrelevant info in the form. If accepted and all info is correct, your registration will be approved. Providing fake or incorrect info intentionally will cancel your registration and future participation (fee is non-refundable).'],
      ['Entry', 'Only registered members are allowed. Bringing an NID / Passport during entry is mandatory.'],
      ['Guardians’ Seating', 'Guardians will stay in the designated ‘Parents Corner’ during the event. Candidates can go and meet them when needed.'],
      ['Caution', 'Taking any participant’s photos, videos, or screenshots without permission during the event is strictly prohibited. The authority holds the right to take action in case of any misbehavior.'],
      ['Verification', 'Please thoroughly verify all information about the partner and make your final decision regarding marriage.'],
      ['Private Info & Duration', 'Private info can be shared with mutual consent for up to 2 months after the event. After that, all data will be deleted for security purposes.'],
      ['Date Change', 'Event dates may change due to unavoidable circumstances.'],
      ['Policy', 'Marriage is destined by Allah, and NBN is merely a medium for connection. We never impose anyone’s will on others.'],
    ],
  },
} satisfies Record<'bn' | 'en', { eyebrow: string; title: string; intro: string; back: string; items: string[][] }>;

export default function TermsPage() {
  const { language } = useLanguage();
  const text = copy[language];

  return (
    <div className="site-shell">
      <SiteHeader />
      <main className="section" style={{ paddingTop: 40 }}>
        <div className="container-wide" style={{ maxWidth: 860 }}>
          <span className="eyebrow">{text.eyebrow}</span>
          <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)', color: '#55263b', margin: '10px 0' }}>{text.title}</h1>
          <p style={{ color: '#75616a', lineHeight: 1.8, margin: 0 }}>{text.intro}</p>
          <ol style={{ listStyle: 'none', margin: '28px 0 0', padding: 0, display: 'grid', gap: 14 }}>
            {text.items.map(([heading, body], index) => (
              <li key={heading} style={{ background: '#fffdfa', border: '1px solid #e8d9c8', borderRadius: 12, padding: '18px 20px' }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
                  <span style={{ color: '#b2335b', fontWeight: 700, fontFamily: 'Cinzel, serif' }}>{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h2 style={{ margin: '0 0 6px', fontSize: '1.05rem', color: '#5b293d' }}>{heading}</h2>
                    <p style={{ margin: 0, color: '#75616a', lineHeight: 1.8 }}>{body}</p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <Link className="button-outline" to="/" style={{ marginTop: 28, display: 'inline-flex' }}>
            <ArrowLeft size={17} /> {text.back}
          </Link>
        </div>
      </main>
    </div>
  );
}

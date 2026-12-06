import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Film, Play, X } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage, type Language } from '@/lib/language';
import { videoEntries, type VideoEntry } from '@/lib/video-data';
import { startLenis, stopLenis } from '@/hooks/use-lenis';

const copy = {
  bn: {
    nav: ['হোম', 'NBN সম্পর্কে', 'যেভাবে কাজ করে', 'ভিডিও'],
    mainNavigation: 'প্রধান নেভিগেশন',
    mobileNavigation: 'মোবাইল নেভিগেশন',
    openMenu: 'মেনু খুলুন',
    closeMenu: 'মেনু বন্ধ করুন',
    register: 'রেজিস্ট্রেশন করুন',
    brand: 'NBN Match Making Event',
    heroTitle: 'জীবনসঙ্গী খুঁজে নিন',
    heroAccent: 'বিশ্বাসের সাথে',
    heroDescription: 'আপনার মূল্যবোধ, পছন্দ ও ভবিষ্যৎ স্বপ্নের সাথে মানানসই জীবনসঙ্গী খুঁজে পাওয়ার যাত্রা শুরু হোক NBN-এর সাথে।',
    beforeRegisterNote: 'আগে নিচের বিষয়গুলো পড়ে নিন, তারপর রেজিস্ট্রেশন করুন।',
    watchVideos: 'ভিডিও দেখুন',
    heroNoteTitle: 'একটি অর্থবহ শুরু',
    heroNote: 'আপনার মতো করেই, আপনার সময়ে।',
    heroAlt: 'বিয়ের সাজে এক দম্পতি একসঙ্গে দাঁড়িয়ে আছেন',
    aboutEyebrow: 'আমাদের গল্প ও অভিজ্ঞতা',
    aboutTitle: 'পরিচিতির সহজ গল্প থেকে জীবনের নতুন শুরু',
    aboutP1: 'একটি সঠিক সম্পর্ক তৈরির পথটা সবসময় সহজ হয় না—এই সত্যাটি থেকেই আমাদের যাত্রার শুরু। দীর্ঘদিনের গবেষণা ও পর্যবেক্ষণ থেকে আমরা দেখেছি, বর্তমানে একটি উপযুক্ত জীবনসঙ্গী খোঁজার ক্ষেত্রে সবচেয়ে বড় বাধা হয়ে দাঁড়ায় নিরাপদ পরিবেশ, সঠিক বোঝাপড়া এবং প্রয়োজনীয় প্রাইভেসি বা গোপনীয়তার অভাব।',
    aboutP2: 'আমরা কোনো পুরোনো বা গতানুগতিক ঘটক সংস্থা নই। আধুনিক সময়ের চাহিদা এবং বাস্তবতাকে গভীরভাবে বিশ্লেষণ করেই NBN Matchmaking Event-এর ধারণাটি সাজানো হয়েছে।',
    aboutNote: 'আমরা ফলের নিশ্চয়তা দিয়ে কাউকে বিভ্রান্ত করি না; তবে একটি সুন্দর ও সফল সম্পর্কের সুতসূচনা করার জন্য সেরা পরিবেশটা তৈরি করে দিতে আমরা বদ্ধপরিকর।',
    aboutWhyTitle: 'কেন আমরা ব্যতিক্রম?',
    aboutWhy: [
      ['গবেষণানির্ভর উদ্যোগ', 'আমাদের এই ইভেন্ট কোনো হঠাৎ নেওয়া সিদ্ধান্ত নয়। কোন পদ্ধতিতে দুজন মানুষ কোনো দ্বিধা ছাড়া খোলামেলা কথা বলতে পারেন, সেই মনস্তাত্ত্বিক ও পারিপার্শ্বিক বিষয়গুলো গভীরভাবে রিসার্চ করে এই প্ল্যাটফর্ম তৈরি করা হয়েছে।'],
      ['সরাসরি ও নিরাপদ যোগাযোগ', 'ছবি বা ফাইলের ফ্রেমে বন্দি না থেকে, যাতে নিরাপদে সামনাসামনি বসে নিজেদের পছন্দ, মূল্যবোধ ও ভবিষ্যতের পরিকল্পনা নিয়ে আলোচনা করা যায়—আমরা সেটাই নিশ্চিত করি।'],
      ['গোপনীয়তার সর্বোচ্চ অগ্রাধিকার', 'প্রতিটি মানুষের ব্যক্তিগত তথ্যের সুরক্ষা দেওয়া এবং সম্মানজনক পরিবেশ বজায় রাখাই আমাদের আয়োজনের মূল নীতি।'],
    ],
    aboutExpTitle: 'আমাদের অভিজ্ঞতা যা বলে',
    aboutExpIntro: 'আমরা এখনো শত শত সফল বিয়ের গল্প দাবি করি না, কারণ আমরা বিশ্বাস করি সততাই সম্পর্কের প্রথম শর্ত। তবে আমাদের রয়েছে—',
    aboutExp: [
      'সম্পর্ক তৈরি ও মনস্তাত্ত্বিক চাহিদার ওপর দীর্ঘ পার্সোনাল রিসার্চ।',
      'একটি ইতিবাচক ও সম্মানজনক পরিবেশ তৈরির প্রস্তুতি।',
      'পারিবারিক সংস্কৃতি ও আধুনিক চিন্তাভাবনার একটি সুন্দর মেলবন্ধন ঘটানোর স্পিরিট।',
    ],
    promoAlt: 'NBN-এর বাংলা প্রচারচিত্রে জীবনসঙ্গী খোঁজার আহ্বান',
    stepsEyebrow: 'সহজ চারটি ধাপ',
    stepsTitle: 'পরিচয় থেকে সম্ভাবনার পথে',
    stepsDescription: 'প্রতিটি ধাপে নিজের সিদ্ধান্ত নিজে নিন। পরবর্তী পদক্ষেপ সবসময় আপনার সম্মতি ও স্বাচ্ছন্দ্যের উপর নির্ভরশীল।',
    steps: [
      ['রেজিস্ট্রেশন ও প্রোফাইল তৈরি', 'আপনার সঠিক তথ্য দিয়ে ইভেন্টে রেজিস্টার করুন এবং নিজের একটি সুন্দর প্রোফাইল তৈরি করে যাত্রা শুরু করুন।'],
      ['প্রোফাইল দেখুন ও পছন্দ করুন', 'সরাসরি একে অপরের প্রোফাইলগুলো দেখুন। ইভেন্টে কাউকে পছন্দ হলে এবং একটু কথা বলতে ইচ্ছে করলে তাকে রিকোয়েস্ট পাঠান।'],
      ['সামনাসামনি পরিচিত হোন', 'পারস্পরিক সম্মতিতে এক সাথে বসে কিছুটা সময় কাটান, একে অপরকে জানুন এবং নিজেদের বোঝাপড়াটা ঝালাই করে নিন।'],
      ['পারিবারিক পথচলা শুরু', 'দুজনে যদি একমত হন, তবে পরিবারের বড়দের সাথে নিয়ে সুন্দর একটি আলোচনার মাধ্যমে সম্পর্কটাকে বিয়ের দিকে এগিয়ে নিয়ে যান।'],
    ],
    videosEyebrow: 'ভিডিও ও অভিজ্ঞতা',
    videosTitle: 'আমাদের গল্প, আমাদের অভিজ্ঞতা',
    videosDescription: 'জানুন মানুষের অভিজ্ঞতা এবং দেখুন NBN-এর বিভিন্ন মুহূর্ত।',
    videosPendingTitle: 'কোনো ভিডিও যুক্ত করা হয়নি',
    videosPending: 'নতুন ভিডিও এখানে দেখা যাবে।',
    videoDialogClose: 'বন্ধ করুন',
    videoNotAdded: 'ভিডিও এখনো যুক্ত করা হয়নি',
    videoDialogDescription: 'এই ভিডিওটি এখনো যুক্ত করা হয়নি।',
    okay: 'ঠিক আছে',
    videoInfoLabel: 'ভিডিও তথ্য খুলুন',
    ctaEyebrow: 'আপনার যাত্রা',
    ctaTitle: 'নিজের পরিচয় দিয়ে শুরু করুন',
    ctaDescription: 'রেজিস্ট্রেশন ফর্মটি দেখে আপনার প্রোফাইলের তথ্য সাজিয়ে নিন।',
    viewForm: 'ফর্মটি দেখুন',
    privateDetailsCta: 'ব্যক্তিগত তথ্য চাইতে এখানে ক্লিক করুন',
    privateDialogTitle: 'ব্যক্তিগত তথ্যের অনুরোধ',
    privateDialogText: 'Your application will be accepted if you have attended an NBN Event within the last 2 months and had an official meeting with the other candidate.',
    privateDialogContinue: 'ফর্মে যান',
    privateDialogCancel: 'বন্ধ করুন',
    faqEyebrow: 'সাধারণ জিজ্ঞাসা',
    faqTitle: 'জানার আগে জেনে নিন',
    faqDescription: 'রেজিস্ট্রেশন ও ইভেন্ট সম্পর্কে পাঠকদের সাধারণ জিজ্ঞাসার উত্তর।',
    faqs: [
      ['দেশের বাইরে থেকে কি অংশ নেওয়া যাবে?', 'জি, ইভেন্ট চলাকালীন অনলাইন ভিডিও কলের মাধ্যমে মিটিং করতে পারবেন।'],
      ['রেজিস্ট্রেশনের সময় Representative ও Additional Member কখন সিলেক্ট করতে হবে?', 'Representative: দেশের বাইরে থেকে অংশ নিয়ে নিজের পরিবর্তে অন্য কাউকে প্রতিনিধি হিসেবে পাঠাতে চাইলে (বাধ্যতামূলক নয়)। Additional Member: সরাসরি ইভেন্টে নিজের সাথে কাউকে আনতে চাইলে।'],
      ['ইভেন্ট কোথায় অনুষ্ঠিত হবে?', 'ঢাকাতে অনুষ্ঠিত হবে। ভেন্যুর ঠিকানা ইভেন্টের ৩-৪ দিন আগে জানিয়ে দেওয়া হবে।'],
      ['অমুসলিমরা কি অংশ নিতে পারবেন?', 'দুঃখিত, NBN আপাতত শুধু মুসলিমদের নিয়ে কাজ করছে। ভবিষ্যতে অন্যান্য ধর্মাবলম্বীদের নিয়ে আয়োজনের পরিকল্পনা রয়েছে।'],
      ['সাথে কাউকে কি নিয়ে আসা যাবে?', 'জি, নির্ধারিত ফর্ম পূরণ ও ফি প্রদান করে সর্বোচ্চ একজন অভিভাবক আনতে পারবেন (মা-বাবা ছাড়া অন্য কেউ হলে বয়স ৫০+ হতে হবে)।'],
      ['রেজিস্ট্রেশন এপ্রুভ না হলে কি টাকা ফেরত পাওয়া যাবে?', 'জি, ২ কর্মদিবসের মধ্যে টাকা ফেরত দেওয়া হবে।'],
      ['কিছু ডাটা প্রাইভেট রাখা হয়েছে কেন?', 'ইভেন্টের আগে প্রাইভেট ছাড়া ডাটাগুলো পাত্র/পাত্রীর কাছে প্রোফাইল হিসেবে শেয়ার করা হয় এবং পরবর্তীতে বিয়ের কথা এগিয়ে গেলে রিকোয়েস্ট ও অনুমতিসাপেক্ষে প্রাইভেট ডাটা একে অন্যের কাছে শেয়ার করা হয়।'],
    ],
    footerDescription: 'বিশ্বাস, মূল্যবোধ ও পারস্পরিক বোঝাপড়ার ভিত্তিতে জীবনসঙ্গী খোঁজার একটি যত্নশীল যাত্রা।',
    footerExplore: 'পাতা ঘুরে দেখুন',
    footerInformation: 'গুরুত্বপূর্ণ তথ্য',
    footerPrivacy: 'গোপনীয়তা নীতি',
    footerTerms: 'শর্তাবলি',
    footerContact: 'যোগাযোগ',
    footerEmail: 'nbnmatchmakingevent@gmail.com',
    footerPhone: '+8801895663064',
    footerCopyright: 'সকল অধিকার সংরক্ষিত।',
    footerNavLabel: 'ফুটার নেভিগেশন',
  },
  en: {
    nav: ['Home', 'About NBN', 'How it works', 'Videos'],
    mainNavigation: 'Main navigation',
    mobileNavigation: 'Mobile navigation',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
    register: 'Register now',
    brand: 'NBN Match Making Event',
    heroTitle: 'Find a life partner',
    heroAccent: 'with confidence',
    heroDescription: 'Begin your journey to find a life partner who aligns with your values, preferences, and hopes for the future—with NBN.',
    beforeRegisterNote: 'Please read the details below before registering.',
    watchVideos: 'Watch videos',
    heroNoteTitle: 'A meaningful beginning',
    heroNote: 'At your pace, in your own way.',
    heroAlt: 'A couple dressed for their wedding standing together',
    aboutEyebrow: 'Our Story & Experience',
    aboutTitle: 'A Simple Story of Getting to Know Each Other to a New Beginning',
    aboutP1: 'Finding the right life partner is not always easy—and that very truth is where our journey began. From our long-term personal research and observations, we noticed that the biggest obstacles in finding a suitable partner today are the lack of a safe environment, proper understanding, and essential privacy.',
    aboutP2: 'We are not a traditional or old-school matchmaking service. The idea of the NBN Matchmaking Event was crafted by deeply analyzing modern needs and real-life dynamics.',
    aboutNote: 'We do not confuse anyone by guaranteeing outcomes; rather, we are dedicated to creating the best possible environment to give a beautiful relationship its right start.',
    aboutWhyTitle: 'Why Are We Different?',
    aboutWhy: [
      ['Research-Backed Initiative', 'This event is not a sudden decision. We designed this platform after deeply researching the psychological and environmental factors that help two people talk openly without any hesitation.'],
      ['Direct & Safe Connection', 'Instead of being restricted to photos or profiles, we ensure a safe space where you can sit face-to-face and discuss your preferences, values, and future plans directly.'],
      ['Maximum Priority to Privacy', 'Protecting every individual’s personal information and maintaining a respectful environment is the core principle of our organization.'],
    ],
    aboutExpTitle: 'What Our Experience Says',
    aboutExpIntro: 'We do not claim hundreds of successful marriage stories yet, because we believe honesty is the very first condition of any relationship. However, what we do have is—',
    aboutExp: [
      'Extensive personal research on relationship building and psychological needs.',
      'Complete preparation to create a positive and respectful environment.',
      'A strong commitment to beautifully blend family culture with modern mindsets.',
    ],
    promoAlt: 'NBN Bengali promotional artwork inviting people to find a life partner',
    stepsEyebrow: 'Four simple steps',
    stepsTitle: 'From introduction to possibility',
    stepsDescription: 'Make your own choices at every step. What happens next should always depend on your consent and comfort.',
    steps: [
      ['Registration & Profile Creation', 'Register for the event with your accurate info and start the journey by creating a nice profile.'],
      ['Browse & Send Request', 'Check out each other\'s profiles directly. If you like someone and feel like talking during the event, send them a request.'],
      ['Meet & Get to Know Each Other', 'Sit together with mutual consent, spend some time, get to know each other, and figure out the understanding.'],
      ['Start the Family Journey', 'If both of you agree, take the relationship forward toward marriage through a nice discussion with elders.'],
    ],
    videosEyebrow: 'Videos and experiences',
    videosTitle: 'Our stories, our experiences',
    videosDescription: 'Learn about people’s experiences and see moments from NBN.',
    videosPendingTitle: 'No videos have been added yet',
    videosPending: 'New videos will appear here.',
    videoDialogClose: 'Close',
    videoNotAdded: 'Video not added yet',
    videoDialogDescription: 'This video has not been added yet.',
    okay: 'Okay',
    videoInfoLabel: 'Open video details',
    ctaEyebrow: 'Your journey',
    ctaTitle: 'Start with your introduction',
    ctaDescription: 'Review the registration form and organize your profile information.',
    viewForm: 'View the form',
    privateDetailsCta: 'Ask for private details',
    privateDialogTitle: 'Request private details',
    privateDialogText: 'Your application will be accepted if you have attended an NBN Event within the last 2 months and had an official meeting with the other candidate.',
    privateDialogContinue: 'Continue to form',
    privateDialogCancel: 'Close',
    faqEyebrow: 'Frequently asked questions',
    faqTitle: 'A few things to know',
    faqDescription: 'Answers to common questions about registration and the event.',
    faqs: [
      ['Can I participate from abroad?', 'Yes, you can attend and have meetings via online video calls during the event.'],
      ['When should I select "Representative" and "Additional Member" during registration?', 'Representative: If you are participating from abroad and want to send someone as your representative instead of attending yourself (optional). Additional Member: If you want to bring someone along with you directly to the event.'],
      ['Where will the event be held?', 'It will be held in Dhaka. The venue address will be provided 3-4 days before the event.'],
      ['Can non-Muslims participate?', 'Sorry, NBN currently works exclusively with Muslims. However, we plan to organize events for other religious communities in the future.'],
      ['Can I bring someone with me?', 'Yes, by filling out the designated form and paying the fee, you can bring at most one guardian (if someone other than parents, their age must be 50+).'],
      ['Will I get a refund if my registration is not approved?', 'Yes, you will receive a refund within 2 working days.'],
      ['Why are some data kept private?', 'Before the event, non-private data is shared as profiles between candidates. Later, if marriage talks progress, private data is shared upon request and mutual consent.'],
    ],
    footerDescription: 'A thoughtful journey to finding a life partner, grounded in trust, values, and mutual understanding.',
    footerExplore: 'Explore',
    footerInformation: 'Information',
    footerPrivacy: 'Privacy policy',
    footerTerms: 'Terms',
    footerContact: 'Contact',
    footerEmail: 'nbnmatchmakingevent@gmail.com',
    footerPhone: '+8801895663064',
    footerCopyright: 'All rights reserved.',
    footerNavLabel: 'Footer navigation',
  },
} satisfies Record<Language, Record<string, unknown>>;

function VideoDialog({ entry, onClose }: { entry: VideoEntry | null; onClose: () => void }) {
  const { language } = useLanguage();
  const text = copy[language];
  useEffect(() => {
    if (!entry) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    stopLenis(); // pause smooth scroll while the dialog is open
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      startLenis();
    };
  }, [entry, onClose]);
  if (!entry) return null;
  return <div className="video-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="video-dialog" role="dialog" aria-modal="true" aria-labelledby="video-dialog-title">
      <button className="dialog-close" aria-label={text.videoDialogClose} onClick={onClose} data-testid="button-close-video"><X /></button>
      <span className="eyebrow">{entry.category}</span>
      <h2 id="video-dialog-title">{entry.title}</h2>
      <div style={{ padding: 26, background: '#f5e8e8', borderRadius: 12, textAlign: 'center', color: '#82536a', margin: '18px 0' }}>
        <Play size={27} style={{ margin: '0 auto 12px' }} />
        <strong style={{ display: 'block' }}>{text.videoNotAdded}</strong>
      </div>
      <p>{entry.description} {text.videoDialogDescription}</p>
      <button className="button-outline" onClick={onClose} data-testid="button-dismiss-video">{text.okay}</button>
    </section>
  </div>;
}

function VideoGallery() {
  const [selected, setSelected] = useState<VideoEntry | null>(null);
  const { language } = useLanguage();
  const text = copy[language];
  return <>
    {videoEntries.length > 0 ? <div className="video-grid">
      {videoEntries.map((entry) => entry.embedUrl
        ? <article className="video-card video-card-embed" key={entry.id} data-testid={`video-${entry.id}`}>
            <div className="video-embed">
              <iframe src={entry.embedUrl} title={entry.title} loading="lazy" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
            </div>
            <div className="video-card-content"><small>{entry.category}</small><h3>{entry.title}</h3><p>{entry.description}</p></div>
          </article>
        : <button className="video-card" key={entry.id} onClick={() => setSelected(entry)} data-testid={`button-video-${entry.id}`} aria-label={`${entry.title} — ভিডিও তথ্য খুলুন`}>
            <div className="video-thumb"><span className="play-mark"><Play size={20} fill="currentColor" /></span></div>
            <div className="video-card-content"><small>{entry.category}</small><h3>{entry.title}</h3><p>{entry.description}</p></div>
          </button>)}
    </div> : <div className="video-empty-state" role="status" data-testid="status-videos-pending">
      <span className="video-empty-icon" aria-hidden="true"><Film size={23} /></span>
      <div><strong>{text.videosPendingTitle}</strong><p>{text.videosPending}</p></div>
    </div>}
    <VideoDialog entry={selected} onClose={() => setSelected(null)} />
  </>;
}

function PrivateDetailsDialog({ open, onClose, onContinue, text }: {
  open: boolean;
  onClose: () => void;
  onContinue: () => void;
  text: Record<string, string>;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    stopLenis();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      startLenis();
    };
  }, [open, onClose]);

  if (!open) return null;

  return <div className="video-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="video-dialog" role="dialog" aria-modal="true" aria-labelledby="private-details-dialog-title">
      <button className="dialog-close" aria-label={text.privateDialogCancel} onClick={onClose}><X /></button>
      <span className="eyebrow">NBN Match Making Event</span>
      <h2 id="private-details-dialog-title">{text.privateDialogTitle}</h2>
      <p style={{ lineHeight: 1.7 }}>{text.privateDialogText}</p>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
        <button className="button-primary" type="button" onClick={onContinue} data-testid="button-private-details-continue">{text.privateDialogContinue}</button>
        <button className="button-outline" type="button" onClick={onClose} data-testid="button-private-details-cancel">{text.privateDialogCancel}</button>
      </div>
    </section>
  </div>;
}

function FAQ() {
  const [open, setOpen] = useState<number | null>(0);
  const { language } = useLanguage();
  const text = copy[language];
  return <div className="faq-list">{text.faqs.map(([question, answer], i) => <article key={question} className="faq-item">
    <button className="faq-question" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)} data-testid={`button-faq-${i}`}>
      {question}<span aria-hidden="true">{open === i ? '−' : '+'}</span>
    </button>{open === i && <div className="faq-answer" data-testid={`text-faq-answer-${i}`}>{answer}</div>}
  </article>)}</div>;
}

function Footer() {
  const { language } = useLanguage();
  const text = copy[language];
  return <footer className="site-footer"><div className="container-wide">
    <div className="footer-grid">
      <div className="footer-brand">
      <img src="/images/nbn-logo.jpeg" alt="NBN Match Making Event লোগো" draggable={false} loading="lazy" />
      <p>{text.footerDescription}</p>
    </div>
      <nav className="footer-links" aria-label={text.footerNavLabel}>
        <h3>{text.footerExplore}</h3>
        <a href="#about">{text.nav[1]}</a>
        <a href="#how-it-works">{text.nav[2]}</a>
        <a href="#stories">{text.nav[3]}</a>
        <Link to="/register">{text.register}</Link>
      </nav>
      <div className="footer-information">
        <h3>{text.footerInformation}</h3>
        <p>{text.footerPrivacy}</p>
        <p><Link to="/terms">{text.footerTerms}</Link></p>
        <h3>{text.footerContact}</h3>
        <p><a href={`mailto:${text.footerEmail}`}>{text.footerEmail}</a></p>
        <p><a href={`tel:${text.footerPhone}`}>{text.footerPhone}</a></p>
      </div>
    </div>
    <div className="footer-bottom">
      <span>© {new Date().getFullYear()} NBN Match Making Event.</span>
      <span>{text.footerCopyright}</span>
    </div>
  </div></footer>;
}

export default function HomePage() {
  const { language } = useLanguage();
  const text = copy[language];
  const navigate = useNavigate();
  const [privateDialogOpen, setPrivateDialogOpen] = useState(false);
  useEffect(() => {
    document.title = language === 'bn'
      ? 'NBN Match Making Event | বিশ্বাসের সাথে জীবনসঙ্গী খুঁজুন'
      : 'NBN Match Making Event | Find a life partner with confidence';
    let description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!description) { description = document.createElement('meta'); description.name = 'description'; document.head.appendChild(description); }
    description.content = language === 'bn'
      ? 'মূল্যবোধ, পছন্দ ও ভবিষ্যৎ ভাবনার সাথে মানানসই জীবনসঙ্গী খোঁজার যাত্রা শুরু হোক NBN Match Making Event-এর সাথে।'
      : 'Begin your journey to find a life partner who aligns with your values, preferences, and hopes for the future with NBN Match Making Event.';
  }, [language]);
  return <div className="site-shell">
    <SiteHeader />
    <main>
      <section className="hero" id="home"><div className="container-wide hero-grid">
        <div className="hero-copy">
          <span className="eyebrow">{text.brand}</span>
          <h1>{text.heroTitle} <span style={{ color: '#b6305d' }}>{text.heroAccent}</span></h1>
          <p>{text.heroDescription}</p>
          <p style={{ margin: '16px 0 0', color: '#8d2148', fontWeight: 600, fontSize: '0.9rem' }} data-testid="text-before-register">
            {text.beforeRegisterNote}
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 18 }}>
            <Link className="button-primary" to="/register" data-testid="link-register-hero">{text.register} <ArrowRight size={17} /></Link>
            <a className="button-outline" href="#stories" data-testid="link-watch-stories"><Play size={15} /> {text.watchVideos}</a>
          </div>
        </div>
        <div className="hero-visual"><img className="hero-photo" src="/images/nbn-promo.jpg" alt={text.promoAlt} style={{ objectFit: 'contain', background: '#fff' }} draggable={false} fetchPriority="high" />
          <div className="hero-note"><strong>{text.heroNoteTitle}</strong>{text.heroNote}</div>
        </div>
      </div></section>
      <section className="section" id="about"><div className="container-wide">
        <div className="about-grid">
          <div className="about-photo-wrap"><img className="about-photo" src="/images/nbn-logo.jpeg" alt={text.brand} style={{ objectFit: 'contain', background: '#fff' }} draggable={false} loading="lazy" /></div>
          <div className="about-copy"><span className="eyebrow">{text.aboutEyebrow}</span><h2 style={{ fontSize: 'clamp(2rem,3.4vw,3rem)', lineHeight: 1.3, color: '#542237' }}>{text.aboutTitle}</h2>
            <p>{text.aboutP1}</p>
            <p>{text.aboutP2}</p>
            <div className="note-strip">{text.aboutNote}</div>
          </div>
        </div>
        <div className="about-details">
          <div className="about-detail-col">
            <h3>{text.aboutWhyTitle}</h3>
            <ul>
              {text.aboutWhy.map(([title, description]) => <li key={title}><strong>{title}:</strong> {description}</li>)}
            </ul>
          </div>
          <div className="about-detail-col">
            <h3>{text.aboutExpTitle}</h3>
            <p>{text.aboutExpIntro}</p>
            <ul>
              {text.aboutExp.map(item => <li key={item}>{item}</li>)}
            </ul>
          </div>
        </div>
      </div></section>
      <section className="section" id="how-it-works" style={{ background: '#fffaf7' }}><div className="container-wide">
        <div className="section-heading"><span className="eyebrow">{text.stepsEyebrow}</span><h2>{text.stepsTitle}</h2><p>{text.stepsDescription}</p></div>
        <div className="steps-grid">{text.steps.map(([title,description], index) => <article key={title} className="step-item"><span className="step-num">0{index + 1}</span><h3>{title}</h3><p>{description}</p></article>)}</div>
      </div></section>
      <section className="section video-section" id="stories"><div className="container-wide">
        <div className="section-heading"><span className="eyebrow">{text.videosEyebrow}</span><h2>{text.videosTitle}</h2><p>{text.videosDescription}</p></div>
        <VideoGallery />
      </div></section>
      <section className="section"><div className="container-wide"><div className="cta-band">
        <div><span className="eyebrow">{text.ctaEyebrow}</span><h2>{text.ctaTitle}</h2><p>{text.ctaDescription}</p></div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Link className="button-primary" to="/register" data-testid="link-register-cta">{text.viewForm} <ArrowRight size={17} /></Link>
          <button className="button-outline" type="button" onClick={() => setPrivateDialogOpen(true)} data-testid="button-ask-private-details">{text.privateDetailsCta}</button>
        </div>
      </div></div></section>
      <section className="section" id="faq" style={{ paddingTop: 45 }}><div className="container-wide">
        <div className="section-heading faq-heading"><span className="eyebrow">{text.faqEyebrow}</span><h2>{text.faqTitle}</h2><p>{text.faqDescription}</p></div><FAQ />
      </div></section>
    </main>
    <Footer />
    <PrivateDetailsDialog
      open={privateDialogOpen}
      onClose={() => setPrivateDialogOpen(false)}
      onContinue={() => { setPrivateDialogOpen(false); navigate('/request-private-details'); }}
      text={text as unknown as Record<string, string>}
    />
  </div>;
}

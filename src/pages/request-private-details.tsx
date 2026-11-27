import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage } from '@/lib/language';

export default function RequestPrivateDetailsPage() {
  const { language } = useLanguage();
  const copy = language === 'bn'
    ? {
        title: 'ব্যক্তিগত তথ্যের অনুরোধ',
        description: 'এই সুবিধাটি শিগগিরই যুক্ত করা হবে।',
        back: 'হোমে ফিরুন',
      }
    : {
        title: 'Request private details',
        description: 'This feature will be available soon.',
        back: 'Back to home',
      };

  return (
    <div className="form-page">
      <SiteHeader />
      <main className="container-wide" style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', padding: '48px 20px' }}>
        <section style={{ maxWidth: 560, textAlign: 'center', background: '#fffdfa', border: '1px solid #e8d9c8', borderRadius: 16, padding: '48px 28px' }}>
          <h1 style={{ color: '#55263b', marginTop: 0 }}>{copy.title}</h1>
          <p style={{ color: '#75616a', marginBottom: 24 }}>{copy.description}</p>
          <Link className="button-outline" to="/">
            <ArrowLeft size={17} /> {copy.back}
          </Link>
        </section>
      </main>
    </div>
  );
}

import { Outlet } from 'react-router-dom';
import Navigation from './Navigation';
import Footer from './Footer';
import StickyCTA from './StickyCTA';
import PromoBar from '@/components/public/PromoBar';

export default function PublicLayout() {
  return (
    <div className="min-h-screen flex flex-col">
      <PromoBar />
      <Navigation />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <StickyCTA />
    </div>
  );
}

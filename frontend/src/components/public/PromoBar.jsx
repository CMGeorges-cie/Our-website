import { Link } from 'react-router-dom';
import { useSiteSettings } from '@/lib/publicData';

export default function PromoBar() {
  const settings = useSiteSettings();
  const promo = settings?.promo;
  if (!promo?.enabled || !(promo.text || '').trim()) return null;
  const inner = (
    <span className="inline-flex items-center gap-2">
      <span>{promo.text}</span>
      {promo.link ? <span className="underline underline-offset-2 font-bold">En profiter</span> : null}
    </span>
  );
  const cls = 'block bg-[#d4af37] text-[#1a365d] text-center text-sm font-semibold px-4 py-2.5';
  if (promo.link) {
    return promo.link.startsWith('/')
      ? <Link to={promo.link} className={cls} data-testid="promo-bar">{inner}</Link>
      : <a href={promo.link} className={cls} data-testid="promo-bar">{inner}</a>;
  }
  return <div className={cls} data-testid="promo-bar">{inner}</div>;
}

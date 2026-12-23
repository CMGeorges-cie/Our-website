import { CatalogPriceList } from '@/components/public/CatalogPricing';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Sofa, 
  Truck, 
  Wrench, 
  Shield, 
  ArrowRight, 
  CheckCircle,
  Clock,
  DollarSign,
  Tv
} from 'lucide-react';

const steps = [
  {
    icon: DollarSign,
    title: 'Achetez votre mobilier',
    description: 'Chez IKEA, JYSK, Structube ou ailleurs. Ou laissez-nous vous le fournir à prix compétitif.'
  },
  {
    icon: Truck,
    title: 'On livre chez vous',
    description: 'Livraison incluse dans la région de Montréal et Rive-Sud.'
  },
  {
    icon: Wrench,
    title: 'Assemblage pro',
    description: 'Installation experte avec ancrage mural sécuritaire si requis.'
  }
];


const faqs = [
  {
    q: 'Quelles marques assemblez-vous?',
    a: 'Nous assemblons toutes les grandes marques: IKEA, JYSK, Structube, Wayfair, et plus encore.'
  },
  {
    q: 'L\'ancrage mural est-il obligatoire?',
    a: 'Non, mais nous le recommandons fortement pour les commodes, étagères et garde-robes, surtout si vous avez des enfants.'
  },
  {
    q: 'Pouvez-vous fournir les meubles?',
    a: 'Oui! Nous pouvons acheter et livrer vos meubles à prix compétitif. Demandez une soumission pour voir nos prix vs le marché.'
  },
  {
    q: 'Quelle est votre garantie?',
    a: 'Nous garantissons notre travail. Si quelque chose n\'est pas correct, nous revenons gratuitement pour corriger.'
  }
];

export default function MobilierPage() {
  return (
    <div className="min-h-screen" data-testid="mobilier-page">
      {/* Hero */}
      <section className="relative min-h-[500px] flex items-center">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ 
            backgroundImage: 'url(https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=1280&q=75)'
          }}
        />
        <div className="absolute inset-0 bg-[#1a365d]/90" />
        <div className="container-main relative z-10 py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 px-4 py-2 bg-[#E07A5F] text-white text-sm font-semibold rounded-full mb-6">
              <Sofa className="h-4 w-4" />
              NOUVEAU SERVICE
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold text-white mb-6 font-['Outfit']">
              Fourniture & Installation 
              <span className="text-[#d4af37]"> Mobilier</span>
            </h1>
            <p className="text-lg text-white/80 mb-8">
              Service clé en main: nous achetons, livrons, assemblons et installons 
              votre mobilier en toute sécurité. Prix transparents et compétitifs.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Link to="/soumission">
                <Button className="btn-accent w-full sm:w-auto" size="lg">
                  Soumission gratuite
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Process Steps */}
      <section className="section-spacing bg-white" data-testid="process-section">
        <div className="container-main">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-[#1a365d] mb-4 font-['Outfit']">
              Comment ça marche?
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Un processus simple en 3 étapes pour votre tranquillité d'esprit.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              return (
                <Card key={idx} className="text-center p-8 hover-lift" data-testid={`step-${idx}`}>
                  <div className="w-16 h-16 rounded-full bg-[#E07A5F]/10 flex items-center justify-center mx-auto mb-6">
                    <Icon className="h-8 w-8 text-[#E07A5F]" />
                  </div>
                  <span className="text-5xl font-bold text-[#1a365d]/10 font-['Outfit']">
                    {idx + 1}
                  </span>
                  <h3 className="text-xl font-semibold text-[#1a365d] mb-3 font-['Outfit'] -mt-4">
                    {step.title}
                  </h3>
                  <p className="text-gray-600">
                    {step.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* TV au mur — même visite, même service */}
      <section className="section-spacing bg-white" data-testid="tv-section">
        <div className="container-main">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center max-w-5xl mx-auto">
            <img
              src="/portfolio/projet_tv_murale_img_5520.jpg"
              alt="Téléviseur installé au mur par Déco Touché"
              loading="lazy"
              className="w-full h-72 object-cover rounded-2xl shadow-lg"
            />
            <div>
              <div className="w-12 h-12 rounded-lg bg-[#d4af37]/15 flex items-center justify-center mb-4">
                <Tv className="h-6 w-6 text-[#d4af37]" />
              </div>
              <h2 className="text-3xl font-bold text-[#1a365d] mb-4 font-['Outfit']">
                Ta TV aussi, au mur — dans le même service
              </h2>
              <p className="text-gray-600 mb-4">
                Pas besoin d'un service séparé : poser une TV au mur, c'est de l'installation,
                comme tes meubles et tes tablettes. On fixe le support dans les montants, on met
                la TV au niveau, on installe la barre de son — et on branche le tout dans la prise.
              </p>
              <ul className="space-y-2 text-gray-600">
                <li className="flex gap-2"><CheckCircle className="h-5 w-5 text-[#d4af37] flex-shrink-0" /> Support mural : le tien ou fourni par nous</li>
                <li className="flex gap-2"><CheckCircle className="h-5 w-5 text-[#d4af37] flex-shrink-0" /> Pose au niveau, ancrage dans les montants</li>
                <li className="flex gap-2"><CheckCircle className="h-5 w-5 text-[#d4af37] flex-shrink-0" /> Combinable avec tes meubles dans la même visite</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Table */}
      <section className="section-spacing bg-[#F8FAFC]" data-testid="pricing-section">
        <div className="container-main">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-[#1a365d] mb-4 font-['Outfit']">
              Tarifs indicatifs
            </h2>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Prix transparents. La soumission finale dépend de la complexité et des options choisies.
            </p>
          </div>

          <CatalogPriceList categories={['furniture']} />
          <p className="text-sm text-center text-gray-600 mt-4 max-w-3xl mx-auto">
            <strong>Note :</strong> Livraison incluse à Montréal et Rive-Sud. Frais d'urgence (+20 %) si service requis en moins de 48 h.
          </p>
        </div>
      </section>

      {/* Why Choose Us */}
      <section className="section-spacing bg-[#1a365d]" data-testid="benefits-section">
        <div className="container-main">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl font-bold text-white mb-8 font-['Outfit']">
                Pourquoi choisir notre service mobilier?
              </h2>
              <div className="space-y-6">
                {[
                  { icon: Shield, title: 'Ancrage sécuritaire', desc: 'Protection anti-basculement pour vos enfants.' },
                  { icon: Clock, title: 'Service rapide', desc: 'Disponibilité dans les 48-72h, ou service urgent disponible.' },
                  { icon: DollarSign, title: 'Prix compétitifs', desc: 'Comparatif prix marché fourni sur chaque soumission.' },
                  { icon: CheckCircle, title: 'Garantie travail', desc: 'Si ce n\'est pas parfait, on revient corriger gratuitement.' }
                ].map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <div key={idx} className="flex gap-4">
                      <div className="w-12 h-12 rounded-lg bg-[#E07A5F] flex items-center justify-center flex-shrink-0">
                        <Icon className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-white mb-1">{item.title}</h3>
                        <p className="text-white/70 text-sm">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <img 
                src="https://images.unsplash.com/photo-1770657986086-c1f20eef30ff?crop=entropy&cs=srgb&fm=jpg&q=85&w=800"
                alt="Assemblage professionnel"
                className="rounded-2xl shadow-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section-spacing bg-white" data-testid="faq-section">
        <div className="container-main max-w-3xl">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold text-[#1a365d] mb-4 font-['Outfit']">
              Questions fréquentes
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <Card key={idx} className="p-6" data-testid={`faq-${idx}`}>
                <h3 className="font-semibold text-[#1a365d] mb-2">{faq.q}</h3>
                <p className="text-gray-600 text-sm">{faq.a}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-[#E07A5F]">
        <div className="container-main text-center">
          <h2 className="text-3xl font-bold text-white mb-4 font-['Outfit']">
            Prêt à commander?
          </h2>
          <p className="text-white/90 mb-8 max-w-xl mx-auto">
            Obtenez une soumission gratuite incluant le comparatif prix marché vs Déco Touché.
          </p>
          <Link to="/soumission">
            <Button size="lg" className="bg-white text-[#E07A5F] hover:bg-white/90">
              Demander une soumission
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

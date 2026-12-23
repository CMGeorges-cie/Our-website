import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Hammer, Wrench, Sofa, ArrowRight, CheckCircle, Flame, Snowflake, Sparkles, KeyRound } from 'lucide-react';
import { CatalogFromPrice } from '@/components/public/CatalogPricing';

const services = [
  {
    icon: Flame,
    title: 'Murs Accent — Cheminée & Télé',
    description: 'Un mur d\'accent installé en un weekend : panneaux rainurés, pierre ou béton ciré. La cheminée électrique CSA et le support de télé sont inclus dans le forfait, il n\'y a rien d\'autre à acheter.',
    href: '/murs-accent',
    image: '/portfolio/murs/mod-a-noir-rainure.jpg',
    features: ['Cheminée électrique CSA', 'Support TV mural', 'Panneaux sur mesure', '4 modèles disponibles'],
    categories: ['accent_walls'],
    highlight: true,
  },
  {
    icon: Hammer,
    title: 'Rénovation légère',
    description: 'Planchers à poser, moulures à installer, un mur de gyproc à fermer. On modernise vos pièces sans ouvrir un gros chantier qui dure des semaines.',
    href: '/services/renovation',
    image: 'https://images.unsplash.com/photo-1772567733034-f483af656d1a?w=600',
    features: ['Planchers', 'Moulures & plinthes', 'Gyproc', 'Calfeutrage'],
    categories: ['renovation'],
  },
  {
    icon: Wrench,
    title: 'Entretien général',
    description: 'Toutes les petites affaires qui traînent : une poignée lousse, un joint à refaire, du calfeutrage fini. On passe, on règle ça, on repart.',
    href: '/services/entretien',
    image: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=600',
    features: ['Réparations', 'Joints & scellants', 'Entretien saisonnier', 'Nettoyage'],
    categories: ['maintenance'],
  },
  {
    icon: Sofa,
    title: 'Mobilier & installation',
    description: 'On assemble vos meubles IKEA, Wayfair et autres, et on installe ce qui va au mur : télé, tablettes, cadres et tringles. Solide, droit et au niveau.',
    href: '/services/mobilier',
    image: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600',
    features: ['Assemblage IKEA', 'TV murale & barre de son', 'Tablettes & ancrages', 'Déménagement léger'],
    categories: ['furniture'],
  },
  {
    icon: Sparkles,
    title: 'Décoration — Vente + Installation',
    description: 'On vous vend la déco et on l\'installe nous-mêmes : miroirs LED, murs-galeries, foyers électriques, papier peint et stores sur mesure. Le prix annoncé comprend le produit et la pose, sans surprise à la fin.',
    href: '/services/decoration',
    image: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?w=600',
    features: ['Paniers tout inclus dès 429 $', 'Mesure 49 $ déduite', 'Pose au niveau laser', 'Zéro travaux, pose propre'],
    categories: ['decoration'],
    testId: 'service-card-decoration',
  },
  {
    icon: KeyRound,
    title: 'Home staging',
    subtitle: 'Valorisation immobilière',
    description: 'Vous vendez votre maison ou votre condo? On le prépare pour les photos et les visites : désencombrement, réaménagement avec vos meubles et petites touches déco qui aident les acheteurs à se projeter. Consultation, mise en scène partielle ou complète, à Longueuil, Brossard, Montréal et sur la Rive-Sud.',
    href: '/services/decoration',
    image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=600',
    features: ['Désencombrement', 'Dépersonnalisation', 'Réaménagement avec tes meubles', 'Touches déco qui font vendre'],
    categories: ['staging'],
    priceLabel: 'Consultation dès 250 $',
    testId: 'service-card-staging',
  },
  {
    icon: Snowflake,
    title: 'Climatiseurs & thermopompes murales',
    description: 'Nettoyage complet de votre climatiseur ou thermopompe murale : filtres, serpentin et drain. Un appareil propre pousse mieux, dure plus longtemps et ne sent pas le renfermé. Installation et entretien de saison aussi offerts.',
    href: '/services/climatiseurs',
    image: 'https://images.unsplash.com/photo-1631545806609-35d4ae440431?w=600',
    features: ['Nettoyage complet', 'Entretien saisonnier', 'Installation', 'Diagnostic'],
    categories: ['hvac'],
    testId: 'service-card-hvac',
  },
];

export default function ServicesPage() {
  return (
    <div className="min-h-screen" data-testid="services-page">
      <section className="relative py-24 bg-[#1a365d]">
        <div className="container-main text-center">
          <span className="text-[#d4af37] font-semibold text-sm uppercase tracking-wider">Nos services</span>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mt-2 mb-4 font-['Outfit']">
            Nos services, <span className="text-[#d4af37]">expliqués simplement</span>
          </h1>
          <p className="text-white/70 max-w-2xl mx-auto">
            Rénovation légère, entretien, assemblage et installations : voici ce qu'on fait chez vous, à Montréal et sur la Rive-Sud.
            Les prix de départ sont écrits : assemblage dès 65 $, nettoyage de thermopompe à 189 $ l'unité, paniers déco tout inclus dès 429 $.
            La soumission est toujours gratuite, détaillée et sans engagement.
          </p>
        </div>
      </section>

      <section className="section-spacing bg-white">
        <div className="container-main">
          <div className="grid gap-12">
            {services.map((service, i) => (
              <Card key={i} className="border-0 shadow-lg overflow-hidden" data-testid={service.testId || `service-${i}`}>
                <div className={`grid md:grid-cols-2 ${i % 2 === 1 ? 'md:flex-row-reverse' : ''}`}>
                  <div className={`relative h-64 md:h-auto ${i % 2 === 1 ? 'md:order-2' : ''}`}>
                    <img src={service.image} alt={service.title} className="w-full h-full object-cover" />
                    <div className="absolute top-4 left-4 bg-white/90 text-[#1a365d] px-3 py-1 rounded-full text-xs font-semibold">
                      {service.priceLabel ? service.priceLabel : <CatalogFromPrice categories={service.categories} />}
                    </div>
                  </div>
                  <CardContent className="p-8 flex flex-col justify-center">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 bg-[#d4af37]/10 rounded-lg flex items-center justify-center">
                        <service.icon className="h-5 w-5 text-[#d4af37]" />
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-white font-['Outfit']">{service.title}</h3>
                        {service.subtitle && <p className="text-sm font-semibold text-[#d4af37]">{service.subtitle}</p>}
                      </div>
                    </div>
                    <p className="text-gray-300 mb-6">{service.description}</p>
                    <ul className="grid grid-cols-2 gap-2 mb-6">
                      {service.features.map((f, j) => (
                        <li key={j} className="flex items-center gap-2 text-sm text-gray-300">
                          <CheckCircle className="h-4 w-4 text-[#d4af37]" /> {f}
                        </li>
                      ))}
                    </ul>
                    <Link to={service.href}>
                      <Button className="btn-accent">
                        En savoir plus <ArrowRight className="ml-2 h-4 w-4" />
                      </Button>
                    </Link>
                  </CardContent>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-[#d4af37]">
        <div className="container-main text-center">
          <h2 className="text-3xl font-bold text-[#1a365d] mb-4 font-['Outfit']">Besoin d'un service?</h2>
          <p className="text-[#1a365d]/70 mb-8">Soumission gratuite et sans engagement. Réponse sous 24h.</p>
          <Link to="/soumission">
            <Button className="bg-[#1a365d] text-white hover:bg-[#1a365d]/90 text-lg px-8 py-6">
              Demander une soumission <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

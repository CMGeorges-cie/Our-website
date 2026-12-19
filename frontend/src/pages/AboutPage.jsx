import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ArrowRight, CheckCircle, Star, Hammer, Sofa, Wrench, Sparkles, ClipboardCheck, Sparkle } from 'lucide-react';

const specialties = [
  {
    icon: Hammer,
    title: 'Installations',
    desc: 'TV murale avec fils cachés, tablettes, tringles, luminaires et tout ce qui s\'installe au mur, posé droit et solide.',
  },
  {
    icon: Sofa,
    title: 'Assemblage de mobilier',
    desc: 'Meubles IKEA, Wayfair et autres assemblés proprement, avec ancrage mural sécuritaire quand il le faut.',
  },
  {
    icon: Wrench,
    title: 'Entretien & réparations courantes',
    desc: 'Les petits travaux qui traînent : réparations mineures, joints et scellants, ajustements et entretien régulier de votre propriété.',
  },
  {
    icon: Sparkles,
    title: 'Murs d\'accent',
    desc: 'Panneaux rainurés, pierre, béton ciré : des murs qui changent une pièce, avec cheminée électrique et support TV intégrés.',
  },
  {
    icon: Sparkle,
    title: 'Service Signature',
    desc: 'Notre offre haut de gamme pour les projets déco complets : vente et installation de pièces choisies, fini soigné dans les détails.',
  },
];

const wayOfWorking = [
  'On regarde le travail sur place et on prend les mesures avant de chiffrer.',
  'Vous recevez une soumission écrite et détaillée avant de commencer. Aucun frais caché.',
  'Travail soigné, chantier propre : on protège vos surfaces et on nettoie avant de partir.',
  'On vous montre le résultat et on s\'assure que tout est à votre goût avant de fermer le dossier.',
];

export default function AboutPage() {
  return (
    <div className="min-h-screen" data-testid="about-page">
      <Helmet>
        <title>À propos | Déco Touché Montréal & Rive-Sud</title>
        <meta name="description" content="Déco Touché, homme à tout faire à Montréal et sur la Rive-Sud depuis 2016 : installations, assemblage, entretien, réparations courantes et murs d'accent. Travail soigné, soumission écrite." />
      </Helmet>

      {/* Header */}
      <section className="bg-[#1a365d] py-16">
        <div className="container-main">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4 font-['Outfit']">
            À propos de <span className="text-[#d4af37]">Déco Touché</span>
          </h1>
          <p className="text-white/80 max-w-2xl">
            Votre homme à tout faire à Montréal et sur la Rive-Sud. Sur le terrain depuis 2016,
            on s'occupe des travaux que vous n'avez pas le temps, les outils ou l'envie de faire vous-même.
          </p>
        </div>
      </section>

      {/* Intro */}
      <section className="py-16 bg-white">
        <div className="container-main">
          <div className="max-w-3xl">
            <h2 className="text-2xl md:text-3xl font-bold text-[#1a365d] mb-6 font-['Outfit']">
              Une petite entreprise locale, un travail fait comme chez nous
            </h2>
            <p className="text-gray-600 mb-4">
              Déco Touché est née d'un constat simple : trouver quelqu'un de fiable pour les travaux
              d'installation, d'assemblage et d'entretien, ce n'est pas toujours facile. Les gros
              entrepreneurs ne se déplacent pas pour ça, et les plateformes impersonnelles ne savent
              pas toujours qui elles envoient.
            </p>
            <p className="text-gray-600 mb-4">
              Depuis 2016, on fait ce travail sur le terrain, chez des clients résidentiels et pour
              des gestionnaires d'immeubles de Montréal et de la Rive-Sud. Notre force, c'est
              l'exécution : arriver à l'heure, faire le travail proprement, et repartir quand tout
              est en ordre.
            </p>
            <p className="text-gray-600">
              Nos clients nous le rendent bien : ils nous donnent 5 étoiles et nous rappellent pour
              le prochain projet.
            </p>
            <div className="flex items-center gap-2 mt-6" data-testid="about-rating">
              <span className="flex text-[#d4af37]">
                <Star className="h-5 w-5 fill-current" />
                <Star className="h-5 w-5 fill-current" />
                <Star className="h-5 w-5 fill-current" />
                <Star className="h-5 w-5 fill-current" />
                <Star className="h-5 w-5 fill-current" />
              </span>
              <span className="text-sm text-gray-600 font-medium">Avis clients 5 étoiles</span>
            </div>
          </div>
        </div>
      </section>

      {/* Specialties */}
      <section className="section-spacing bg-[#F8FAFC]">
        <div className="container-main">
          <h2 className="text-2xl md:text-3xl font-bold text-[#1a365d] mb-12 text-center font-['Outfit']">
            Ce qu'on fait
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {specialties.map((s) => (
              <div key={s.title} className="bg-white rounded-xl p-8 shadow-sm">
                <div className="w-12 h-12 rounded-lg bg-[#1a365d] flex items-center justify-center mb-6">
                  <s.icon className="h-6 w-6 text-[#d4af37]" />
                </div>
                <h3 className="text-xl font-bold text-[#1a365d] mb-3 font-['Outfit']">{s.title}</h3>
                <p className="text-gray-600 text-sm">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Way of working */}
      <section className="py-16 bg-white">
        <div className="container-main">
          <div className="max-w-3xl mx-auto">
            <div className="flex items-center gap-3 mb-8">
              <ClipboardCheck className="h-8 w-8 text-[#d4af37]" />
              <h2 className="text-2xl md:text-3xl font-bold text-[#1a365d] font-['Outfit']">
                Notre façon de travailler
              </h2>
            </div>
            <ul className="space-y-4">
              {wayOfWorking.map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600">{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-[#1a365d]">
        <div className="container-main text-center">
          <h2 className="text-3xl font-bold text-white mb-4 font-['Outfit']">
            Un projet en tête?
          </h2>
          <p className="text-white/80 mb-8 max-w-xl mx-auto">
            Demandez une soumission gratuite et détaillée. On vous répond sous 24 h.
          </p>
          <Link to="/soumission">
            <Button size="lg" className="btn-accent">
              Demander une soumission gratuite
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>
    </div>
  );
}

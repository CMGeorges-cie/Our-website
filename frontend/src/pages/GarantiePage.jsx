import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Shield, CheckCircle, ArrowRight, Hammer, Sofa, Wrench } from 'lucide-react';

export default function GarantiePage() {
  return (
    <div className="min-h-screen" data-testid="garantie-page">
      <Helmet>
        <title>Garantie de Service | Déco Touché Montréal</title>
        <meta name="description" content="Si quelque chose accroche après notre départ, on revient le corriger gratuitement sous 30 jours. Voici comment fonctionne la garantie Déco Touché, à Montréal et sur la Rive-Sud." />
      </Helmet>

      {/* Header */}
      <section className="bg-[#1a365d] py-16">
        <div className="container-main">
          <div className="flex items-center gap-4 mb-4">
            <Shield className="h-12 w-12 text-[#d4af37]" />
            <h1 className="text-3xl md:text-4xl font-bold text-white font-['Outfit']">
              Notre Garantie
            </h1>
          </div>
          <p className="text-white/80 max-w-2xl">
            Si quelque chose accroche après notre départ, on revient le corriger. Voici comment ça marche, noir sur blanc.
          </p>
        </div>
      </section>

      {/* Main Guarantee */}
      <section className="py-16 bg-white">
        <div className="container-main">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-[#d4af37]/10 mb-8">
              <CheckCircle className="h-12 w-12 text-[#d4af37]" />
            </div>
            <h2 className="text-3xl font-bold text-[#1a365d] mb-6 font-['Outfit']">
              Satisfait, ou on revient corriger
            </h2>
            <p className="text-xl text-gray-600 mb-8">
              Vous trouvez un défaut dans notre travail? Appelez-nous dans les 30 jours et on revient
              le corriger gratuitement. C'est écrit sur votre soumission, pas juste dit au téléphone.
            </p>
          </div>
        </div>
      </section>

      {/* Service-Specific Guarantees */}
      <section className="section-spacing bg-[#F8FAFC]">
        <div className="container-main">
          <h2 className="text-2xl font-bold text-[#1a365d] mb-12 text-center font-['Outfit']">
            Garanties par Service
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Déco Touché */}
            <div className="bg-white rounded-xl p-8 shadow-sm" data-testid="garantie-manual">
              <div className="w-12 h-12 rounded-lg bg-[#1a365d] flex items-center justify-center mb-6">
                <Hammer className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-[#1a365d] mb-4 font-['Outfit']">Déco Touché</h3>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Garantie sur la main-d'œuvre, détaillée par écrit sur votre soumission</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Correction gratuite sous 30 jours</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Protection des surfaces et meubles</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Nettoyage complet après travaux</span>
                </li>
              </ul>
            </div>

            {/* Mobilier */}
            <div className="bg-white rounded-xl p-8 shadow-sm" data-testid="garantie-furniture">
              <div className="w-12 h-12 rounded-lg bg-[#E07A5F] flex items-center justify-center mb-6">
                <Sofa className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-[#1a365d] mb-4 font-['Outfit']">Mobilier</h3>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Garantie 30 jours sur l'assemblage</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Ancrage mural solide et sécuritaire</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Remplacement pièces endommagées pendant l'installation</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Récupération des emballages incluse</span>
                </li>
              </ul>
            </div>

            {/* Entretien */}
            <div className="bg-white rounded-xl p-8 shadow-sm" data-testid="garantie-entretien">
              <div className="w-12 h-12 rounded-lg bg-[#007AFF] flex items-center justify-center mb-6">
                <Wrench className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-[#1a365d] mb-4 font-['Outfit']">Entretien général</h3>
              <ul className="space-y-3">
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Garantie 30 jours sur les réparations</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Des matériaux faits pour durer</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Nettoyage complet après travaux</span>
                </li>
                <li className="flex items-start gap-3">
                  <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span className="text-gray-600 text-sm">Service de rappel inclus</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="py-16 bg-white">
        <div className="container-main max-w-3xl">
          <h2 className="text-2xl font-bold text-[#1a365d] mb-8 text-center font-['Outfit']">
            Comment fonctionne notre garantie?
          </h2>
          
          <div className="space-y-6">
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-full bg-[#1a365d] flex items-center justify-center text-white font-bold flex-shrink-0">
                1
              </div>
              <div>
                <h3 className="font-semibold text-[#1a365d] mb-1">Signalez le problème</h3>
                <p className="text-gray-600 text-sm">
                  Contactez-nous par téléphone, courriel ou via notre site pour décrire le problème.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-full bg-[#1a365d] flex items-center justify-center text-white font-bold flex-shrink-0">
                2
              </div>
              <div>
                <h3 className="font-semibold text-[#1a365d] mb-1">Évaluation rapide</h3>
                <p className="text-gray-600 text-sm">
                  Nous évaluons la situation et planifions une intervention dans les 48-72h.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-full bg-[#d4af37] flex items-center justify-center text-[#1a365d] font-bold flex-shrink-0">
                3
              </div>
              <div>
                <h3 className="font-semibold text-[#1a365d] mb-1">Correction gratuite</h3>
                <p className="text-gray-600 text-sm">
                  Nous corrigeons le problème sans frais additionnels, jusqu'à votre satisfaction.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-[#1a365d]">
        <div className="container-main text-center">
          <h2 className="text-3xl font-bold text-white mb-4 font-['Outfit']">
            Un travail à faire chez vous?
          </h2>
          <p className="text-white/80 mb-8 max-w-xl mx-auto">
            Demandez votre soumission gratuite. Le prix est écrit avant de commencer, la garantie aussi.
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

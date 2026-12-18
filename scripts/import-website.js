/**
 * Copies the content built into the website (services, portfolio, testimonials,
 * FAQs, page content) into the database so it can be managed from the admin.
 *
 *   node scripts/import-website.js          dry run: builds and validates, no database
 *   node scripts/import-website.js --write  creates the missing records in MONGODB_URI
 *
 * Create-only: a record that already exists is never changed. Page content only
 * gains the blocks it does not have yet.
 */
const mongoose = require('mongoose');
const { read } = require('./website-source');

const Service = require('../src/models/Service');
const Portfolio = require('../src/models/Portfolio');
const Testimonial = require('../src/models/Testimonial');
const Faq = require('../src/models/Faq');
const Page = require('../src/models/Page');

const W = 'suhtechMainWebsite/src/app/';

function buildServices() {
  const catalog = read(`${W}services/[slug]/page.js`, 'serviceCatalog');
  const home = read(`${W}components/ServicesSection.js`, 'builtInServices');
  const list = read(`${W}services/ServicesCards.js`, 'builtInServiceCards');
  return home.map((card, i) => {
    const d = catalog[card.slug] || {};
    return {
      slug: card.slug,
      title: d.title || card.title,
      icon: card.icon,
      cardDescription: card.description,
      listSummary: list.find((c) => c.slug === card.slug)?.summary,
      shortDescription: d.subtitle,
      overview: d.overview,
      outcomes: d.outcomes,
      process: (d.process || []).map((title) => ({ title })),
      showProcess: false, // the built-in pages do not list the steps
      technologies: d.technologies,
      featureHeading: d.featureHeading,
      featureDescription: d.featureDescription,
      pricingHeading: d.pricingHeading,
      pricingDescription: d.pricingDescription,
      packages: d.pricing,
      faqs: (d.faqs || []).map((f) => ({ question: f.q, answer: f.a })),
      sortOrder: i + 1,
      isActive: true,
    };
  });
}

function buildPortfolio() {
  const catalog = read(`${W}portfolio/[slug]/page.js`, 'projectCatalog');
  const exampleImages = read(`${W}components/ourProjects.js`, 'exampleImages');
  const cards = read(`${W}components/ourProjects.js`, 'ourProjects', { exampleImages });
  return cards.map((card, i) => {
    const d = catalog[card.slug] || {};
    return {
      slug: card.slug,
      title: d.title || card.title,
      cardTitle: card.title,
      subtitle: card.subtitle,
      cardFill: Boolean(card.fill),
      description: d.description,
      thumbnail: card.image,
      heroImage: d.heroImage,
      heroBg: d.heroBg,
      imageFit: d.imageFit || 'contain',
      primaryCta: d.primaryCta,
      projectUrl: d.primaryLink,
      challenge: d.challenge,
      solution: d.solution,
      metrics: (d.impact || []).map((m) => ({ value: m.value, label: m.description })),
      sortOrder: i + 1,
      isActive: true,
    };
  });
}

function buildTestimonials() {
  return read(`${W}components/Testimonial.js`, 'builtIn').map((t, i) => {
    const [designation, ...company] = t.role.split(', ');
    return { name: t.author, designation, company: company.join(', '), message: t.text, rating: t.rating, sortOrder: i + 1, isActive: true };
  });
}

const buildFaqs = () =>
  read(`${W}components/Faq.js`, 'builtInFaqs').map((f, i) => ({ ...f, sortOrder: i + 1, isActive: true }));

function buildPages() {
  const content = read('suhtechadmin/src/config/cms.js', 'cmsDefaults', {
    stat: (value, label, caption) => ({ value, label, caption }),
    step: (title, description) => ({ title, description }),
  });
  content.sections = require('../../suhtechMainWebsite/src/content/sections.json');
  const titles = { sections: 'Other sections', home: 'Home', about: 'About', contact: 'Contact & footer', navigation: 'Header', seo: 'SEO' };
  return Object.entries(content).map(([slug, data]) => ({ slug, title: titles[slug] || slug, content: data, isActive: true }));
}

const sets = () => [
  [Service, 'slug', buildServices()],
  [Portfolio, 'slug', buildPortfolio()],
  [Testimonial, 'name', buildTestimonials()],
  [Faq, 'question', buildFaqs()],
  [Page, 'slug', buildPages()],
];

/** Saved values win; only keys the admin has never saved are filled in. */
const fill = (defaults, saved) => ({ ...defaults, ...(saved || {}) });

async function main() {
  const write = process.argv.includes('--write');
  const all = sets();

  let invalid = 0;
  for (const [Model, key, docs] of all) {
    for (const doc of docs) {
      const error = new Model(doc).validateSync();
      if (error) {
        invalid += 1;
        console.error(`INVALID ${Model.modelName} "${doc[key]}": ${error.message}`);
      }
    }
    console.log(`${Model.modelName}: ${docs.length} built-in`);
  }
  if (invalid) throw new Error(`${invalid} invalid record(s); nothing written`);
  if (!write) {
    console.log('\nDry run only. Re-run with --write to save to the database.');
    return;
  }

  require('../src/config/env');
  await require('../src/config/db')();
  console.log(`Database: ${mongoose.connection.host}/${mongoose.connection.name}`);
  for (const [Model, key, docs] of all) {
    let created = 0;
    let updated = 0;
    for (const doc of docs) {
      const found = await Model.findOne({ [key]: doc[key] });
      if (!found) {
        await Model.create(doc);
        created += 1;
      } else if (Model === Page) {
        const merged = fill(doc.content, found.content);
        if (Object.keys(merged).length > Object.keys(found.content || {}).length) {
          found.content = merged;
          found.markModified('content');
          await found.save();
          updated += 1;
        }
      }
    }
    console.log(`${Model.modelName}: ${created} created, ${updated} filled, ${docs.length - created - updated} left as they were`);
  }
}

if (require.main === module) {
  main()
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = { sets };

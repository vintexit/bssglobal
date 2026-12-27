/**
 * Country-wise visa categories with the government fee that the applicant
 * actually pays to the authority.
 *
 * RULES (Shakil, 27 Dec 2026):
 *  - the category name is the authority's own name and code (Subclass 600,
 *    Skills in Demand 482, eVISA, Entry Visa…), never a generic label;
 *  - the government fee is the amount read on the authority's page, with the
 *    URL and the date it was read. If it was not read there, it stays null and
 *    the page says "verify" — no invented numbers, ever;
 *  - our service fee is a SEPARATE line, never mixed into the government fee;
 *  - documents are what the category requires. Work categories never carry a
 *    travel-insurance line.
 */

export interface GovFee {
  amount: number;
  currency: string;
  /** What exactly the amount covers, in the authority's own terms. */
  note?: string;
}

export interface VisaCategoryEntry {
  code: string;
  name: string;
  purpose: 'tourist' | 'business' | 'work' | 'study' | 'family';
  route: 'electronic' | 'sticker';
  govFee: GovFee | null;
  govFeeNote?: string;
  source: { label: string; url: string; accessed: string };
  documents: string[];
  steps: string[];
}

export interface CountryCatalogue {
  iso2: string;
  verifiedOn: string | null;
  categories: VisaCategoryEntry[];
}

const ACCESSED = '2026-12-27';

const TOURIST_DOCS = [
  'Passport bio page, valid at least 6 months beyond the trip',
  'Recent passport-size photo to the mission specification',
  'Confirmed travel itinerary or booking',
  'Proof of funds (bank statement for the last 3–6 months)',
  'Accommodation proof or host invitation',
  'Evidence of ties at home: job, business, family, property',
];

const WORK_DOCS = [
  'Passport bio page, valid at least 6 months beyond the intended stay',
  'Signed employment contract or offer letter from the employer',
  'Employer sponsorship or nomination approval for the category',
  'Qualification certificates and transcripts',
  'Skills assessment or trade certification where the category requires it',
  'English test result where the category requires it',
  'Police clearance certificate',
  'Medical examination report where the category requires it',
  'Proof of funds or recent payslips',
];

const WORK_STEPS = [
  'Confirm the exact category that matches the job, the employer and the location',
  'The employer lodges the sponsorship, nomination or labour approval first',
  'Assemble the file: every document above, certified where the authority asks',
  'Pay the government fee on the authority’s own portal and keep the receipt',
  'Biometrics, medical or interview where the category requires it',
  'Decision, then the grant letter — check every field before you travel',
];

const TOURIST_STEPS = [
  'Confirm the category and the stream that matches the trip and your passport',
  'Complete the authority’s own application form',
  'Attach the documents above, exactly as the checklist asks',
  'Pay the government fee on the authority’s own portal and keep the receipt',
  'Biometrics or interview where the category requires it',
  'Decision, then check the visa: name, passport number, dates, entries',
];

export const VISA_CATEGORIES: Record<string, CountryCatalogue> = {
  AU: {
    iso2: 'AU',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: '600',
        name: 'Visitor visa (subclass 600) — Tourist stream, applying outside Australia',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 250, currency: 'AUD' },
        source: { label: 'Department of Home Affairs — Visitor visa (subclass 600)', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: '600-ONS',
        name: 'Visitor visa (subclass 600) — Tourist stream, applying in Australia',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 630, currency: 'AUD' },
        source: { label: 'Department of Home Affairs — subclass 600 tourist stream (onshore)', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600/tourist-stream-onshore', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: '600-FREQ',
        name: 'Visitor visa (subclass 600) — Frequent traveller stream',
        purpose: 'business',
        route: 'sticker',
        govFee: { amount: 1845, currency: 'AUD' },
        source: { label: 'Department of Home Affairs — subclass 600 frequent traveller stream', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600/frequent-traveller-stream', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: '600-FAM',
        name: 'Visitor visa (subclass 600) — Sponsored family stream',
        purpose: 'family',
        route: 'sticker',
        govFee: { amount: 250, currency: 'AUD' },
        source: { label: 'Department of Home Affairs — subclass 600 sponsored family stream', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/visitor-600/sponsored-family-stream', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: '482',
        name: 'Skills in Demand visa (subclass 482)',
        purpose: 'work',
        route: 'sticker',
        govFee: { amount: 4015, currency: 'AUD', note: 'from, per applicant' },
        source: { label: 'Department of Home Affairs — Skills in Demand visa (subclass 482)', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/skills-in-demand-visa-subclass-482', accessed: ACCESSED },
        documents: WORK_DOCS,
        steps: WORK_STEPS,
      },
      {
        code: '500',
        name: 'Student visa (subclass 500)',
        purpose: 'study',
        route: 'sticker',
        govFee: { amount: 2500, currency: 'AUD' },
        source: { label: 'Department of Home Affairs — Student visa (subclass 500)', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500', accessed: ACCESSED },
        documents: [...TOURIST_DOCS.slice(0, 2), 'Confirmation of Enrolment (CoE) from the provider', 'Genuine Student statement and evidence', 'English test result', 'Proof of funds for tuition and living costs', 'Overseas Student Health Cover'],
        steps: TOURIST_STEPS,
      },
    ],
  },
  MY: {
    iso2: 'MY',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'EVISA',
        name: 'eVISA (Malaysian Immigration) — tourist',
        purpose: 'tourist',
        route: 'electronic',
        govFee: { amount: 105, currency: 'MYR', note: 'processing charge only; the visa fee itself is set by nationality on the portal' },
        govFeeNote: 'The portal charges a processing charge of RM105 plus a visa fee that depends on your nationality, and 0.8% card/e-wallet convenience charge. The exact visa fee appears at payment.',
        source: { label: 'MYVISA — Fees and charges', url: 'https://malaysiavisa.imi.gov.my/assets/faq/fee-charges.html', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: 'EP',
        name: 'Employment Pass (Malaysia)',
        purpose: 'work',
        route: 'sticker',
        govFee: null,
        govFeeNote: 'Employment Pass fees are set by the Expatriate Services Division and vary by category; confirm the current amount before quoting.',
        source: { label: 'MYVISA — official portal', url: 'https://malaysiavisa.imi.gov.my/', accessed: ACCESSED },
        documents: WORK_DOCS,
        steps: WORK_STEPS,
      },
    ],
  },
  SG: {
    iso2: 'SG',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'ENTRY',
        name: 'Singapore entry visa (short-term visit)',
        purpose: 'tourist',
        route: 'electronic',
        govFee: { amount: 30, currency: 'SGD' },
        source: { label: 'ICA — Short-Term Visit Pass / visa fees', url: 'https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/visa-guidelines', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: 'EP',
        name: 'Employment Pass (Ministry of Manpower)',
        purpose: 'work',
        route: 'electronic',
        govFee: null,
        govFeeNote: 'Employment Pass fees are charged by MOM at application and at issuance; confirm the current amounts before quoting.',
        source: { label: 'ICA — visa guidelines (entry visa); MOM issues the pass', url: 'https://www.ica.gov.sg/information-and-e-services/entry-and-departure/entering-singapore/visa-guidelines', accessed: ACCESSED },
        documents: WORK_DOCS,
        steps: WORK_STEPS,
      },
    ],
  },
  AE: {
    iso2: 'AE',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'VISIT-1M',
        name: 'UAE visit visa — single entry, per month',
        purpose: 'tourist',
        route: 'electronic',
        govFee: { amount: 200, currency: 'AED', note: '100 AED application fee + 100 AED issuance fee per month' },
        source: { label: 'ICP — Issuance of a Visa (service fees)', url: 'https://icp.gov.ae/en/services-details/?serviceid=64afe3c1035448005bd52e60', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: 'VISIT-5Y',
        name: 'UAE long-term multiple-entry tourist visa — 5 years',
        purpose: 'tourist',
        route: 'electronic',
        govFee: { amount: 500, currency: 'AED', note: '500 AED issuance + 100 AED smart service + 3,000 AED financial guarantee' },
        source: { label: 'ICP — 5-year multiple-entry tourist visa', url: 'https://icp.gov.ae/en/services-details/?serviceid=68f5bc968c587a0011cb16cd', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: 'WORK',
        name: 'UAE employment visa (employer-sponsored residence)',
        purpose: 'work',
        route: 'electronic',
        govFee: null,
        govFeeNote: 'Employment entry permit and residence fees are charged to the employer through MOHRE/ICP and change with the quota and duration; confirm before quoting.',
        source: { label: 'ICP — visa services', url: 'https://icp.gov.ae/en/services-details/?serviceid=64afe3c1035448005bd52e60', accessed: ACCESSED },
        documents: WORK_DOCS,
        steps: WORK_STEPS,
      },
    ],
  },
  SA: {
    iso2: 'SA',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'TOURIST',
        name: 'Saudi tourist visa (e-visa)',
        purpose: 'tourist',
        route: 'electronic',
        govFee: { amount: 379, currency: 'SAR', note: 'service cost stated by the Ministry of Foreign Affairs' },
        source: { label: 'MOFA Saudi Arabia — Tourist Visa', url: 'https://www.mofa.gov.sa/en/eservices/Pages/Tourist-Visa.aspx', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: 'EVW',
        name: 'Saudi electronic visa waiver',
        purpose: 'business',
        route: 'electronic',
        govFee: { amount: 254, currency: 'SAR' },
        source: { label: 'MOFA Saudi Arabia — Electronic Visa Waiver', url: 'https://www.mofa.gov.sa/en/eservices/Pages/Electronic-Visa-Waiver.aspx', accessed: ACCESSED },
        documents: TOURIST_DOCS,
        steps: TOURIST_STEPS,
      },
      {
        code: 'WORK',
        name: 'Saudi work visa (employer-sponsored)',
        purpose: 'work',
        route: 'sticker',
        govFee: null,
        govFeeNote: 'Work visa fees are paid by the employer through the Qiwa/MOFA channels and depend on the block visa; confirm before quoting.',
        source: { label: 'MOFA Saudi Arabia — visa e-services', url: 'https://www.mofa.gov.sa/en/eservices/Pages/svc78.aspx', accessed: ACCESSED },
        documents: WORK_DOCS,
        steps: WORK_STEPS,
      },
    ],
  },
  RS: {
    iso2: 'RS',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'C',
        name: 'Visa C — short stay, up to 90 days in any 180',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 90, currency: 'EUR' },
        govFeeNote: 'Holders of China, Armenia, Mali and Syria passports are exempt by bilateral agreement.',
        source: { label: 'Welcome to Serbia (Government) — Help / visa fees', url: 'https://welcometoserbia.gov.rs/help', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'D',
        name: 'Visa D — long stay, 90 to 180 days',
        purpose: 'work',
        route: 'sticker',
        govFee: { amount: 50, currency: 'EUR' },
        source: { label: 'Welcome to Serbia (Government) — Help / visa fees', url: 'https://welcometoserbia.gov.rs/help', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
      {
        code: 'SINGLE-PERMIT',
        name: 'Single Permit — temporary residence and work',
        purpose: 'work',
        route: 'electronic',
        govFee: { amount: 430, currency: 'RSD' },
        govFeeNote: 'Total to the state: 430 RSD submission + 22,770 RSD approval for a single permit, or 23,450 RSD for temporary residence alone.',
        source: { label: 'Welcome to Serbia (Government) — Help / single permit fees', url: 'https://welcometoserbia.gov.rs/help', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'Vacancy registration (PPZ) filed by the employer',
          "Employer eGovernment account with the \"Working with Foreign Citizens\" role",
        ],
        steps: [
          ...WORK_STEPS,
          'The employer files the vacancy registration, then the single permit request on the Welcome to Serbia portal',
        ],
      },
    ],
  },
  GE: {
    iso2: 'GE',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'EVISA',
        name: 'Georgia e-Visa — short stay',
        purpose: 'tourist',
        route: 'electronic',
        govFee: { amount: 20, currency: 'USD' },
        govFeeNote: 'The portal states the fee as 20 USD + 2% service fee. Identity verification on the portal may add a separate charge.',
        source: { label: 'Georgia e-Visa portal (Ministry of Foreign Affairs) — FAQ', url: 'https://www.evisa.gov.ge/GeoVisa/en/Home/FAQ', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
          'Travel and health insurance, checked at the border',
          'Document proving the purpose of travel',
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
    ],
  },
  TH: {
    iso2: 'TH',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'TR',
        name: 'Tourist visa (TR) — single entry',
        purpose: 'tourist',
        route: 'electronic',
        govFee: null,
        govFeeNote: 'The MFA publishes the fee per mission; the amount is shown on thaievisa.go.th at payment. We do not quote a number we have not read for the Dhaka mission.',
        source: { label: 'Ministry of Foreign Affairs of Thailand — visa fees', url: 'https://www.mfa.go.th/en/publicservice/5d5bcc2615e39c306000a316', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'NON-B',
        name: 'Non-Immigrant visa B — work',
        purpose: 'work',
        route: 'electronic',
        govFee: { amount: 2000, currency: 'THB' },
        source: { label: 'Ministry of Foreign Affairs of Thailand — Non-Immigrant Visa B', url: 'https://www.mfa.go.th/en/page/non-immigrant-visa-b', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'Company documents from the Thai employer (registration, shareholder list, tax)',
          'Work permit application (WP3) filed with the Thai Department of Employment',
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
      {
        code: 'NON-ED',
        name: 'Non-Immigrant visa ED — study',
        purpose: 'study',
        route: 'electronic',
        govFee: null,
        govFeeNote: 'Confirm the ED fee for the Dhaka mission at payment on thaievisa.go.th.',
        source: { label: 'Ministry of Foreign Affairs of Thailand — visa fees', url: 'https://www.mfa.go.th/en/publicservice/5d5bcc2615e39c306000a316', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
          'Acceptance letter from the Thai institution',
          'Ministry of Education approval where required',
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
    ],
  },
  CN: {
    iso2: 'CN',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'L',
        name: 'L — tourist visa (single entry)',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 2400, currency: 'BDT' },
        govFeeNote: 'The embassy fee reduction runs to 31 Dec 2026; express service adds 2,700 BDT per visa.',
        source: { label: 'Embassy of China in Bangladesh — Fees', url: 'https://bd.china-embassy.gov.cn/eng/lsyw/Fees/', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'M',
        name: 'M — business visa (single entry)',
        purpose: 'business',
        route: 'sticker',
        govFee: { amount: 2400, currency: 'BDT' },
        source: { label: 'Embassy of China in Bangladesh — Fees', url: 'https://bd.china-embassy.gov.cn/eng/lsyw/Fees/', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
          'Invitation letter from the Chinese business partner',
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'Z',
        name: 'Z — work visa (single entry)',
        purpose: 'work',
        route: 'sticker',
        govFee: { amount: 2400, currency: 'BDT' },
        source: { label: 'Embassy of China in Bangladesh — Fees', url: 'https://bd.china-embassy.gov.cn/eng/lsyw/Fees/', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'Foreign Work Permit Notification Letter and Work Permit from SAFEA',
          'PU invitation letter from the Chinese employer',
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
    ],
  },
  HK: {
    iso2: 'HK',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'VISIT',
        name: 'Visit visa / entry permit (ordinary visa)',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 330, currency: 'HKD' },
        source: { label: 'Hong Kong Immigration Department — Fee Tables', url: 'https://www.immd.gov.hk/eng/services/fee-tables/', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'GEP',
        name: 'Employment visa under the General Employment Policy',
        purpose: 'work',
        route: 'electronic',
        govFee: { amount: 600, currency: 'HKD' },
        source: { label: 'Hong Kong Immigration Department — Fee Tables', url: 'https://www.immd.gov.hk/eng/services/fee-tables/', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'ID990A form from the applicant and ID990B form from the employer',
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
    ],
  },
  JP: {
    iso2: 'JP',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'SHORT',
        name: 'Short-term stay visa (single entry)',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 3000, currency: 'JPY' },
        govFeeNote: 'Japan waives the fee for nationals of some countries; confirm for the Bangladesh mission before quoting.',
        source: { label: 'Ministry of Foreign Affairs of Japan — Visa Fees', url: 'https://www.mofa.go.jp/j_info/visit/visa/procedure/fee.html', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'WORK',
        name: 'Work visa (Certificate of Eligibility route)',
        purpose: 'work',
        route: 'sticker',
        govFee: { amount: 3000, currency: 'JPY' },
        source: { label: 'Ministry of Foreign Affairs of Japan — Visa Fees', url: 'https://www.mofa.go.jp/j_info/visit/visa/procedure/fee.html', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'Certificate of Eligibility (CoE) issued for the employer by Japanese immigration',
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
    ],
  },
  PT: {
    iso2: 'PT',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'SCHENGEN-C',
        name: 'Schengen short-stay visa (type C)',
        purpose: 'tourist',
        route: 'sticker',
        govFee: { amount: 90, currency: 'EUR' },
        source: { label: 'European Commission — Applying for a Schengen visa (fees)', url: 'https://home-affairs.ec.europa.eu/policies/schengen/schengen-visas/applying-schengen-visa_en', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
          'Travel medical insurance covering the Schengen area for the whole trip',
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'D-WORK',
        name: 'Residence visa for work (type D)',
        purpose: 'work',
        route: 'sticker',
        govFee: null,
        govFeeNote: 'The national residence visa fee is set by Portugal and has changed recently; confirm the current amount on vistos.mne.gov.pt before quoting.',
        source: { label: 'Portuguese Ministry of Foreign Affairs — Visas', url: 'https://vistos.mne.gov.pt/en/', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'Employment contract or promise of employment from the Portuguese employer',
          'Portuguese tax number (NIF) and accommodation proof',
          'Criminal record certificate, apostilled and translated',
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
    ],
  },
  FJ: {
    iso2: 'FJ',
    verifiedOn: ACCESSED,
    categories: [
      {
        code: 'VISITOR',
        name: "Visitor permit (visitor's permit)",
        purpose: 'tourist',
        route: 'electronic',
        govFee: null,
        govFeeNote: 'Issued on arrival to visa-exempt nationals; an extension of the visitor permit costs FJ$93.00.',
        source: { label: 'Ministry of Immigration Fiji — Application forms, publications and fees', url: 'https://www.immigration.gov.fj/application-forms-publications-fees', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
          'Return ticket and proof of sufficient funds for the stay',
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
      {
        code: 'WORK',
        name: 'Work permit (long-term, 1 to 3 years)',
        purpose: 'work',
        route: 'electronic',
        govFee: { amount: 185, currency: 'FJD' },
        govFeeNote: 'Only a Fiji-registered employer or a Ministry-registered agent can lodge a work permit.',
        source: { label: 'Ministry of Immigration Fiji — Application forms, publications and fees', url: 'https://www.immigration.gov.fj/application-forms-publications-fees', accessed: ACCESSED },
        documents: [
          ...WORK_DOCS,
          'Fiji-registered employer with the position approved',
          'Fiji medical report and police clearance',
        ],
        steps: [
          ...WORK_STEPS,
        ],
      },
      {
        code: 'STP',
        name: 'Short Term Permit',
        purpose: 'business',
        route: 'electronic',
        govFee: { amount: 650.05, currency: 'FJD' },
        source: { label: 'Ministry of Immigration Fiji — Application forms, publications and fees', url: 'https://www.immigration.gov.fj/application-forms-publications-fees', accessed: ACCESSED },
        documents: [
          ...TOURIST_DOCS,
          'Employer or host letter stating the purpose and duration',
        ],
        steps: [
          ...TOURIST_STEPS,
        ],
      },
    ],
  },
};

/** Countries with a catalogue but fees not yet read on the authority’s page. */
export const PENDING_CATALOGUES: Record<string, { name: string; categories: Array<{ code: string; name: string; purpose: VisaCategoryEntry['purpose']; url: string }> }> = {
  RS: { name: 'Serbia', categories: [
    { code: 'C', name: 'Visa C — short stay (Schengen-type)', purpose: 'tourist', url: 'https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-regime' },
    { code: 'D', name: 'Visa D — long stay / work', purpose: 'work', url: 'https://www.mfa.gov.rs/en/citizens/travel-serbia/visa-regime' },
  ] },
  GE: { name: 'Georgia', categories: [
    { code: 'EVISA', name: 'Georgia e-Visa — short stay', purpose: 'tourist', url: 'https://www.evisa.gov.ge/' },
  ] },
  TH: { name: 'Thailand', categories: [
    { code: 'TR', name: 'Tourist visa (TR)', purpose: 'tourist', url: 'https://www.thaievisa.go.th/' },
    { code: 'NON-B', name: 'Non-Immigrant visa B — work', purpose: 'work', url: 'https://www.thaievisa.go.th/' },
    { code: 'NON-ED', name: 'Non-Immigrant visa ED — study', purpose: 'study', url: 'https://www.thaievisa.go.th/' },
  ] },
  CN: { name: 'China', categories: [
    { code: 'L', name: 'L — tourist visa', purpose: 'tourist', url: 'https://bio.visaforchina.cn/' },
    { code: 'M', name: 'M — business visa', purpose: 'business', url: 'https://bio.visaforchina.cn/' },
    { code: 'Z', name: 'Z — work visa', purpose: 'work', url: 'https://bio.visaforchina.cn/' },
  ] },
  HK: { name: 'Hong Kong', categories: [
    { code: 'VISIT', name: 'Visit visa', purpose: 'tourist', url: 'https://www.immd.gov.hk/eng/services/visas/visit-transit/visit-visa-entry-permit.html' },
    { code: 'EMPLOY', name: 'Employment visa', purpose: 'work', url: 'https://www.immd.gov.hk/eng/services/visas/employment.html' },
  ] },
  JP: { name: 'Japan', categories: [
    { code: 'SHORT', name: 'Short-term stay visa', purpose: 'tourist', url: 'https://www.mofa.go.jp/j_info/visit/visa/' },
    { code: 'WORK', name: 'Work visa (Certificate of Eligibility route)', purpose: 'work', url: 'https://www.mofa.go.jp/j_info/visit/visa/' },
  ] },
  PT: { name: 'Portugal', categories: [
    { code: 'SCHENGEN-C', name: 'Schengen short-stay visa (C)', purpose: 'tourist', url: 'https://vistos.mne.gov.pt/en/' },
    { code: 'D-WORK', name: 'Residence visa for work (D)', purpose: 'work', url: 'https://vistos.mne.gov.pt/en/' },
  ] },
  FJ: { name: 'Fiji', categories: [
    { code: 'VISITOR', name: 'Visitor permit', purpose: 'tourist', url: 'https://www.immigration.gov.fj/' },
    { code: 'WORK', name: 'Work permit', purpose: 'work', url: 'https://www.immigration.gov.fj/' },
  ] },
};

/** Indicative USD conversion, from open.er-api.com, read 27 Dec 2026. */
export const FX = {
  base: 'USD',
  asOf: '2026-12-27',
  source: 'https://open.er-api.com/v6/latest/USD',
  rates: {
    USD: 1, AUD: 1.533635, MYR: 4.158475, SGD: 1.299283, AED: 3.6725, SAR: 3.75,
    EUR: 0.934427, THB: 33.931489, CNY: 6.690327, HKD: 7.838197, JPY: 161.918156,
    RSD: 110.078646, GEL: 2.586001, FJD: 2.320441,
  } as Record<string, number>,
};

export function toUsd(amount: number, currency: string): number | null {
  const rate = FX.rates[currency.toUpperCase()];
  if (!rate) return null;
  return amount / rate;
}

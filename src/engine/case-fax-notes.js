// Synthetic raw clinic fax notes and header people maps for all 8 PA Desk cases
// and the 3 executive walkthrough presets. Every name, DOB, MRN, phone, member ID,
// and address is 100% fictional. Zero semicolons or em dashes appear in text strings.

export const CASE_FAX_FIXTURES = Object.freeze({
  'nadia-kowalski-ready': Object.freeze({
    criteriaProfileId: 'glp1-cardiometabolic',
    peopleMap: Object.freeze({
      people: [
        { name: 'Nadia Kowalski', role: 'patient', aliases: ['Kowalski, Nadia'] },
        { name: 'Arjun Patel', role: 'clinician', aliases: ['Dr. Arjun Patel'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Nadia Kowalski · DOB: 03/22/1979 · MRN: MRN-73019',
      'Member ID: SUB-9924108 · Callback Phone: (813) 555-0192 · Address: 418 Bayshore Blvd, Tampa, FL 33606',
      'Ordering Prescriber: Dr. Arjun Patel, MD · Suncoast Endocrinology Clinic',
      'Requested Order: Semaglutide 2.4 mg weekly subcutaneous pen (Wegovy 2.4 mg)',
      'Diagnosis: Obesity with weight-related hypertension and prediabetes, ICD-10-CM E66.01.',
      'Prior Therapy: Completed 26-week Structured nutrition and activity program (2026-05-04 to 2026-11-02).',
      'Labs: HbA1c 5.9% on 2026-11-10, BMI 33.4 kg/m2 on 2026-11-28.',
      'Contraindication Screen: Negative personal or family history of medullary thyroid carcinoma, MEN2, or pancreatitis.'
    ].join('\n')
  }),

  'elena-rostova-confirm': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    peopleMap: Object.freeze({
      people: [
        { name: 'Elena M. Rostova', role: 'patient', aliases: ['Elena Rostova'] },
        { name: 'Maya Chen', role: 'clinician', aliases: ['Dr. Maya Chen'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Elena Rostova · DOB: 06/14/1988 · MRN: MRN-40821',
      'Member ID: SUB-8849201 · Callback Phone: (727) 555-0134 · Address: 412 Palm Ave, Dunedin, FL 34698',
      'Ordering Prescriber: Dr. Maya Chen, MD · Harborview Dermatology Clinic',
      'Requested Order: Risankizumab 150 mg subcutaneous pen (Skyrizi 150 mg)',
      'Diagnosis: Moderate-to-severe plaque psoriasis involving palms and soles, ICD-10-CM L40.0.',
      'Prior Therapy: Methotrexate contraindicated due to active partner pregnancy planning documented 2026-12-01.',
      'Labs & Severity: Psoriasis affects the hands and feet and covers 2% of the body.',
      'Contraindication Screen: TB IGRA Negative (2026-10-25) and HBsAg Non-reactive (2026-10-25).'
    ].join('\n')
  }),

  'tariq-almansoor-missing-page': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    peopleMap: Object.freeze({
      people: [
        { name: 'Tariq Al-Mansoor', role: 'patient' },
        { name: 'Hannah Brooks', role: 'clinician', aliases: ['Dr. Hannah Brooks'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER (Pages 1, 2, 4 of 4 received · Page 3 missing) · Patient: Tariq Al-Mansoor · DOB: 11/03/1976 · MRN: MRN-51904',
      'Member ID: SUB-7741039 · Callback Phone: (727) 555-0178 · Address: 905 Banyan Way, Largo, FL 33771',
      'Ordering Prescriber: Dr. Hannah Brooks, MD · Pinellas Dermatology Clinic',
      'Requested Order: Risankizumab 150 mg subcutaneous pen (Skyrizi 150 mg)',
      'Diagnosis: Moderate-to-severe plaque psoriasis, ICD-10-CM L40.0.',
      'Prior Therapy: Completed 15-week Methotrexate 15mg weekly trial from 2026-06-01 to 2026-09-14.',
      'Labs & Severity: Psoriasis covers 14% of the body, documented on page 1.',
      'Contraindication Screen: TB IGRA Negative and HBsAg Non-reactive (page 3 attachment missing).'
    ].join('\n')
  }),

  'devon-takahashi-low-ocr': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    peopleMap: Object.freeze({
      people: [
        { name: 'Devon Takahashi', role: 'patient' },
        { name: 'Grace Lin', role: 'clinician', aliases: ['Dr. Grace Lin'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Devon Takahashi · DOB: 04/18/1969 · MRN: MRN-66218',
      'Member ID: SUB-6612094 · Callback Phone: (813) 555-0166 · Address: 210 Cypress St, Tampa, FL 33602',
      'Ordering Prescriber: Dr. Grace Lin, MD · Bayside Rheumatology Clinic',
      'Requested Order: Upadacitinib 15 mg tablet daily',
      'Diagnosis: Seropositive rheumatoid arthritis with active synovitis, ICD-10-CM M05.79.',
      'Prior Therapy: Completed 18-week Adalimumab 40mg biweekly trial from 2026-04-10 to 2026-08-20.',
      'Labs & Severity: CRP 24.6 mg/L.',
      'Contraindication Screen: TB IGRA Negative (2026-10-18), page 2 Hepatitis B scan blurry at 74% OCR.'
    ].join('\n')
  }),

  'marcus-vance-expired-lab': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    peopleMap: Object.freeze({
      people: [
        { name: 'Marcus D. Vance', role: 'patient', aliases: ['Marcus Vance'] },
        { name: 'Mateo Alvarez', role: 'clinician', aliases: ['Dr. Mateo Alvarez'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Marcus Vance · DOB: 09/09/1982 · MRN: MRN-88412',
      'Member ID: SUB-5501982 · Callback Phone: (727) 555-0122 · Address: 741 Magnolia Ave, St Petersburg, FL 33701',
      'Ordering Prescriber: Dr. Mateo Alvarez, MD · Gulf Gastro Group',
      'Requested Order: Ustekinumab 90 mg subcutaneous syringe',
      'Diagnosis: Ileal Crohn disease moderate-to-severe endoscopic activity, ICD-10-CM K50.90.',
      'Prior Therapy: Completed 18-week Adalimumab 40mg biweekly trial from 2026-05-01 to 2026-09-04.',
      'Labs & Severity: Moderate to severe endoscopic disease.',
      'Contraindication Screen: HBsAg Non-reactive (2026-11-07), TB IGRA Negative collected 244 days ago.'
    ].join('\n')
  }),

  'carmen-delgado-plan-sensitive': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    undatedTrial: true,
    peopleMap: Object.freeze({
      people: [
        { name: 'Carmen Delgado', role: 'patient' },
        { name: 'Priya Nair', role: 'clinician', aliases: ['Dr. Priya Nair'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Carmen Delgado · DOB: exact date missing · MRN: MRN-30982',
      'Member ID: SUB-3320941 · Callback Phone: (813) 555-0155 · Address: 518 Bayview Ct, Oldsmar, FL 34677',
      'Ordering Prescriber: Dr. Priya Nair, MD · Suncoast Neurology Clinic',
      'Requested Order: Fremanezumab-vfrm 225 mg autoinjector monthly',
      'Diagnosis: Chronic migraine with 16 headache days per month, ICD-10-CM G43.709.',
      'Prior Therapy: Topiramate 100 mg daily for 16 weeks with undated calendar start and stop dates.',
      'Labs & Severity: 16 monthly migraine days.',
      'Contraindication Screen: No beta-blocker or CGRP hypersensitivity documented.'
    ].join('\n')
  }),

  'owen-lindqvist-interface-defect': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    peopleMap: Object.freeze({
      people: [
        { name: 'Owen Lindqvist', role: 'patient' },
        { name: 'Grant Miller', role: 'clinician', aliases: ['Dr. Grant Miller'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Owen Lindqvist · DOB: 02/14/1971 · MRN: MRN-11904',
      'Member ID: missing · Callback Phone: (727) 555-0149 · Address: 602 Harbor Dr, Dunedin, FL 34698',
      'Ordering Prescriber: Dr. Grant Miller, MD · Coastal Dermatology Clinic',
      'Requested Order: Skyrizi 150 mg subcutaneous pen (free-text EHR order lacking RxNorm)',
      'Diagnosis: Moderate-to-severe plaque psoriasis, ICD-10-CM L40.0.',
      'Prior Therapy: Completed 17-week Methotrexate 15mg weekly trial from 2026-04-01 to 2026-08-01.',
      'Labs & Severity: Psoriasis covers 18% of the body.',
      'Contraindication Screen: TB IGRA Negative (2026-11-20) and HBsAg Non-reactive (2026-11-20).'
    ].join('\n')
  }),

  'simone-beaulieu-provenance-gate': Object.freeze({
    criteriaProfileId: 'biologic-immunology',
    peopleMap: Object.freeze({
      people: [
        { name: 'Simone Beaulieu', role: 'patient', aliases: ['Simone R. Beaulieu', 'Simone Alvarez'] },
        { name: 'Claire Moreau', role: 'clinician', aliases: ['Dr. Claire Moreau'] }
      ]
    }),
    rawClinicFax: [
      'FAX PRIOR AUTH COVER · Patient: Simone Beaulieu · DOB: 07/19/1985 · MRN: MRN-94510',
      'Member ID: SUB-4491027 · Callback Phone: (941) 555-0184 · Address: 814 Harbor Point Rd, Sarasota, FL 34236',
      'Ordering Prescriber: Dr. Claire Moreau, MD · Sarasota Digestive Clinic',
      'Requested Order: Ustekinumab 90 mg/mL subcutaneous syringe',
      'Diagnosis: Moderate to severe ileal Crohn disease, ICD-10-CM K50.00.',
      'Prior Therapy: Completed 19-week Adalimumab 40 mg biweekly trial from 2026-05-10 to 2026-09-20.',
      'Labs & Severity: Moderate to severe ileal disease.',
      'Contraindication Screen: TB IGRA Negative (2026-11-18) and HBsAg Non-reactive (2026-11-18) with clear safety screen.'
    ].join('\n')
  })
});

export function getCaseFaxFixture(caseId) {
  return CASE_FAX_FIXTURES[caseId] || CASE_FAX_FIXTURES['nadia-kowalski-ready'];
}

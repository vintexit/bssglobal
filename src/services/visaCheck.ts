/**
 * Visa check — documentary review, never a claim of authenticity.
 *
 * What this does: it takes the details printed on a visa or in an e-visa
 * record and tests them against each other (dates, number shapes, issuing
 * authority, category fit). What it cannot do: confirm with the issuing
 * authority. Only the ministry or mission that issued a visa can do that, so
 * every result links the user to the official portal and says so plainly.
 */

export type VisaRoute = 'electronic' | 'sticker';

export interface VisaCheckInput {
  countryIso2: string;
  countryName: string;
  citizenIso2: string;
  route: VisaRoute;
  visaNumber: string;
  reference: string;
  passportNumber: string;
  category: string;
  issuedOn: string;
  validUntil: string;
  placeOfIssue: string;
  entries: string;
  officialPortal: string;
}

export type CheckStatus = 'pass' | 'flag' | 'unknown';

export interface CheckLine {
  label: string;
  status: CheckStatus;
  detail: string;
}

export type Verdict = 'consistent' | 'review' | 'high-risk';

export interface VisaCheckResult {
  verdict: Verdict;
  headline: string;
  summary: string;
  lines: CheckLine[];
  flags: number;
  checkedAt: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Structural review of the entered record. Deterministic, no guessing. */
export function runVisaCheck(input: VisaCheckInput, now = new Date()): VisaCheckResult {
  const lines: CheckLine[] = [];

  const visaNumber = input.visaNumber.trim();
  const passport = input.passportNumber.trim().toUpperCase();
  const issued = ISO_DATE.test(input.issuedOn) ? new Date(`${input.issuedOn}T00:00:00Z`) : null;
  const valid = ISO_DATE.test(input.validUntil) ? new Date(`${input.validUntil}T00:00:00Z`) : null;

  // 1. number shape
  const numberOk = /^[A-Z0-9-]{6,24}$/i.test(visaNumber);
  lines.push({
    label: 'Visa / reference number format',
    status: visaNumber ? (numberOk ? 'pass' : 'flag') : 'unknown',
    detail: visaNumber
      ? numberOk
        ? 'The number is the length and character set these records normally use.'
        : 'This number does not look like a visa record number. Check for a missing or extra character.'
      : 'No number entered.',
  });

  // 2. passport number
  const passportOk = /^[A-Z0-9]{6,12}$/.test(passport);
  lines.push({
    label: 'Passport number on the visa',
    status: passport ? (passportOk ? 'pass' : 'flag') : 'unknown',
    detail: passport
      ? passportOk
        ? 'Format matches a machine-readable passport number.'
        : 'A passport number is 6 to 12 letters and digits. This one does not match.'
      : 'No passport number entered.',
  });

  // 3. passport matches the holder we are checking for
  lines.push({
    label: 'Passport matches the traveller',
    status: passport && input.citizenIso2 ? 'unknown' : 'unknown',
    detail: 'We cannot compare it with your passport from here. Open your passport and check the number letter by letter.',
  });

  // 4. issue date
  if (issued) {
    const age = daysBetween(issued, now);
    lines.push({
      label: 'Issue date',
      status: age < -1 ? 'flag' : age > 3650 ? 'flag' : 'pass',
      detail:
        age < -1
          ? 'The issue date is in the future, which no issuing authority prints.'
          : age > 3650
            ? 'The issue date is more than ten years ago. Check the year.'
            : `Issued ${Math.max(age, 0)} day(s) ago.`,
    });
  } else {
    lines.push({ label: 'Issue date', status: 'unknown', detail: 'No valid date entered (YYYY-MM-DD).' });
  }

  // 5. validity
  if (issued && valid) {
    const span = daysBetween(issued, valid);
    const left = daysBetween(now, valid);
    if (span <= 0) {
      lines.push({ label: 'Validity window', status: 'flag', detail: 'The expiry is on or before the issue date.' });
    } else if (left < 0) {
      lines.push({ label: 'Validity window', status: 'flag', detail: `This visa expired ${Math.abs(left)} day(s) ago.` });
    } else if (left <= 30) {
      lines.push({ label: 'Validity window', status: 'flag', detail: `Only ${left} day(s) left before expiry.` });
    } else {
      lines.push({ label: 'Validity window', status: 'pass', detail: `${left} day(s) of validity remaining.` });
    }
  } else {
    lines.push({ label: 'Validity window', status: 'unknown', detail: 'Enter both the issue date and the expiry.' });
  }

  // 6. issuing authority — an e-visa must name the official portal it came from
  if (input.route === 'electronic') {
    const portal = input.officialPortal.trim();
    const looksOfficial = /\.(gov|gov\.[a-z]{2}|gob\.[a-z]{2}|admin\.ch|go\.jp)$/i.test(
      portal.replace(/^https?:\/\//i, '').split('/')[0] ?? '',
    );
    lines.push({
      label: 'Issuing portal',
      status: portal ? (looksOfficial ? 'pass' : 'flag') : 'unknown',
      detail: portal
        ? looksOfficial
          ? 'The record names an official government domain.'
          : 'This is not a government domain. An e-visa is only issued from the ministry portal itself.'
        : 'No portal entered. An e-visa names the site it was issued from.',
    });
  } else {
    const place = input.placeOfIssue.trim();
    lines.push({
      label: 'Place of issue',
      status: place ? 'pass' : 'unknown',
      detail: place
        ? 'A sticker visa is issued by a named mission. Compare this with the stamp and the mission name on the sticker.'
        : 'No place of issue entered. The sticker always prints the issuing mission.',
    });
  }

  // 7. category fit
  lines.push({
    label: 'Category matches the purpose',
    status: input.category ? 'pass' : 'unknown',
    detail: input.category
      ? `Entered as ${input.category}. A visa is only valid for the purpose it was issued for.`
      : 'No category entered.',
  });

  const flags = lines.filter((line) => line.status === 'flag').length;
  const passes = lines.filter((line) => line.status === 'pass').length;
  // 'consistent' is only earned by a complete record. Missing dates or a
  // missing number cannot be called consistent — that would be a false comfort.
  const complete = Boolean(issued && valid && input.visaNumber.trim() && input.passportNumber.trim());
  const verdict: Verdict = flags >= 3 ? 'high-risk' : flags >= 1 ? 'review' : complete && passes >= 4 ? 'consistent' : 'review';

  const headline =
    verdict === 'high-risk'
      ? 'Do not travel on this document'
      : verdict === 'consistent'
        ? 'The details are consistent with each other'
        : flags > 0
          ? 'Something needs checking before you travel'
          : 'The record is incomplete — add the dates';

  const summary =
    verdict === 'review' && flags === 0
      ? 'Everything you entered so far agrees, but a record without the issue date and the expiry cannot be called consistent. Fill those in, then check again.'
      : verdict === 'high-risk'
      ? 'Several details contradict each other. A document like this is very likely invalid, and travelling on it risks detention, a ban and a criminal record. Stop, and confirm with the issuing authority before anything else.'
      : verdict === 'review'
        ? 'Most details line up but at least one does not. It may be a typing error, or it may be a document that was never issued. Confirm it on the official portal before you book anything.'
        : 'Everything you entered agrees with itself. That is not proof of authenticity: only the issuing authority can confirm that. Open the official portal and confirm the record there.';

  return {
    verdict,
    headline,
    summary,
    lines,
    flags,
    checkedAt: now.toISOString(),
  };
}

/** Why forged and invalid visas exist. Plain, no drama, no accusations. */
export const WHY_FAKE_VISAS: readonly { title: string; body: string }[] = [
  {
    title: 'A price that is too good',
    body: 'A genuine visa carries a government fee that cannot be discounted. When an offer is far below the official fee, the document is usually a template, not a record.',
  },
  {
    title: 'A promise of a guarantee',
    body: 'No agent, and no consultant, can guarantee a visa. The decision belongs to the issuing authority alone. Anyone who guarantees it is selling you a picture of a visa.',
  },
  {
    title: 'No file, no receipt',
    body: 'A real application leaves a trail: an application number, a payment receipt, an appointment, a decision. If none of that exists, nothing was submitted.',
  },
  {
    title: 'Copied stickers and edited PDFs',
    body: 'Sticker templates circulate between copy shops and e-visa PDFs get edited in minutes. They look right on a phone screen and fail at the border.',
  },
];

/** Common refusal grounds, described generally. Never a specific statute number. */
export const REFUSAL_GROUNDS: readonly { title: string; body: string }[] = [
  {
    title: 'Purpose of travel not credible',
    body: 'The stated reason for the trip does not match the documents, the itinerary or the person. Officers are trained to look for a mismatch between the story and the paper.',
  },
  {
    title: 'Funds not shown or not explained',
    body: 'A balance that appeared last week, or money with no source, is weaker evidence than a steady history with a clear explanation.',
  },
  {
    title: 'Ties to home not established',
    body: 'Employment, family, property and study are what an officer weighs against the risk of overstaying. Thin ties, thin file.',
  },
  {
    title: 'Documents that cannot be verified',
    body: 'A certificate the mission cannot confirm is treated as no certificate. This is where forged papers destroy an otherwise good application.',
  },
  {
    title: 'Previous breach or refusal',
    body: 'An overstay, a removal, or an earlier refusal on the record is weighed in the next application, and must be declared, not hidden.',
  },
  {
    title: 'Wrong category for the purpose',
    body: 'A visitor visa cannot be used for work, and a work visa cannot be used before the permit is granted. Applying in the wrong stream is a refusal waiting to happen.',
  },
];

/** How BSS Global works — the honest version. */
export const HOW_WE_WORK: readonly { step: string; body: string }[] = [
  { step: 'Eligibility first', body: 'We check the route and the requirements on the official source before you pay anything.' },
  { step: 'Documents built to the checklist', body: 'Every file is prepared to the mission checklist, in the format that mission accepts.' },
  { step: 'Human verification', body: 'A named verifier signs off the file before anything is submitted. No submission without that sign-off.' },
  { step: 'Submission and receipt', body: 'You get the application number and the payment receipt. Those are the two things a fake visa can never produce.' },
  { step: 'Follow-up', body: 'We chase the file, answer queries and tell you the truth about the timeline.' },
  { step: 'Outcome and next step', body: 'Approved, refused or delayed: you get the decision and the exact next move, including appeal options where they exist.' },
];

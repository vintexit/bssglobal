/**
 * The visa brief as a real PDF, generated in the browser.
 *
 * It carries the same honesty as the screen: the documentary result, what we
 * could not verify, the refusal grounds and how we work. Nothing in it claims
 * an authenticity we cannot prove.
 */
import { jsPDF } from 'jspdf';
import type { CheckRequest } from '@/services/visaCheckQueue';
import { VERDICT_LABELS } from '@/services/visaCheckQueue';
import type { VisaCheckInput, VisaCheckResult } from '@/services/visaCheck';
import { HOW_WE_WORK, REFUSAL_GROUNDS, WHY_FAKE_VISAS } from '@/services/visaCheck';

const MARGIN = 48;
const WIDTH = 595.28;
const BOTTOM = 780;

export function downloadVisaBrief(input: VisaCheckInput, result: VisaCheckResult, holder: string): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = MARGIN;

  const ensure = (needed: number) => {
    if (y + needed > BOTTOM) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const heading = (text: string) => {
    ensure(34);
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(11, 37, 69);
    doc.text(text, MARGIN, y);
    y += 6;
    doc.setDrawColor(225, 232, 242);
    doc.line(MARGIN, y, WIDTH - MARGIN, y);
    y += 14;
  };

  const body = (text: string, size = 9.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(size);
    doc.setTextColor(40, 52, 70);
    const lines = doc.splitTextToSize(text, WIDTH - MARGIN * 2) as string[];
    for (const line of lines) {
      ensure(14);
      doc.text(line, MARGIN, y);
      y += 13;
    }
  };

  const item = (title: string, text: string) => {
    ensure(30);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(11, 37, 69);
    doc.text(`•  ${title}`, MARGIN, y);
    y += 12;
    body(text, 9.2);
    y += 3;
  };

  // ── header ────────────────────────────────────────────────
  doc.setFillColor(11, 37, 69);
  doc.rect(0, 0, WIDTH, 86, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text('BSS GLOBAL', MARGIN, 38);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(190, 210, 235);
  doc.text('Visa · Travel · Concierge', MARGIN, 54);
  doc.text('Visa check brief', MARGIN, 68);
  y = 116;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(11, 37, 69);
  doc.text(result.headline, MARGIN, y);
  y += 18;
  body(result.summary);

  heading('What was checked');
  body(
    `Destination ${input.countryName} (${input.countryIso2}) · Route ${
      input.route === 'electronic' ? 'electronic (e-visa / ETA)' : 'sticker visa at the mission'
    } · Traveller ${holder || 'not signed in'}`,
    9.2,
  );
  y += 4;
  for (const line of result.lines) {
    item(`${line.label} — ${line.status === 'pass' ? 'consistent' : line.status === 'flag' ? 'flagged' : 'not checked'}`, line.detail);
  }

  heading('What this check cannot do');
  body(
    'Only the authority that issued a visa can confirm it. This brief reviews the details you entered against each other; it is not an embassy verification. Before you travel, confirm the record on the official portal for that destination, and never rely on a screenshot.',
  );

  heading('Why forged or invalid visas exist');
  for (const entry of WHY_FAKE_VISAS) item(entry.title, entry.body);

  heading('Why visas are refused');
  for (const entry of REFUSAL_GROUNDS) item(entry.title, entry.body);
  body(
    'A refusal letter cites the exact provision the officer used. Send us the letter and we map each ground to the fix, in order.',
  );

  heading('How we work');
  for (const entry of HOW_WE_WORK) item(entry.step, entry.body);
  body(
    'We do not sell guarantees. We prepare the file to the checklist, a named verifier signs it off, and you receive the application number and the payment receipt.',
  );

  heading('Next step');
  body(
    `Book the check for ${input.countryName} with a BSS Global consultant, or start the application from the Check tab. Fees are quoted in writing before anything is submitted.`,
  );

  y += 6;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8);
  doc.setTextColor(120, 132, 150);
  doc.text(
    `Generated ${new Date(result.checkedAt).toLocaleString('en-GB')} · bssglobal.vercel.app · support@bssglobal.app`,
    MARGIN,
    Math.min(y, BOTTOM),
  );

  doc.save(`BSS-Global-visa-brief-${input.countryIso2}-${new Date(result.checkedAt).toISOString().slice(0, 10)}.pdf`);
}

/**
 * The brief for a queued check, written once an agent has opened the issuing
 * authority's own site and recorded what it showed. Same honesty rules: the
 * verdict is what the official record showed, never our own opinion of it.
 */
export function downloadCheckOutcomeBrief(request: CheckRequest): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const width = 595 - margin * 2;
  let y = margin;

  const line = (text: string, size = 10.5, gap = 15, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    const parts = doc.splitTextToSize(text, width) as string[];
    for (const part of parts) {
      if (y > 790) {
        doc.addPage();
        y = margin;
      }
      doc.text(part, margin, y);
      y += gap;
    }
  };

  line('BSS Global — visa check brief', 17, 24, true);
  line(`Destination: ${request.countryName} (${request.countryIso2})`, 10.5);
  line(`Route: ${request.route === 'electronic' ? 'Electronic visa' : 'Sticker visa'}`, 10.5);
  line(`Visa / reference: ${request.visaNumber || request.reference || '—'}`, 10.5);
  line(`Passport on the document: ${request.passportNumber || '—'}`, 10.5);
  line(`Requested by: ${request.userName} <${request.userEmail}>`, 10.5);
  line(`Uploaded file: ${request.fileName || '—'}`, 10.5, 22);

  const outcome = request.outcome;
  if (outcome) {
    line('What the issuing authority showed', 12.5, 18, true);
    line(VERDICT_LABELS[outcome.verdict], 11, 16);
    line(`Checked on ${new Date(outcome.checkedAt).toLocaleString()} by ${outcome.checkedBy}`, 9.5, 16);
    line(`Official record opened: ${outcome.officialUrl || 'not recorded'}`, 9.5, 16);
    if (outcome.note.trim()) line(outcome.note.trim(), 10.5, 20);
  } else {
    line('Status', 12.5, 18, true);
    line('This request is still in the queue, so there is no result to report yet.', 10.5, 20);
  }

  line('What we can and cannot say', 12.5, 18, true);
  line(
    'We report what the issuing authority\u2019s own record showed at the time of the check. We cannot certify a document, and a visa can still be cancelled after it is issued. If anything here disagrees with your document, treat the official record as correct.',
    10.5,
    16,
  );

  line('Why visas are refused', 12.5, 18, true);
  for (const ground of REFUSAL_GROUNDS) line(`• ${ground.title} — ${ground.body}`, 10, 14);

  line('How we work', 12.5, 18, true);
  for (const step of HOW_WE_WORK) line(`${step.step} — ${step.body}`, 10, 14);

  y += 6;
  line(`Generated ${new Date().toLocaleString()} · bssglobal.app`, 9, 12);

  doc.save(`BSS-Global-visa-check-${request.countryIso2}-${request.id}.pdf`);
}

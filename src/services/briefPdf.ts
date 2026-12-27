/**
 * The visa brief as a real PDF, generated in the browser.
 *
 * It carries the same honesty as the screen: the documentary result, what we
 * could not verify, the refusal grounds and how we work. Nothing in it claims
 * an authenticity we cannot prove.
 */
import { jsPDF } from 'jspdf';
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

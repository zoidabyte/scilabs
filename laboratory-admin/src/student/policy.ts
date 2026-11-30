/** Bump a version whenever its wording changes, so you can tell which version a student agreed to. */
export const POLICY_VERSION = '1.0';
export const LAB_POLICY_VERSION = '1.0';

export type PolicyKind = 'borrow' | 'lab';

/* ---------- Borrowing apparatus ---------- */

export const POLICY_TITLE = 'Laboratory Borrowing Policy';

export const POLICY_CLAUSES: string[] = [
  'Borrowed apparatus must be used only for the stated school purpose and handled with care.',
  'All apparatus must be returned to the laboratory on or before the date it is needed, in the condition it was received.',
  'Apparatus that is lost, damaged through misuse or negligence, or not returned must be replaced with an equivalent item or repaired at the borrower’s expense, as determined by the Science Department.',
  'Failure to return apparatus by the due date will be reported to the laboratory administrator and may result in a requirement to replace the item.',
  'Repeated late returns or damage may result in restricted or suspended borrowing privileges.',
  'The Science Department may update this policy. The version you agree to is recorded with your request.',
];

export const POLICY_AGREE_LABEL =
  'I have read and agree to the Laboratory Borrowing Policy, including the replacement of lost, damaged or unreturned apparatus.';

/* ---------- Using a laboratory ---------- */

export const LAB_POLICY_TITLE = 'Laboratory Use Policy';

export const LAB_POLICY_CLAUSES: string[] = [
  'Proper personal protective equipment (PPE) is required at all times inside the laboratory. This includes a laboratory gown or coat, closed shoes, and safety goggles and gloves whenever the activity requires them. Long hair must be tied back.',
  'Laboratory work must be carried out only with the knowledge and supervision of the teacher or laboratory in-charge. Follow all safety instructions and the procedure for your activity.',
  'Eating, drinking, running and horseplay are not allowed in the laboratory.',
  'Use equipment and chemicals only for the stated purpose and handle them with care. Do not remove any apparatus, chemicals or materials from the laboratory without permission.',
  'Report any spill, accident, injury or unsafe condition to your teacher or the laboratory in-charge immediately.',
  'Anything broken or damaged during your reservation must be reported right away and replaced with an equivalent item or repaired at the borrower’s expense, as determined by the Science Department. If you made the reservation as a group, all listed members are jointly responsible.',
  'Before leaving, clean up: wash and return all apparatus to its proper place, wipe down work surfaces, dispose of waste in the proper containers, switch off equipment, gas and water, and wash your hands. Leave the laboratory as clean as you found it.',
  'Failure to follow this policy may result in your session being stopped and in restricted or suspended laboratory privileges.',
  'The Science Department may update this policy. The version you agree to is recorded with your reservation.',
];

export const LAB_POLICY_AGREE_LABEL =
  'I have read and agree to the Laboratory Use Policy, including wearing proper PPE, cleaning up after use, and replacing anything I break or damage.';

/* ---------- Shared ---------- */

export const POLICIES: Record<
  PolicyKind,
  { title: string; clauses: string[]; agreeLabel: string; version: string; checkboxId: string }
> = {
  borrow: {
    title: POLICY_TITLE,
    clauses: POLICY_CLAUSES,
    agreeLabel: POLICY_AGREE_LABEL,
    version: POLICY_VERSION,
    checkboxId: 'borrow-policy',
  },
  lab: {
    title: LAB_POLICY_TITLE,
    clauses: LAB_POLICY_CLAUSES,
    agreeLabel: LAB_POLICY_AGREE_LABEL,
    version: LAB_POLICY_VERSION,
    checkboxId: 'lab-policy',
  },
};

/** What gets saved on the request when the student ticks the box. */
export const policyAcceptance = (kind: PolicyKind = 'borrow') => ({
  version: POLICIES[kind].version,
  at: new Date().toISOString(),
});
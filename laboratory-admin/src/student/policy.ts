/** Bump POLICY_VERSION whenever the wording below changes, so you can tell which version a student agreed to. */
export const POLICY_VERSION = '1.0';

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

/** What gets saved on the request when the student ticks the box. */
export const policyAcceptance = () => ({ version: POLICY_VERSION, at: new Date().toISOString() });
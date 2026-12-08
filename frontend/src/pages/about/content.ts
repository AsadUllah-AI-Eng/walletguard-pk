// Static text for the About page. Any number shown on that page comes from the API, not from here.

export const PROJECT = {
  title:
    "Random Forest Fraud Detection with a Shared Blockchain Fraud Registry and Smart-Contract Payment Holds for Mobile-Wallet Transfers in Pakistan",
  author: "Asad Ullah",
  studentId: "70202130",
  programme: "MS Applied AI & Data Analytics",
  school: "Lahore Business School, The University of Lahore",
  course: "Foundations of Blockchain and Digital Transformation (MGT16503)",
  instructor: "Dr Muhammad Umar Nasir",
  date: "December 2026",
} as const;

export const PROBLEM = [
  "Mobile-wallet transfers in Pakistan settle instantly, so money sent to a scammer is usually cashed out before the victim can report it.",
  "Each bank and wallet sees only its own customers, so a receiver already confirmed as fraudulent at one provider can keep collecting money at another.",
] as const;

export const THEORY =
  "Routine Activity Theory: fraud happens when a motivated offender meets a suitable target without a capable guardian; here the model, the shared registry and the payment hold together act as that guardian.";

export interface Stakeholder {
  name: string;
  role: string;
  gain: string;
  concern: string;
}

export const STAKEHOLDERS: readonly Stakeholder[] = [
  {
    name: "Customers",
    role: "Send and receive money through their wallets.",
    gain: "A risky transfer can be stopped before the money is cashed out.",
    concern: "Genuine transfers delayed by a hold; how their data is shared.",
  },
  {
    name: "Banks, MFBs and EMIs",
    role: "Score transfers, apply the hold and write to the shared registry as validators.",
    gain: "See receivers confirmed as fraud at other providers, not just their own.",
    concern: "False holds that annoy customers; liability and governance of shared data.",
  },
  {
    name: "Fraud analysts",
    role: "Review every held transfer and confirm or clear it.",
    gain: "Alerts that come with a risk score and a stated reason.",
    concern: "Alert volume; holds they cannot explain to a customer.",
  },
  {
    name: "State Bank of Pakistan",
    role: "Regulator; observer of the permissioned chain.",
    gain: "An industry-wide, tamper-evident record of flags, holds and corrections.",
    concern: "Consumer protection, data protection and a fair route off the registry.",
  },
  {
    name: "NCCIA",
    role: "Investigates cyber-enabled financial crime.",
    gain: "An audit trail of which receivers were flagged, when and by whom.",
    concern: "Lawful access: hashes identify a person only through the provider that holds the account.",
  },
  {
    name: "Telecom operators and agents",
    role: "Issue SIMs behind wallet accounts; agents handle cash-out.",
    gain: "Fewer mule accounts cashing out through their outlets.",
    concern: "Extra checks slowing service; being blamed for accounts they registered.",
  },
];

export const RESPONSIBLE_USE: readonly { title: string; body: string }[] = [
  {
    title: "Salted hashes are pseudonymous, not anonymous",
    body: "Account IDs are stored only as salted SHA-256 hashes, but any consortium member with the shared salt can hash an ID and check it. The salt must be protected like a key, and the registry treated as personal data.",
  },
  {
    title: "A registry match is a review signal, not a blacklist",
    body: "The refined rule holds a registry match only when the model also sees some risk, so an account is not frozen just because it was once listed.",
  },
  {
    title: "Delisting and appeal",
    body: "Nothing is deleted from the chain. A cleared account is delisted with a new block that records the reason and who approved it, so the correction is as auditable as the flag. Customers need a clear route to ask for that review.",
  },
  {
    title: "A person reviews every hold",
    body: "The contract only pauses a transfer. A fraud analyst decides whether to release it or confirm fraud, and only a confirmed case adds the receiver to the registry.",
  },
];

export const LIMITATIONS: readonly { title: string; body: string }[] = [
  {
    title: "Synthetic, non-Pakistani data",
    body: "PaySim simulates a mobile-money service in an African country. It is not data from Pakistani wallets, and its amounts are not in PKR.",
  },
  {
    title: "Fairness could not be tested",
    body: "PaySim has no demographics, so the study could not check whether holds fall more heavily on some groups of customers.",
  },
  {
    title: "A hash chain, not a distributed network",
    body: "The registry is a Python hash chain with rotating validators. It shows tamper evidence and auditability, not consensus, networking or performance across real institutions.",
  },
];

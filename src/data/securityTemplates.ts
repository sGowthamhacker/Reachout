import { EmailTemplate } from '../types';

export const DEFAULT_SECURITY_TEMPLATES: EmailTemplate[] = [
  {
    id: 'temp-vdp-inquiry-gowtham',
    name: 'VDP/Bug Bounty Program Inquiry',
    subject: 'Inquiry regarding Vulnerability Disclosure / Bug Bounty Program',
    body: `Hello Security Team,

My name is Gowtham S, an independent security researcher. I would like to know if you run a Bug Bounty or Vulnerability Disclosure Program. If available, I request permission to perform security testing within scope.

Please share details on in-scope assets, disclosure guidelines, and rewards. I will ensure responsible testing and coordinated disclosure.

Best Regards,
Gowtham S
Security Researcher`,
    category: 'Bug Bounty',
    createdAt: new Date().toISOString()
  },
  {
    id: 'temp-vdp-secure-report-gowtham',
    name: 'Secure Channel Request (Vulnerability Report)',
    subject: 'Security Inquiry: Request for secure reporting channel / PGP Key',
    body: `Hello Security Team,

I am Gowtham S, an independent security researcher. I have identified a security vulnerability in one of your public-facing systems. To ensure safe and responsible disclosure, I would like to report this information through a secure channel.

Could you please provide a PGP public key or a secure portal where I can submit the vulnerability details and step-by-step reproduction steps safely?

I look forward to your response so we can secure this issue together.

Best Regards,
Gowtham S
Security Researcher`,
    category: 'Bug Bounty',
    createdAt: new Date().toISOString()
  },
  {
    id: 'temp-vdp-safe-harbor-gowtham',
    name: 'Safe Harbor & Testing Permission',
    subject: 'Request for Authorization to Conduct Security Testing (Safe Harbor)',
    body: `Hello Security Team,

My name is Gowtham S, a security researcher. I have been analyzing your public-facing assets and would like to conduct deeper security assessments on your web applications.

In order to proceed responsibly, I request explicit permission or a Safe Harbor assurance ensuring that my testing and disclosures will not lead to legal actions, provided I adhere to industry-standard responsible disclosure guidelines.

If you agree, please let me know any specific exclusions or automated testing speed limits (rate-limiting) you would like me to observe.

Best Regards,
Gowtham S
Security Researcher`,
    category: 'Bug Bounty',
    createdAt: new Date().toISOString()
  },
  {
    id: 'temp-vdp-outofscope-gowtham',
    name: 'Out-of-Scope Asset Scope Request',
    subject: 'Scope Expansion Inquiry: Permission to test newly acquired / out-of-scope assets',
    body: `Hello Security Team,

I am Gowtham S, security researcher. While reviewing your existing Bug Bounty scope, I noticed that several interesting assets (such as target endpoints/new subdomains) are currently marked as out-of-scope.

I would like to ask if there is any chance you might authorize security testing on these assets under the same disclosure and safe harbor rules as your main scope, or if there is a plan to move them into the active testing program in the near future.

I will hold off on any active scanning of these assets until I receive your guidance.

Best Regards,
Gowtham S
Security Researcher`,
    category: 'Bug Bounty',
    createdAt: new Date().toISOString()
  },
  {
    id: 'temp-vdp-followup-gowtham',
    name: 'Vulnerability Report Follow-Up',
    subject: 'Follow-up Inquiry: Triage update on pending security submission',
    body: `Hello Security Team,

I hope this message finds you well. I am Gowtham S, checking in on the status of the security vulnerability report I submitted recently regarding your application.

I wanted to follow up and see if the issue has been successfully reproduced by your team, triaged, and if there is an estimated timeline for the fix.

I remain at your disposal should you require further proof-of-concept details, additional code walk-throughs, or logs.

Best Regards,
Gowtham S
Security Researcher`,
    category: 'Bug Bounty',
    createdAt: new Date().toISOString()
  }
];

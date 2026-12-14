export const domains = [
  {
    name: 'Software Development',
    icon: 'code',
    description: 'Build and maintain software products across web, mobile, and distributed systems.',
    roles: [
      ['Software Engineer', ['programming fundamentals', 'testing', 'problem solving']],
      ['Frontend Developer', ['JavaScript', 'React', 'accessibility']],
      ['Backend Developer', ['API design', 'databases', 'security']],
      ['Full-Stack Developer', ['frontend development', 'backend development', 'integration testing']],
      ['Mobile App Developer', ['mobile architecture', 'API integration', 'mobile testing']],
    ],
  },
  {
    name: 'Programming & Languages',
    icon: 'braces',
    description: 'Apply programming languages, runtime behavior, and language-specific tooling.',
    roles: [
      ['Python Developer', ['Python', 'packages and environments', 'automated testing']],
      ['Java Developer', ['Java', 'JVM fundamentals', 'application testing']],
      ['JavaScript and TypeScript Developer', ['JavaScript', 'TypeScript', 'asynchronous programming']],
      ['C and C++ Developer', ['C and C++', 'memory management', 'systems programming']],
      ['Go Developer', ['Go', 'concurrency', 'service development']],
    ],
  },
  {
    name: 'Data & Analytics',
    icon: 'chart',
    description: 'Transform, analyze, and communicate trustworthy data for decisions.',
    roles: [
      ['Data Analyst', ['SQL', 'data cleaning', 'statistical reasoning']],
      ['Data Scientist', ['statistics', 'machine learning', 'experimental design']],
      ['Data Engineer', ['data pipelines', 'distributed processing', 'data quality']],
      ['Business Intelligence Analyst', ['analytics modeling', 'dashboards', 'stakeholder communication']],
      ['Analytics Engineer', ['data modeling', 'SQL transformations', 'testing data models']],
    ],
  },
  {
    name: 'Artificial Intelligence & Machine Learning',
    icon: 'brain',
    description: 'Design, evaluate, and operate machine-learning and AI systems responsibly.',
    roles: [
      ['Machine Learning Engineer', ['feature engineering', 'model evaluation', 'deployment']],
      ['AI Engineer', ['AI application design', 'model integration', 'evaluation']],
      ['NLP Engineer', ['language processing', 'text evaluation', 'model deployment']],
      ['Computer Vision Engineer', ['image processing', 'model evaluation', 'inference optimization']],
      ['MLOps Engineer', ['model pipelines', 'monitoring', 'reproducible deployments']],
    ],
  },
  {
    name: 'Software Testing & Quality Assurance',
    icon: 'check',
    description: 'Improve software quality through risk-based testing and reliable release practices.',
    roles: [
      ['QA Engineer', ['test planning', 'defect analysis', 'release quality']],
      ['Test Automation Engineer', ['automation frameworks', 'API testing', 'CI pipelines']],
      ['Manual Test Engineer', ['test design', 'exploratory testing', 'defect reporting']],
      ['Performance Test Engineer', ['load testing', 'performance analysis', 'capacity planning']],
      ['Software Development Engineer in Test', ['test architecture', 'programming', 'continuous testing']],
    ],
  },
  {
    name: 'Cloud Computing & DevOps',
    icon: 'cloud',
    description: 'Build, deploy, and operate resilient cloud infrastructure and delivery systems.',
    roles: [
      ['Cloud Engineer', ['cloud networking', 'identity and access', 'infrastructure as code']],
      ['DevOps Engineer', ['CI/CD', 'containers', 'observability']],
      ['Site Reliability Engineer', ['service reliability', 'incident response', 'automation']],
      ['Platform Engineer', ['developer platforms', 'Kubernetes', 'self-service tooling']],
      ['Cloud Architect', ['cloud architecture', 'security design', 'cost optimization']],
    ],
  },
  {
    name: 'Cybersecurity & Networking',
    icon: 'shield',
    description: 'Protect systems, investigate security events, and maintain secure networks.',
    roles: [
      ['Cybersecurity Analyst', ['security monitoring', 'risk analysis', 'incident handling']],
      ['Security Engineer', ['secure design', 'security automation', 'threat modeling']],
      ['Penetration Tester', ['authorized security testing', 'evidence handling', 'remediation reporting']],
      ['Network Engineer', ['routing and switching', 'network security', 'troubleshooting']],
      ['Security Operations Center Analyst', ['alert triage', 'log analysis', 'incident escalation']],
    ],
  },
  {
    name: 'Database & Infrastructure',
    icon: 'database',
    description: 'Design, administer, and maintain dependable data and infrastructure platforms.',
    roles: [
      ['Database Administrator', ['backup and recovery', 'query tuning', 'access control']],
      ['Database Engineer', ['schema design', 'data reliability', 'database automation']],
      ['Cloud Database Engineer', ['managed databases', 'availability', 'cloud security']],
      ['Systems Administrator', ['operating systems', 'identity management', 'automation']],
      ['Infrastructure Engineer', ['infrastructure as code', 'capacity planning', 'resilience']],
    ],
  },
  {
    name: 'UI/UX & Product Design',
    icon: 'palette',
    description: 'Research user needs and design accessible, coherent digital product experiences.',
    roles: [
      ['UX Designer', ['user research', 'interaction design', 'usability testing']],
      ['UI Designer', ['visual systems', 'layout design', 'accessibility']],
      ['Product Designer', ['product discovery', 'prototyping', 'design validation']],
      ['UX Researcher', ['research planning', 'qualitative analysis', 'research communication']],
      ['Design Systems Designer', ['design tokens', 'component patterns', 'system governance']],
    ],
  },
  {
    name: 'Enterprise & Business IT',
    icon: 'building',
    description: 'Connect enterprise technology, business processes, and user needs.',
    roles: [
      ['Business Analyst', ['requirements analysis', 'process modeling', 'stakeholder facilitation']],
      ['IT Support Specialist', ['incident triage', 'endpoint support', 'clear communication']],
      ['Systems Analyst', ['systems analysis', 'integration requirements', 'technical documentation']],
      ['ERP Consultant', ['enterprise workflows', 'system configuration', 'change management']],
      ['Solutions Architect', ['solution design', 'integration patterns', 'technical trade-offs']],
    ],
  },
];

export const chapterDefinitions = [
  ['role-foundations', 'Role Foundations', 'Core concepts, responsibilities, and vocabulary for the role.'],
  ['tools-and-practices', 'Tools and Practices', 'Common tools, workflows, and engineering practices.'],
  ['applied-problem-solving', 'Applied Problem Solving', 'Practical scenarios and structured problem solving.'],
  ['quality-and-tradeoffs', 'Quality and Trade-offs', 'Validation, reliability, and technical decision making.'],
  ['career-conversations', 'Career Conversations', 'Communication, collaboration, and professional growth.'],
];

export const commonInterviewModules = [
  {
    slug: 'hr-interview',
    type: 'hr',
    question: 'What motivates you to pursue this role, and what are you looking for in your next team?',
    expectedAnswer: "A clear connection between the candidate's goals, relevant experience, and the role, with realistic expectations for collaboration and growth.",
    evaluationCriteria: ['Explains role-specific motivation', 'Connects experience to the role', 'Describes relevant team or growth preferences'],
  },
  {
    slug: 'behavioral-interview',
    type: 'behavioral',
    question: 'Tell me about a time you had to resolve a disagreement with a teammate. What did you do and what was the result?',
    expectedAnswer: 'A specific situation, the candidate’s actions, respectful communication, and an outcome or lesson.',
    evaluationCriteria: ['Uses a specific example', 'Explains personal actions', 'States the outcome or learning'],
  },
  {
    slug: 'self-introduction',
    type: 'self_introduction',
    question: 'Please introduce yourself and highlight the experience most relevant to this role.',
    expectedAnswer: 'A concise introduction that connects relevant experience, strengths, and interest in the selected role.',
    evaluationCriteria: ['Provides a concise overview', 'Highlights relevant experience', 'Connects background to the selected role'],
  },
  {
    slug: 'communication-skills',
    type: 'communication',
    question: 'How would you explain a complex technical issue to a stakeholder who is not familiar with the technology?',
    expectedAnswer: 'An audience-aware explanation, a clear summary of impact, and an appropriate next step or check for understanding.',
    evaluationCriteria: ['Adapts language to the audience', 'Explains impact clearly', 'Confirms understanding or proposes a next step'],
  },
  {
    slug: 'resume-based-interview',
    type: 'resume_based',
    question: 'Choose one experience from your resume that best prepares you for this role. What was your contribution?',
    expectedAnswer: 'A resume-grounded example with the candidate’s responsibilities, actions, and measurable or observable results.',
    evaluationCriteria: ['Uses a concrete experience', 'Distinguishes personal contribution', 'Explains outcome or impact'],
  },
  {
    slug: 'project-explanation',
    type: 'project_explanation',
    question: 'Explain a project you worked on, including its goal, your design decisions, and the result.',
    expectedAnswer: 'The project context, the candidate’s role, reasoned design choices, and an outcome or lesson.',
    evaluationCriteria: ['States the project goal and context', 'Explains personal decisions and trade-offs', 'Describes outcome or learning'],
  },
];

export const roleQuestionTemplates = [
  ({ role, skill }) => ({
    question: `What fundamentals should a ${role} understand about ${skill}, and when would you apply them?`,
    expectedAnswer: `A ${role} should explain the core concepts of ${skill}, describe an appropriate use case, and identify relevant constraints.`,
    evaluationCriteria: [`Explains core ${skill} concepts`, 'Gives an appropriate use case', 'Identifies constraints or trade-offs'],
  }),
  ({ role, skill }) => ({
    question: `How would you troubleshoot a failure involving ${skill} in a ${role} project?`,
    expectedAnswer: `A ${role} should reproduce the issue, gather evidence related to ${skill}, isolate likely causes, test a fix, and verify the outcome.`,
    evaluationCriteria: ['Uses a systematic diagnostic sequence', `Connects investigation to ${skill}`, 'Verifies the fix and considers regression risk'],
  }),
  ({ role, skill }) => ({
    question: `Describe a design or implementation decision a ${role} might make when using ${skill}. What trade-offs would you consider?`,
    expectedAnswer: `A ${role} should connect the decision to requirements, compare reasonable alternatives involving ${skill}, and explain the consequences.`,
    evaluationCriteria: ['Connects the decision to requirements', 'Compares alternatives', 'Explains consequences and trade-offs'],
  }),
  ({ role, skill }) => ({
    question: `How would you validate that work involving ${skill} is reliable and ready to deliver as a ${role}?`,
    expectedAnswer: `A ${role} should select relevant validation methods for ${skill}, consider edge cases and quality signals, and define release criteria.`,
    evaluationCriteria: ['Chooses relevant validation methods', 'Includes edge cases or quality signals', 'Defines clear completion criteria'],
  }),
  ({ role, skill }) => ({
    question: `A project requirement changes late. As a ${role}, how would you adapt your approach to ${skill} while protecting quality?`,
    expectedAnswer: `A ${role} should clarify the changed requirement, assess impact on ${skill}, communicate options, and validate the revised outcome.`,
    evaluationCriteria: ['Clarifies scope and impact', 'Communicates options and risks', 'Verifies the revised result'],
  }),
];

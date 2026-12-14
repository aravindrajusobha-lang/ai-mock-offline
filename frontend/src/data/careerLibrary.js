import {
  BarChart3,
  Brain,
  Briefcase,
  Braces,
  Bug,
  Cloud,
  Code2,
  Database,
  FileText,
  MessageCircle,
  Palette,
  Presentation,
  Shield,
  UserRound,
  Users,
} from 'lucide-react';

export function slugify(value) {
  return value
    .toLowerCase()
    .replace(/\+\+/g, ' plus plus ')
    .replace(/#/g, ' sharp ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const domainDefinitions = [
  {
    slug: 'software-development',
    title: 'Software Development',
    description: 'Build reliable applications, services, and products from idea to release.',
    icon: Code2,
    roles: [
      'Frontend Developer',
      'Backend Developer',
      'Full Stack Developer',
      'Software Engineer',
      'Mobile App Developer',
    ],
  },
  {
    slug: 'programming-languages',
    title: 'Programming & Languages',
    description: 'Strengthen language fundamentals and solve problems with confidence.',
    icon: Braces,
    roles: [
      'Python Developer',
      'Java Developer',
      'C++ Developer',
      'C# Developer',
      'JavaScript Developer',
    ],
  },
  {
    slug: 'data-analytics',
    title: 'Data & Analytics',
    description: 'Turn business questions and raw data into useful decisions.',
    icon: BarChart3,
    roles: [
      'Data Analyst',
      'Business Analyst',
      'Data Engineer',
      'BI Developer',
      'SQL Developer',
    ],
  },
  {
    slug: 'artificial-intelligence-machine-learning',
    title: 'Artificial Intelligence & Machine Learning',
    description: 'Design, train, evaluate, and responsibly apply intelligent systems.',
    icon: Brain,
    roles: [
      'AI Engineer',
      'Machine Learning Engineer',
      'NLP Engineer',
      'Computer Vision Engineer',
      'Generative AI Developer',
    ],
  },
  {
    slug: 'software-testing-quality-assurance',
    title: 'Software Testing & Quality Assurance',
    description: 'Ship dependable software through thoughtful testing and quality practices.',
    icon: Bug,
    roles: [
      'Manual Tester',
      'Automation Tester',
      'QA Engineer',
      'API Tester',
      'Performance Tester',
    ],
  },
  {
    slug: 'cloud-computing-devops',
    title: 'Cloud Computing & DevOps',
    description: 'Build, deploy, and operate resilient services across cloud platforms.',
    icon: Cloud,
    roles: [
      'DevOps Engineer',
      'AWS Cloud Engineer',
      'Azure Cloud Engineer',
      'Site Reliability Engineer',
      'Cloud Support Engineer',
    ],
  },
  {
    slug: 'cybersecurity-networking',
    title: 'Cybersecurity & Networking',
    description: 'Protect systems, investigate threats, and keep networks connected.',
    icon: Shield,
    roles: [
      'Security Analyst',
      'Penetration Tester',
      'Network Engineer',
      'SOC Analyst',
      'System Administrator',
    ],
  },
  {
    slug: 'database-infrastructure',
    title: 'Database & Infrastructure',
    description: 'Manage the platforms, data stores, and systems behind modern services.',
    icon: Database,
    roles: [
      'Database Administrator',
      'MongoDB Developer',
      'Oracle Database Developer',
      'Database Engineer',
      'Infrastructure Engineer',
    ],
  },
  {
    slug: 'ui-ux-product-design',
    title: 'UI/UX & Product Design',
    description: 'Create useful, accessible digital experiences grounded in user needs.',
    icon: Palette,
    roles: [
      'UI Designer',
      'UX Designer',
      'Product Designer',
      'Web Designer',
      'UX Researcher',
    ],
  },
  {
    slug: 'enterprise-business-it',
    title: 'Enterprise & Business IT',
    description: 'Connect business needs with enterprise platforms and technical support.',
    icon: Briefcase,
    roles: [
      'SAP Consultant',
      'Salesforce Developer',
      'ERP Consultant',
      'Technical Support Engineer',
      'IT Business Analyst',
    ],
  },
];

export const CAREER_DOMAINS = domainDefinitions.map((domain) => ({
  ...domain,
  roles: domain.roles.map((title) => ({
    title,
    slug: slugify(title),
    domainSlug: domain.slug,
    summary: `Prepare for ${title} interviews with practical questions, core skills, and realistic scenarios.`,
  })),
}));

export const CAREER_ROLES = CAREER_DOMAINS.flatMap((domain) => domain.roles);

export function getCareerDomain(slug) {
  return CAREER_DOMAINS.find((domain) => domain.slug === slug) ?? null;
}

export function getCareerRole(slug) {
  return CAREER_ROLES.find((role) => role.slug === slug) ?? null;
}

export const COMMON_MODULES = [
  {
    slug: 'hr-interview',
    title: 'HR Interview',
    description: 'Prepare for motivation, strengths, workplace fit, and career-goal questions.',
    icon: Briefcase,
  },
  {
    slug: 'behavioral-interview',
    title: 'Behavioral Interview',
    description: 'Build clear stories about teamwork, ownership, conflict, and growth.',
    icon: Users,
  },
  {
    slug: 'self-introduction',
    title: 'Self Introduction',
    description: 'Shape a concise introduction that connects your experience to the role.',
    icon: UserRound,
  },
  {
    slug: 'communication-skills',
    title: 'Communication Skills',
    description: 'Practice explaining ideas clearly to technical and non-technical audiences.',
    icon: MessageCircle,
  },
  {
    slug: 'resume-based-interview',
    title: 'Resume-Based Interview',
    description: 'Prepare to discuss the experience, skills, and achievements on your resume.',
    icon: FileText,
  },
  {
    slug: 'project-explanation',
    title: 'Project Explanation',
    description: 'Tell a structured story about your project decisions and impact.',
    icon: Presentation,
  },
];

const chapterDefinitions = [
  {
    slug: 'fundamentals',
    title: 'Fundamentals',
    description: 'Core responsibilities, concepts, and principles for the role.',
    questionCount: 18,
    difficulty: 'Beginner',
    questions: (role) => [
      `What are the day-to-day responsibilities of a ${role.title}?`,
      `Which foundational concepts should a new ${role.title} master first?`,
      'How would you explain the value of this role to a non-technical stakeholder?',
    ],
  },
  {
    slug: 'technical-concepts',
    title: 'Technical Concepts',
    description: 'Explain key ideas, trade-offs, and ways to investigate problems.',
    questionCount: 16,
    difficulty: 'Intermediate',
    questions: (role) => [
      `Explain a technical concept you use often as a ${role.title}.`,
      'How do you investigate a technical problem when its cause is not obvious?',
      'What trade-offs do you consider before choosing an approach?',
    ],
  },
  {
    slug: 'programming-coding',
    title: 'Programming & Coding',
    description: 'Break down problems, reason about edge cases, and communicate solutions.',
    questionCount: 14,
    difficulty: 'Intermediate',
    questions: (role) => [
      `How would you break down a task commonly handled by a ${role.title}?`,
      'What steps do you take to validate a solution and handle edge cases?',
      'How do you balance readable code with delivery constraints?',
    ],
  },
  {
    slug: 'frameworks-libraries',
    title: 'Frameworks & Libraries',
    description: 'Discuss the tools and platforms used in modern teams.',
    questionCount: 12,
    difficulty: 'Intermediate',
    questions: (role) => [
      `Which tools or frameworks are most useful for a ${role.title}, and why?`,
      'How do you evaluate a new tool before adopting it?',
      'Describe a time you had to learn an unfamiliar tool quickly.',
    ],
  },
  {
    slug: 'database-api-concepts',
    title: 'Database & API Concepts',
    description: 'Explore data stores, service boundaries, and reliable integrations.',
    questionCount: 12,
    difficulty: 'Intermediate',
    questions: (role) => [
      `How might a ${role.title} work with databases or APIs in a typical system?`,
      'What would you consider when troubleshooting a slow API or data query?',
      'How do you keep data exchange secure and reliable?',
    ],
  },
  {
    slug: 'practical-assignments',
    title: 'Practical Assignments',
    description: 'Plan hands-on work, testing, and clear delivery.',
    questionCount: 10,
    difficulty: 'Intermediate',
    questions: () => [
      'You receive an unclear task. How would you turn it into an implementation plan?',
      'What would you test before handing your work over?',
      'How would you communicate your assumptions and trade-offs?',
    ],
  },
  {
    slug: 'project-based-questions',
    title: 'Project-Based Questions',
    description: 'Showcase your contributions, decisions, and measurable outcomes.',
    questionCount: 14,
    difficulty: 'Intermediate',
    questions: (role) => [
      `Walk through a project that demonstrates your strengths as a ${role.title}.`,
      'What was the most important technical or design decision you made, and why?',
      'What would you improve if you revisited that project today?',
    ],
  },
  {
    slug: 'scenario-based-questions',
    title: 'Scenario-Based Questions',
    description: 'Reason through ambiguous situations and communicate your next steps.',
    questionCount: 12,
    difficulty: 'Advanced',
    questions: () => [
      'A critical issue appears shortly before release. What do you do first?',
      'A stakeholder request conflicts with a technical constraint. How do you respond?',
      'How would you communicate a delivery risk to your team?',
    ],
  },
  {
    slug: 'frequently-asked-questions',
    title: 'Frequently Asked Interview Questions',
    description: 'Practice the questions that help interviewers understand your direction.',
    questionCount: 20,
    difficulty: 'Beginner',
    questions: (role) => [
      `Why are you interested in this ${role.title} role?`,
      'What skills are you currently developing for this career path?',
      'What would you like to learn about this team or its engineering culture?',
    ],
  },
];

export function getChaptersForRole(role) {
  return chapterDefinitions
    .filter((chapter) => (
      chapter.slug !== 'database-api-concepts'
      || role.domainSlug !== 'ui-ux-product-design'
    ))
    .map((chapter) => ({
      ...chapter,
      questions: chapter.questions(role),
    }));
}

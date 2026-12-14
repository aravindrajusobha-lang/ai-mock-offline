import { randomUUID } from 'node:crypto';

function role(title, subRoles = {}) {
  const entries = Object.entries(subRoles);
  return {
    title,
    subRoles: entries.length
      ? entries.map(([subRoleTitle, specializations]) => ({ title: subRoleTitle, specializations }))
      : [{ title: `${title} Specialist`, specializations: [`${title} Fundamentals`] }],
  };
}

export const portalBooks = [
  {
    title: 'Backend Development',
    slug: 'backend-development',
    category: 'Software Development',
    description: 'Build APIs, data services, and reliable server-side applications.',
    roles: [
      role('Backend Developer', {
        'Java Developer': ['Core Java', 'Spring Boot', 'Hibernate', 'JPA'],
        'Python Developer': ['Django', 'Flask', 'FastAPI'],
        'Node.js Developer': ['Express.js', 'NestJS'],
        'PHP Developer': ['Laravel', 'Symfony'],
      }),
      role('API Developer', {
        'REST API Developer': ['REST Architecture', 'API Gateway', 'OpenAPI'],
        'GraphQL Developer': ['GraphQL', 'Apollo'],
      }),
      role('Database Developer', {
        'SQL Developer': ['MySQL', 'PostgreSQL'],
        'NoSQL Developer': ['MongoDB', 'Redis'],
      }),
      role('Microservices Engineer', {
        'Distributed Systems Developer': ['Kafka', 'RabbitMQ'],
        'Integration Engineer': ['Service Integration', 'Message Queues'],
      }),
    ],
  },
  {
    title: 'System Design',
    slug: 'system-design',
    category: 'Software Architecture',
    description: 'Design scalable, reliable systems and communicate architecture decisions.',
    roles: [
      role('System Design Engineer', {
        'High-Level Design Engineer': ['Scalability', 'Architecture Diagrams'],
        'Low-Level Design Engineer': ['UML', 'SOLID', 'Design Patterns'],
      }),
      role('Software Architect', {
        'Application Architect': ['Layered Architecture'],
        'Enterprise Architect': ['Enterprise Integration'],
      }),
      role('Distributed Systems Engineer', {
        'Distributed Computing Engineer': ['Replication', 'Consensus'],
        'Event-Driven Architect': ['Kafka', 'Event Streaming'],
      }),
      role('Database Architect'),
      role('Performance Engineer'),
    ],
  },
  {
    title: 'Behavioral Interview',
    slug: 'behavioral-interview',
    category: 'Professional Skills',
    description: 'Practice structured answers about teamwork, leadership, and problem solving.',
    roles: [
      role('Communication', { 'Communication Specialist': ['Verbal Communication', 'Written Communication'] }),
      role('Teamwork', { 'Team Collaboration Specialist': ['Collaboration', 'Conflict Resolution'] }),
      role('Leadership', { 'Leadership Specialist': ['Team Leadership', 'Decision Making'] }),
      role('Problem Solving', { 'Problem Solving Specialist': ['Critical Thinking', 'Analytical Reasoning'] }),
      role('Adaptability', { 'Adaptability Specialist': ['Change Management', 'Time Management'] }),
      role('Behavioral Scenarios', { 'Scenario Interview Specialist': ['STAR Method'] }),
    ],
  },
  {
    title: 'HR & Career',
    slug: 'hr-career',
    category: 'Professional Skills',
    description: 'Prepare for human resources, recruiting, and career-development interviews.',
    roles: [
      role('HR Professional', { 'HR Generalist': ['Employee Relations', 'HR Operations'] }),
      role('Recruitment Specialist', { 'Recruitment Specialist': ['Sourcing', 'Candidate Screening'] }),
      role('Talent Acquisition Specialist', { 'Talent Acquisition Specialist': ['Interview Planning', 'Hiring Strategy'] }),
      role('HR Operations', { 'HR Operations Specialist': ['Payroll', 'HR Compliance'] }),
      role('Career Development', { 'Career Development Specialist': ['Career Counseling', 'Learning & Development'] }),
      role('Employee Relations', { 'Employee Relations Specialist': ['Workplace Policy', 'Conflict Resolution'] }),
    ],
  },
  {
    title: 'AI & Machine Learning',
    slug: 'ai-machine-learning',
    category: 'Artificial Intelligence',
    description: 'Build and evaluate applied AI and machine-learning systems.',
    roles: [
      role('AI Engineer', { 'Applied AI Engineer': ['AI Applications', 'Automation'], 'Generative AI Engineer': ['LLMs', 'RAG'] }),
      role('Machine Learning Engineer', { 'Supervised ML Engineer': ['Regression', 'Classification'], 'Unsupervised ML Engineer': ['Clustering', 'Dimensionality Reduction'] }),
      role('Deep Learning Engineer', { 'Neural Network Engineer': ['CNN', 'RNN'], 'Computer Vision Engineer': ['Image Recognition', 'Object Detection'] }),
      role('NLP Engineer', { 'Language Model Engineer': ['Transformers', 'Embeddings'], 'Conversational AI Engineer': ['Chatbots', 'Virtual Assistants'] }),
      role('AI Research Scientist'),
      role('MLOps Engineer'),
    ],
  },
  {
    title: 'Cloud & DevOps',
    slug: 'cloud-devops',
    category: 'Cloud Computing',
    description: 'Deploy, automate, and operate resilient services in cloud environments.',
    roles: [
      role('Cloud Engineer', {
        'AWS Cloud Engineer': ['EC2', 'S3', 'Lambda'],
        'Azure Cloud Engineer': ['Azure VM', 'Azure Functions'],
        'Google Cloud Engineer': ['Compute Engine', 'GKE'],
      }),
      role('DevOps Engineer', { 'CI/CD Engineer': ['Jenkins', 'GitHub Actions'], 'Automation Engineer': ['Ansible', 'Python'] }),
      role('Cloud Architect'),
      role('Site Reliability Engineer', { 'Production Reliability Engineer': ['Monitoring', 'Incident Management'], 'Observability Engineer': ['Prometheus', 'Grafana'] }),
      role('Kubernetes Engineer'),
      role('Cloud Security Engineer'),
    ],
  },
  {
    title: 'Data Science',
    slug: 'data-science',
    category: 'Data & Analytics',
    description: 'Use analytics, engineering, and statistical methods to solve data problems.',
    roles: [
      role('Data Analyst', {
        'Business Data Analyst': ['Excel', 'SQL', 'Power BI'],
        'Product Data Analyst': ['Product Metrics'],
        'Marketing Data Analyst': ['Campaign Analytics'],
      }),
      role('Data Scientist', { 'Statistical Data Scientist': ['Statistics', 'Hypothesis Testing'], 'Predictive Data Scientist': ['Predictive Modeling'] }),
      role('Data Engineer', { 'ETL Developer': ['Data Pipelines'], 'Big Data Engineer': ['Spark', 'Hadoop'] }),
      role('Business Intelligence Developer'),
      role('Data Architect'),
      role('Analytics Engineer'),
    ],
  },
  {
    title: 'Coding Fundamentals',
    slug: 'coding-fundamentals',
    category: 'Programming',
    description: 'Strengthen programming fundamentals, object-oriented design, and scripting.',
    roles: [
      role('Programming Developer', {
        'C Programmer': ['Pointers', 'Memory Management'],
        'C++ Programmer': ['OOP', 'STL'],
        'Java Programmer': ['OOP', 'Collections'],
        'Python Programmer': ['Functions', 'Modules'],
      }),
      role('Object-Oriented Developer', { 'OOP Specialist': ['Inheritance', 'Polymorphism'], 'Design Pattern Developer': ['Singleton', 'Factory'] }),
      role('Scripting Developer'),
      role('Application Developer'),
      role('Programming Logic Specialist'),
    ],
  },
  {
    title: 'Algorithms & DSA',
    slug: 'algorithms-dsa',
    category: 'Programming',
    description: 'Prepare for data structures, algorithm design, and coding interviews.',
    roles: [
      role('Data Structures Specialist', {
        'Array and String Specialist': ['Arrays', 'Strings', 'Matrices'],
        'Linked List Specialist': ['Singly Linked List', 'Doubly Linked List'],
        'Stack and Queue Specialist': ['Stack', 'Queue'],
      }),
      role('Tree Specialist', {
        'Binary Tree Developer': ['Tree Traversal'],
        'Binary Search Tree Specialist': ['BST Operations'],
        'Advanced Tree Specialist': ['AVL', 'Trie', 'Segment Tree'],
      }),
      role('Graph Algorithm Specialist', {
        'Graph Traversal Developer': ['BFS', 'DFS'],
        'Shortest Path Specialist': ['Dijkstra', 'Bellman-Ford'],
      }),
      role('Algorithm Engineer', {
        'Sorting Algorithm Specialist': ['Merge Sort', 'Quick Sort'],
        'Searching Algorithm Specialist': ['Binary Search'],
        'Dynamic Programming Specialist': ['Memoization', 'Tabulation'],
      }),
      role('Dynamic Programming Specialist'),
      role('Competitive Programmer'),
    ],
  },
  {
    title: 'Frontend Development',
    slug: 'frontend-development',
    category: 'Software Development',
    description: 'Create responsive, accessible, and high-performance web interfaces.',
    roles: [
      role('Frontend Developer', {
        'HTML/CSS Developer': ['HTML5', 'CSS3', 'Responsive Design'],
        'JavaScript Developer': ['ES6+', 'DOM'],
        'TypeScript Developer': ['Generics', 'Type Safety'],
      }),
      role('React Developer', { 'React.js Developer': ['Hooks', 'Context API', 'Redux'], 'Next.js Developer': ['SSR', 'SSG'] }),
      role('Angular Developer', { 'Angular Application Developer': ['Components', 'Services', 'Routing'], 'Angular UI Developer': ['RxJS'] }),
      role('Vue Developer', { 'Vue.js Developer': ['Composition API'], 'Nuxt.js Developer': ['SSR'] }),
      role('UI Developer'),
      role('Web Performance Engineer'),
      role('Responsive Web Developer'),
    ],
  },
  {
    title: 'Machine Learning',
    slug: 'machine-learning',
    category: 'Artificial Intelligence',
    description: 'Study learning algorithms, model evaluation, and practical ML deployment.',
    roles: [
      role('Supervised Learning Engineer', { 'Regression Specialist': ['Linear Regression', 'Regularization'], 'Classification Specialist': ['Decision Trees', 'Model Metrics'] }),
      role('Unsupervised Learning Engineer', { 'Clustering Specialist': ['K-Means', 'DBSCAN'], 'Dimensionality Reduction Specialist': ['PCA', 'Feature Selection'] }),
      role('Deep Learning Engineer', { 'CNN Specialist': ['Convolutional Networks'], 'RNN Specialist': ['Sequence Models'], 'Transformer Specialist': ['Attention'] }),
      role('Reinforcement Learning Engineer', { 'Q-Learning Specialist': ['Q-Learning'], 'Deep RL Specialist': ['Policy Gradients'] }),
      role('Model Optimization Engineer', { 'Model Evaluation Specialist': ['Hyperparameter Tuning', 'Model Evaluation'] }),
      role('ML Deployment Engineer', { 'Model Serving Engineer': ['Model Serving'], 'ML Pipeline Engineer': ['ML Pipelines'] }),
    ],
  },
];

function upsertBook(db, book, index) {
  const current = db.prepare('SELECT id FROM portal_books WHERE slug = ?').get(book.slug);
  const id = current?.id ?? randomUUID();
  db.prepare(`INSERT INTO portal_books
    (id, title, slug, description, category, display_order, is_published, deleted_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, NULL)
    ON CONFLICT(slug) DO UPDATE SET title = excluded.title, description = excluded.description,
      category = excluded.category, display_order = excluded.display_order, is_published = 1,
      deleted_at = NULL, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .run(id, book.title, book.slug, book.description, book.category, index);
  return db.prepare('SELECT id FROM portal_books WHERE slug = ?').get(book.slug).id;
}

function upsertNode(db, table, parentColumn, parentId, node, index) {
  const current = db.prepare(`SELECT id FROM ${table} WHERE ${parentColumn} = ? AND slug = ?`)
    .get(parentId, node.slug);
  const id = current?.id ?? randomUUID();
  db.prepare(`INSERT INTO ${table}
    (id, ${parentColumn}, title, slug, description, display_order, is_published, deleted_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, NULL)
    ON CONFLICT(${parentColumn}, slug) DO UPDATE SET title = excluded.title,
      description = excluded.description, display_order = excluded.display_order,
      is_published = 1, deleted_at = NULL,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .run(id, parentId, node.title, node.slug, node.description ?? '', index);
  return db.prepare(`SELECT id FROM ${table} WHERE ${parentColumn} = ? AND slug = ?`)
    .get(parentId, node.slug).id;
}

function upsertSampleQuestion(db, bookId, primaryRoleId, subRoleId, specializationId, topicId, bookTitle) {
  const examples = [
    {
      type: 'multiple_choice',
      difficulty: 'beginner',
      stage: 'L1',
      question: `What core practices help a ${bookTitle} professional deliver reliable results?`,
      answer: 'Clarify requirements, validate inputs, test important cases, and monitor outcomes.',
      explanation: 'Reliable work combines clear requirements, validation, testing, and feedback from production or users.',
      example: 'Before release, validate the API contract, add tests for edge cases, and check service metrics.',
      options: [
        ['Skip validation so changes can ship sooner.', false],
        ['Clarify requirements, validate inputs, test, and monitor outcomes.', true],
        ['Rely on manual checks without recording results.', false],
        ['Make changes without checking their impact.', false],
      ],
    },
    {
      type: 'technical',
      difficulty: 'intermediate',
      stage: 'L2',
      question: `How would you diagnose a production issue in a ${bookTitle} system?`,
      answer: 'Confirm the impact, review recent changes and telemetry, reproduce the failure, isolate the cause, and verify a measured fix.',
      explanation: 'A controlled investigation uses evidence, limits impact, and validates recovery.',
      example: 'Compare error rates and latency before and after the most recent deployment.',
    },
    {
      type: 'coding',
      difficulty: 'intermediate',
      stage: 'L4',
      question: `How would you design and test a small coding solution for a ${bookTitle} task?`,
      answer: 'Clarify inputs and outputs, choose an appropriate data structure, handle edge cases, and test normal and boundary inputs.',
      explanation: 'A strong coding answer explains correctness and complexity as well as implementation.',
      example: 'Describe the algorithm, analyze its time and space use, then test empty and typical inputs.',
      codeSolution: 'Pseudocode: validate input; compute the result with the selected algorithm; return the result.',
    },
    {
      type: 'behavioral',
      difficulty: 'beginner',
      stage: 'L5',
      question: `Describe how you would handle a challenging situation as a ${bookTitle} professional.`,
      answer: 'Explain the situation and task, describe the actions taken with stakeholders, and state the measurable outcome and lesson.',
      explanation: 'The STAR structure keeps behavioral responses specific and outcome-focused.',
      example: 'Use Situation, Task, Action, and Result, and be clear about your own contribution.',
    },
    {
      type: 'hr',
      difficulty: 'beginner',
      stage: 'L6',
      question: `What motivates you to work in ${bookTitle}, and how do you approach collaboration?`,
      answer: 'Connect relevant experience to the role, explain the value you want to deliver, and give an example of constructive collaboration.',
      explanation: 'A focused response links motivation to the role and supports it with a genuine example.',
      example: 'Mention a relevant project, your contribution, and how you worked with others.',
    },
  ];

  for (const example of examples) {
    const existing = db.prepare('SELECT id FROM portal_questions WHERE book_id = ? AND question = ?')
      .get(bookId, example.question);
    if (existing) continue;
    const questionId = randomUUID();
    db.prepare(`INSERT INTO portal_questions
      (id, book_id, primary_role_id, sub_role_id, specialization_id, topic_id, topic,
       question, question_type, difficulty, stage, expected_answer, explanation, example,
       code_solution, tags_json, is_published)
      VALUES (?, ?, ?, ?, ?, ?, 'Core Concepts', ?, ?, ?, ?, ?, ?, ?, ?, '["fundamentals"]', 1)`)
      .run(questionId, bookId, primaryRoleId, subRoleId, specializationId, topicId,
        example.question, example.type, example.difficulty, example.stage, example.answer,
        example.explanation, example.example, example.codeSolution ?? null);
    db.prepare(`INSERT INTO portal_question_answers
      (id, question_id, answer, explanation, example, code_solution) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(randomUUID(), questionId, example.answer, example.explanation, example.example, example.codeSolution ?? null);
    if (example.options) {
      const insertOption = db.prepare(`INSERT INTO portal_question_options
        (id, question_id, option_text, is_correct, display_order) VALUES (?, ?, ?, ?, ?)`);
      example.options.forEach(([text, isCorrect], index) => {
        insertOption.run(randomUUID(), questionId, text, Number(isCorrect), index);
      });
    }
  }
}

export function seedPortalCatalog(db) {
  const seed = db.transaction(() => {
    portalBooks.forEach((book, bookIndex) => {
      const bookId = upsertBook(db, book, bookIndex + 1);
      book.roles.forEach((roleDefinition, roleIndex) => {
        const roleData = { ...roleDefinition, slug: roleDefinition.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') };
        const roleId = upsertNode(db, 'portal_primary_roles', 'book_id', bookId, roleData, roleIndex + 1);
        roleDefinition.subRoles.forEach((subRole, subRoleIndex) => {
          const subRoleData = {
            ...subRole,
            slug: subRole.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
          };
          const subRoleId = upsertNode(db, 'portal_sub_roles', 'primary_role_id', roleId, subRoleData, subRoleIndex + 1);
          subRole.specializations.forEach((specializationTitle, specializationIndex) => {
            const specialization = {
              title: specializationTitle,
              slug: specializationTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
              description: `Core concepts and interview practice for ${specializationTitle}.`,
            };
            const specializationId = upsertNode(db, 'portal_specializations', 'sub_role_id', subRoleId, specialization, specializationIndex + 1);
            const topic = { title: 'Core Concepts', slug: 'core-concepts', description: `Foundational concepts in ${specializationTitle}.` };
            const topicId = upsertNode(db, 'portal_topics', 'specialization_id', specializationId, topic, 1);
            if (roleIndex === 0 && subRoleIndex === 0 && specializationIndex === 0) {
              upsertSampleQuestion(db, bookId, roleId, subRoleId, specializationId, topicId, book.title);
            }
          });
        });
      });
    });
  });
  seed();
  return { books: portalBooks.length };
}

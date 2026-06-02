/**
 * Interview Question Generator
 * Generates intelligent interview questions based on job role, skills, and level
 */

const QUESTION_BANK = {
  technical: {
    sql: [
      'Write a SQL query to find customers who made purchases in consecutive months.',
      'Explain the difference between INNER JOIN, LEFT JOIN, and RIGHT JOIN with examples.',
      'How would you optimize a slow-running SQL query?',
      'What are window functions and how do you use them in analytics?',
      'Write a query to calculate year-over-year growth using window functions.',
      'Explain normalization and denormalization trade-offs.',
      'How would you handle NULL values in aggregations?',
      'Write a query to find duplicate records in a table.'
    ],
    python: [
      'Explain list comprehensions and when to use them.',
      'What is the difference between a list and a tuple?',
      'How do you handle exceptions in Python?',
      'Explain decorators and provide a practical use case.',
      'What are lambda functions and when should they be used?',
      'How does garbage collection work in Python?',
      'Explain the difference between deep copy and shallow copy.',
      'Write a function to check if a string is a palindrome.'
    ],
    react: [
      'Explain React hooks and their benefits over class components.',
      'What is the difference between state and props?',
      'How does the virtual DOM improve performance?',
      'Explain the useEffect hook and its dependency array.',
      'How do you handle forms in React?',
      'What is context API and when would you use it?',
      'Explain conditional rendering in React.',
      'How do you optimize React component performance?'
    ],
    javascript: [
      'Explain closures and provide a real-world example.',
      'What is hoisting in JavaScript?',
      'Explain the difference between var, let, and const.',
      'What is the event loop and how does it work?',
      'Explain promises and async/await.',
      'What is callback hell and how do you avoid it?',
      'Explain the this keyword and its binding rules.',
      'How do you handle asynchronous operations in JavaScript?'
    ],
    machinelearning: [
      'What is the difference between supervised and unsupervised learning?',
      'Explain train-test split and cross-validation.',
      'What is overfitting and how do you prevent it?',
      'Explain feature scaling and its importance.',
      'What evaluation metrics would you use for classification vs regression?',
      'Explain the confusion matrix and its components.',
      'How do you handle imbalanced datasets?',
      'What is regularization and why is it important?'
    ],
    excel: [
      'How do you create a pivot table in Excel?',
      'Explain VLOOKUP, INDEX, and MATCH functions.',
      'How do you use conditional formatting?',
      'What are data validation and filtering?',
      'Explain the difference between absolute and relative references.',
      'How do you create dashboard visualizations in Excel?',
      'What are Excel macros and when should you use them?',
      'How do you use Power Query for data transformation?'
    ],
    powerbi: [
      'Explain the difference between Power BI Desktop and Power BI Service.',
      'How do you create relationships in Power BI data models?',
      'What are DAX measures and how do they differ from calculated columns?',
      'How do you handle many-to-many relationships in Power BI?',
      'Explain row-level security (RLS) in Power BI.',
      'How do you refresh data in Power BI?',
      'What are best practices for Power BI performance optimization?',
      'How do you create interactive dashboards in Power BI?'
    ]
  },
  hr: [
    'Tell me about yourself and your career journey.',
    'What are your greatest strengths and how have they helped you in your role?',
    'Describe a time you faced a conflict and how you resolved it.',
    'Give an example of a challenge you overcame.',
    'How do you prioritize work when you have multiple deadlines?',
    'Describe your ideal work environment.',
    'Why are you interested in this position?',
    'Where do you see yourself in 5 years?',
    'What are your salary expectations?',
    'Do you have any questions for us?'
  ],
  companySpecific: {
    'Data Analyst': [
      'Describe how you would approach analyzing a new dataset.',
      'How do you communicate insights to non-technical stakeholders?',
      'Tell me about a time you discovered a significant insight in data.',
      'How do you ensure data quality in your analysis?',
      'Describe your experience with BI tools.',
      'How do you handle missing or incomplete data?',
      'What metrics do you consider most important for measuring success?',
      'How do you approach creating dashboards for different audiences?'
    ],
    'Frontend Developer': [
      'How do you approach responsive web design?',
      'Describe your experience with CSS frameworks.',
      'How do you debug front-end issues?',
      'What tools do you use for testing front-end code?',
      'How do you optimize website performance?',
      'Describe your experience with version control.',
      'How do you stay updated with front-end technologies?',
      'Tell me about a challenging UI you built.'
    ],
    'Backend Developer': [
      'Describe your experience with database design.',
      'How do you handle scaling database queries?',
      'Explain your approach to API design.',
      'How do you handle authentication and authorization?',
      'Describe your experience with caching strategies.',
      'How do you approach system design problems?',
      'Tell me about a production issue you debugged.',
      'How do you ensure code quality and maintainability?'
    ],
    'Data Engineer': [
      'Describe your experience with ETL pipelines.',
      'How do you handle large-scale data processing?',
      'Explain your approach to data modeling.',
      'Describe your experience with big data tools.',
      'How do you ensure data pipeline reliability?',
      'Explain your approach to error handling in data pipelines.',
      'How do you optimize data processing performance?',
      'Tell me about a complex data integration you built.'
    ]
  },
  scenario: [
    'You inherit a codebase with poor documentation. How do you approach understanding it?',
    'A critical dashboard breaks in production. Walk me through your debugging process.',
    'Your analysis reveals counterintuitive results. How would you validate them?',
    'You need to explain a technical concept to a non-technical executive. How do you approach it?',
    'A colleague disagrees with your analysis. How do you handle the discussion?',
    'You discover a security vulnerability in your code. What do you do?',
    'Performance is degrading. Walk me through your optimization approach.',
    'You need to work with a new tool for a project. How do you approach learning it?'
  ]
};

const SKILL_DIFFICULTY = {
  'Python': 'intermediate',
  'SQL': 'beginner',
  'Excel': 'beginner',
  'Power BI': 'intermediate',
  'Tableau': 'intermediate',
  'React': 'intermediate',
  'JavaScript': 'intermediate',
  'Node.js': 'intermediate',
  'Machine Learning': 'advanced',
  'Data Analysis': 'intermediate',
  'ETL': 'advanced',
  'Pandas': 'intermediate',
  'NumPy': 'intermediate',
  'PostgreSQL': 'intermediate',
  'MySQL': 'beginner',
  'Matplotlib': 'beginner',
  'Seaborn': 'beginner',
  'Data Cleaning': 'beginner',
  'EDA': 'intermediate',
  'Transformation': 'intermediate',
  'VS Code': 'beginner',
  'Power Query': 'beginner'
};

const ROLE_SKILL_MAPPING = {
  'Data Analyst': ['SQL', 'Excel', 'Power BI', 'Python', 'Data Analysis', 'PostgreSQL', 'MySQL'],
  'Data Engineer': ['SQL', 'Python', 'ETL', 'PostgreSQL', 'Machine Learning'],
  'Frontend Developer': ['JavaScript', 'React', 'Node.js'],
  'Backend Developer': ['SQL', 'Python', 'Node.js'],
  'Full Stack Developer': ['JavaScript', 'React', 'SQL', 'Python'],
  'AI Engineer': ['Python', 'Machine Learning', 'Data Analysis'],
  'Business Analyst': ['Excel', 'SQL', 'Data Analysis'],
  'Data Scientist': ['Python', 'Machine Learning', 'Data Analysis', 'SQL']
};

const QUESTION_TIP_BANK = {
  sql: [
    'Optimize queries by reducing full table scans and using the right indexes.',
    'Explain how joins work and when to choose each type.',
    'Discuss indexing trade-offs and how they affect write performance.',
    'Talk through how you would debug slow-running queries step by step.'
  ],
  hr: [
    'Answer with the STAR method: Situation, Task, Action, Result.',
    'Use a real example that shows teamwork and collaboration.',
    'Highlight leadership, ownership, and conflict resolution examples.',
    'Keep the answer concise, authentic, and outcome-focused.'
  ],
  frontend: [
    'Explain component architecture and how you structure reusable UI.',
    'Discuss performance optimization such as memoization and bundle splitting.',
    'Mention state management choices and why they fit the use case.',
    'Reference accessibility, responsiveness, and design consistency.'
  ],
  backend: [
    'Walk through API design, validation, and error handling.',
    'Explain database modeling, indexes, and query performance.',
    'Discuss scalability, caching, and observability decisions.',
    'Mention security basics like auth, authorization, and rate limiting.'
  ],
  data: [
    'Show how you clean, transform, and validate data before analysis.',
    'Explain how you would build dashboards and communicate insights.',
    'Discuss tools such as SQL, Excel, Python, and BI platforms.',
    'Tie your answer back to business impact and measurable results.'
  ],
  scenario: [
    'Break the problem into steps before you answer.',
    'Call out assumptions and trade-offs explicitly.',
    'Talk through how you would validate your approach.',
    'Mention how you would communicate progress and risks.'
  ]
};

const ROLE_TIP_BANK = {
  'Data Analyst': ['use data storytelling', 'explain dashboards clearly', 'mention KPIs and trends'],
  'Frontend Developer': ['highlight UX decisions', 'mention reusable components', 'explain state flow'],
  'Backend Developer': ['cover API contracts', 'discuss data integrity', 'mention caching and latency'],
  'Full Stack Developer': ['show end-to-end ownership', 'connect UI and API decisions', 'mention trade-offs'],
  'AI Engineer': ['talk about model selection', 'explain evaluation metrics', 'mention deployment considerations'],
  'Data Engineer': ['mention pipelines', 'explain reliability checks', 'talk about orchestration'],
  'QA Engineer': ['mention test strategy', 'focus on regression coverage', 'show bug triage process']
};

function uniqueList(values = []) {
  return [...new Set(values.filter(Boolean).map(value => String(value).trim()).filter(Boolean))];
}

function classifyQuestionType(question = '', skill = '', role = '', category = '') {
  const haystack = `${question} ${skill} ${role} ${category}`.toLowerCase();
  if (haystack.includes('sql') || haystack.includes('query') || haystack.includes('join') || haystack.includes('database')) return 'sql';
  if (haystack.includes('react') || haystack.includes('frontend') || haystack.includes('ui') || haystack.includes('component')) return 'frontend';
  if (haystack.includes('python') || haystack.includes('etl') || haystack.includes('analysis') || haystack.includes('data')) return 'data';
  if (haystack.includes('node') || haystack.includes('api') || haystack.includes('server') || haystack.includes('backend')) return 'backend';
  if (haystack.includes('behav') || haystack.includes('hr') || haystack.includes('team') || haystack.includes('leadership')) return 'hr';
  if (haystack.includes('scenario') || haystack.includes('case') || haystack.includes('what would you do')) return 'scenario';
  return 'general';
}

function buildFrequency({ difficulty = 'medium', questionType = 'general' } = {}) {
  const typeScore = { sql: 95, frontend: 90, backend: 88, data: 85, hr: 80, scenario: 72, general: 66 }[questionType] || 66;
  const difficultyBoost = { beginner: 0, medium: 0, intermediate: 4, hard: 8, advanced: 10 }[String(difficulty).toLowerCase()] || 0;
  const score = Math.min(99, typeScore + difficultyBoost);
  return {
    score,
    label: score >= 90 ? 'Most Asked' : score >= 75 ? 'Frequently Asked' : 'Good to Know'
  };
}

function buildSampleAnswer({ questionType = 'general', role = 'role', skill = 'skill', difficulty = 'medium' } = {}) {
  if (questionType === 'sql') {
    return `I would approach the SQL problem by clarifying the business goal, checking the data model, and then writing a query step by step. I would optimize it by adding the right indexes, avoiding unnecessary scans, and validating the result with sample data.`;
  }
  if (questionType === 'hr') {
    return `I would answer using the STAR method. I will briefly set the situation, explain my task, describe the actions I took, and finish with the outcome and what I learned.`;
  }
  if (questionType === 'frontend') {
    return `I would explain how I structure reusable components, choose state management intentionally, and optimize for performance and accessibility while keeping the user experience clean.`;
  }
  if (questionType === 'backend') {
    return `I would describe the API shape, validation, error handling, data model, and performance trade-offs. I would also mention how I would monitor the service and keep it secure.`;
  }
  if (questionType === 'data') {
    return `I would explain how I clean and validate the dataset, identify trends, and turn the results into a clear recommendation that supports the business goal.`;
  }
  return `I would answer clearly and concisely, explain my reasoning, and connect my experience to the role, skill, and expected outcome.`;
}

function buildDynamicTips({ question, skill, role, difficulty, category }) {
  const questionType = classifyQuestionType(question, skill, role, category);
  const dynamicTips = [
    ...(QUESTION_TIP_BANK[questionType] || []),
    ...(ROLE_TIP_BANK[role] || []),
    difficulty === 'hard' || difficulty === 'advanced' ? ['Lead with a concise high-level answer before diving into detail.'] : [],
    skill ? [`Center your answer around ${skill}.`] : [],
    questionType === 'hr' ? ['Add a brief result and a reflection on what you learned.'] : []
  ];

  return uniqueList(dynamicTips).slice(0, 5);
}

function decorateQuestion(questionObject, meta = {}) {
  const questionType = classifyQuestionType(questionObject.question, meta.skill, meta.role, questionObject.category);
  const frequency = buildFrequency({ difficulty: questionObject.difficulty, questionType });
  return {
    ...questionObject,
    questionType,
    tips: buildDynamicTips({ question: questionObject.question, skill: meta.skill, role: meta.role, difficulty: questionObject.difficulty, category: questionObject.category }),
    sampleAnswer: buildSampleAnswer({ questionType, role: meta.role, skill: meta.skill, difficulty: questionObject.difficulty }),
    estimatedFrequency: frequency.label,
    frequencyScore: frequency.score,
    mostAsked: frequency.score >= 90,
    tag: frequency.score >= 90 ? 'Most Asked' : frequency.score >= 75 ? 'Frequently Asked' : 'Practice'
  };
}

function normalizeRoleName(role) {
  return role
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

function extractRoleFromTitle(title) {
  const normalized = normalizeRoleName(title);
  
  for (const [role] of Object.entries(ROLE_SKILL_MAPPING)) {
    if (normalized.includes(role) || role.includes(normalized)) {
      return role;
    }
  }
  
  // Fuzzy match
  for (const [role] of Object.entries(ROLE_SKILL_MAPPING)) {
    if (normalized.toLowerCase().includes(role.toLowerCase().split(' ')[0])) {
      return role;
    }
  }
  
  return 'Data Analyst'; // Default
}

function extractSkillsFromText(text) {
  const skills = [];
  const lowerText = (text || '').toLowerCase();
  
  for (const [skill] of Object.entries(SKILL_DIFFICULTY)) {
    if (lowerText.includes(skill.toLowerCase())) {
      skills.push(skill);
    }
  }
  
  return [...new Set(skills)];
}

function generateTechnicalQuestions(skills, level = 'intermediate') {
  const questions = [];
  
  for (const skill of skills) {
    const skillKey = skill.toLowerCase().replace(/\s+/g, '').replace(/\./g, '');
    if (QUESTION_BANK.technical[skillKey]) {
      const skillQuestions = QUESTION_BANK.technical[skillKey].slice(0, 2);
      questions.push(...skillQuestions.map(q => decorateQuestion({ question: q, skill, category: 'Technical', difficulty: SKILL_DIFFICULTY[skill] || 'intermediate' }, { skill, role: '' })));
    }
  }
  
  return questions.slice(0, 8);
}

function generateHRQuestions() {
  return QUESTION_BANK.hr.slice(0, 5).map(q => decorateQuestion({
    question: q,
    category: 'HR & Behavioral',
    difficulty: 'medium'
  }, { role: 'HR & Behavioral' }));
}

function generateCompanySpecificQuestions(role) {
  const normalizedRole = normalizeRoleName(role);
  
  for (const [key, questions] of Object.entries(QUESTION_BANK.companySpecific)) {
    if (normalizedRole.includes(key) || key.includes(normalizedRole)) {
      return questions.slice(0, 4).map(q => decorateQuestion({
        question: q,
        category: 'Role-Specific',
        difficulty: 'medium'
      }, { role: key }));
    }
  }
  
  return [];
}

function generateScenarioQuestions() {
  return QUESTION_BANK.scenario.slice(0, 3).map(q => decorateQuestion({
    question: q,
    category: 'Scenario-Based',
    difficulty: 'hard'
  }, { role: 'Scenario-Based' }));
}

function generateInterviewPrep(jobData, resumeData) {
  const role = extractRoleFromTitle(jobData.title || '');
  const jobSkills = extractSkillsFromText(jobData.job_description || '');
  const roleSkills = ROLE_SKILL_MAPPING[role] || [];
  const questionSkills = [...new Set([...jobSkills, ...roleSkills])];
  const resumeSkills = Array.isArray(resumeData && resumeData.skills) ? resumeData.skills : [];
  
  // Get missing skills (required but not in resume)
  const missingSkills = jobSkills.filter(s => !resumeSkills.map(rs => rs.toLowerCase()).includes(s.toLowerCase()));
  
  // Get strengths (skills in both)
  const strengthSkills = jobSkills.filter(s => resumeSkills.map(rs => rs.toLowerCase()).includes(s.toLowerCase()));
  
  // Determine experience level
  const experienceYears = (resumeData && Array.isArray(resumeData.experience) && resumeData.experience[0]) || 0;
  let experienceLevel = 'beginner';
  if (experienceYears >= 5) experienceLevel = 'advanced';
  else if (experienceYears >= 2) experienceLevel = 'intermediate';
  
  // Generate questions
  const technicalQuestions = generateTechnicalQuestions(questionSkills.slice(0, 5), experienceLevel).map(q => decorateQuestion(q, { role, skill: q.skill }));
  const hrQuestions = generateHRQuestions().map(q => decorateQuestion(q, { role }));
  const companySpecificQuestions = generateCompanySpecificQuestions(role).map(q => decorateQuestion(q, { role }));
  const scenarioQuestions = generateScenarioQuestions().map(q => decorateQuestion(q, { role }));
  
  // Preparation insights
  const insights = [
    `This is a ${role} role requiring strong skills in: ${(questionSkills.slice(0, 3).join(', ') || roleSkills.slice(0, 3).join(', '))}.`,
    `Your resume shows strength in: ${strengthSkills.slice(0, 2).join(', ') || 'the fundamentals'}.`,
    missingSkills.length > 0 ? `Focus preparation on: ${missingSkills.slice(0, 2).join(', ')}.` : 'Your skills align well with this role.',
    `Expected interview difficulty: ${experienceYears >= 3 ? 'Advanced' : 'Intermediate'}.`,
    'Prepare concrete examples from your projects to demonstrate your capabilities.'
  ];
  
  return {
    role,
    company: jobData.company || 'Company Name',
    position: jobData.title || 'Position Title',
    experienceLevel,
    technicalQuestions,
    hrQuestions,
    companySpecificQuestions,
    scenarioQuestions,
    missingSkills,
    strengthSkills,
    insights,
    preparationTips: [
      'Review the company\'s recent projects and announcements.',
      'Practice answering behavioral questions using the STAR method.',
      'Research common interview questions for this role on Glassdoor.',
      'Mock interview with a friend or mentor.',
      'Review your projects and be ready to explain your contributions.',
      'Prepare questions to ask the interviewer.'
    ]
  };
}

module.exports = {
  generateInterviewPrep,
  extractRoleFromTitle,
  extractSkillsFromText,
  normalizeRoleName
};

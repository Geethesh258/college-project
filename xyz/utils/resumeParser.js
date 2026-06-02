/**
 * Resume Parser Helper
 * Extracts text, skills, education, experience from resume files
 * Supports PDF (pdf-parse), DOCX (mammoth), and TXT natively.
 */

const path = require('path');
const fs = require('fs');

let mammoth = null;
let pdfjsLibPromise = null;

async function loadPdfjsLib() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = (async () => {
      const candidates = [
        'pdfjs-dist/legacy/build/pdf.mjs',
        'pdfjs-dist/legacy/build/pdf.js'
      ];

      for (const modulePath of candidates) {
        try {
          const imported = await import(modulePath);
          const pdfLib = imported && imported.default ? imported.default : imported;
          if (pdfLib && typeof pdfLib.getDocument === 'function') {
            return pdfLib;
          }
        } catch (error) {
          // Try the next candidate.
        }
      }

      return null;
    })();
  }

  return pdfjsLibPromise;
}

try { mammoth = require('mammoth'); } catch (e) { /* optional */ }

const MASTER_SKILLS = {
  technical: [
    { name: 'Python', aliases: ['python'] },
    { name: 'SQL', aliases: ['sql'] },
    { name: 'Excel', aliases: ['excel'] },
    { name: 'Power BI', aliases: ['power bi', 'powerbi', 'power-bi', 'power_bi'] },
    { name: 'Tableau', aliases: ['tableau'] },
    { name: 'Power Query', aliases: ['power query', 'powerquery', 'power-query', 'power_query'] },
    { name: 'Pandas', aliases: ['pandas'] },
    { name: 'NumPy', aliases: ['numpy'] },
    { name: 'Matplotlib', aliases: ['matplotlib'] },
    { name: 'Seaborn', aliases: ['seaborn'] },
    { name: 'Scikit-learn', aliases: ['scikit-learn', 'scikit learn', 'sklearn'] },
    { name: 'Machine Learning', aliases: ['machine learning', 'machinelearning'] },
    { name: 'Data Analysis', aliases: ['data analysis', 'data analytics'] },
    { name: 'EDA', aliases: ['eda', 'exploratory data analysis'] },
    { name: 'ETL', aliases: ['etl'] },
    { name: 'Data Cleaning', aliases: ['data cleaning'] },
    { name: 'Transformation', aliases: ['transformation', 'data transformation'] },
    { name: 'React', aliases: ['react'] },
    { name: 'Node.js', aliases: ['node.js', 'nodejs', 'node-js', 'node js'] },
    { name: 'JavaScript', aliases: ['javascript'] },
    { name: 'MySQL', aliases: ['mysql'] },
    { name: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
    { name: 'VS Code', aliases: ['vs code', 'vscode', 'visual studio code'] }
  ],
  soft: [
    { name: 'Communication', aliases: ['communication'] },
    { name: 'Leadership', aliases: ['leadership'] },
    { name: 'Teamwork', aliases: ['teamwork'] },
    { name: 'Problem Solving', aliases: ['problem solving'] },
    { name: 'Analytical Thinking', aliases: ['analytical thinking'] },
    { name: 'Collaboration', aliases: ['collaboration'] },
    { name: 'Adaptability', aliases: ['adaptability'] },
    { name: 'Presentation', aliases: ['presentation'] }
  ]
};

const SECTION_ALIASES = {
  skills: 'skills',
  'technical skills': 'skills',
  'core skills': 'skills',
  expertise: 'skills',
  technologies: 'skills',
  tools: 'skills',
  'soft skills': 'softSkills',
  projects: 'projects',
  project: 'projects',
  experience: 'experience',
  'work experience': 'experience',
  'professional experience': 'experience',
  certifications: 'certifications',
  certification: 'certifications',
  summary: 'summary',
  'professional summary': 'summary',
  profile: 'summary'
};

const SECTION_PRIORITY = {
  skills: 4,
  softSkills: 4,
  projects: 3,
  experience: 2,
  certifications: 1,
  summary: 1,
  global: 0
};

function flattenSkillDatabase(database) {
  return Object.values(database).flat().map(item => item.name);
}

function normalizeForMatch(text) {
  if (!text || typeof text !== 'string') return '';

  return text
    .replace(/power\s*[-_]?bi/gi, 'power bi')
    .replace(/power\s*bi/gi, 'power bi')
    .replace(/power\s*[-_]?query/gi, 'power query')
    .replace(/node\s*[-_]?js/gi, 'node js')
    .replace(/machine\s*[-_]?learning/gi, 'machine learning')
    .replace(/sql\s*[-_]?server/gi, 'sql server')
    .replace(/post\s*[-_]?gresql/gi, 'postgresql')
    .replace(/react\.js/gi, 'react')
    .toLowerCase()
    .replace(/[.,\/#!$%^&*;:{}=\-_`~()[\]'"|<>?@+=]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeResumeText(text) {
  if (!text || typeof text !== 'string') return '';

  return text
    .replace(/<br\s*\/?>(\s*)/gi, '\n')
    .replace(/<\/p>|<\/div>|<\/li>|<\/tr>/gi, '\n')
    .replace(/\r\n?/g, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeSkillAlias(alias) {
  return normalizeForMatch(alias).replace(/\s+/g, ' ').trim();
}

function buildSkillIndex() {
  const index = [];

  Object.entries(MASTER_SKILLS).forEach(([category, skills]) => {
    skills.forEach(skill => {
      const aliases = new Set([skill.name, ...(skill.aliases || [])]);
      index.push({
        name: skill.name,
        category,
        aliases: Array.from(aliases).map(normalizeSkillAlias).filter(Boolean)
      });
    });
  });

  return index;
}

const SKILL_INDEX = buildSkillIndex();

const SKILL_HEURISTICS = {
  Communication: [
    /\bcommunicat/i,
    /\bstakeholder(s)?\b/i,
    /\bpresent(ation|ing)?\b/i,
    /\breport(ing)?\b/i,
    /\binteract(ion|ed|ing)?\b/i,
    /\bclient(s)?\b/i
  ],
  'Analytical Thinking': [
    /\banalyt/i,
    /\binsight(s)?\b/i,
    /\btrend(s)?\b/i,
    /\bpattern(s)?\b/i,
    /\bevaluat(e|ed|ing|ion)\b/i,
    /\binvestigat(e|ed|ing|ion)\b/i
  ],
  'Problem Solving': [
    /\bproblem solving\b/i,
    /\btroubleshoot/i,
    /\bdebug/i,
    /\bresolve(d|s|ing)?\b/i,
    /\bsolution(s)?\b/i,
    /\boptimi[sz]e(d|s|ing)?\b/i
  ],
  Collaboration: [
    /\bcollaborat/i,
    /\bcross[- ]functional\b/i,
    /\bteam\b/i
  ],
  Teamwork: [
    /\bteamwork\b/i,
    /\bteam work\b/i,
    /\bcollaborat/i
  ],
  Leadership: [
    /\blead(ing|ership)?\b/i,
    /\bmentor(ing)?\b/i,
    /\bmanaged?\b/i,
    /\bowned?\b/i
  ],
  Adaptability: [
    /\badapt/i,
    /\bflexibl/i,
    /\blearn(ed|ing)? quickly\b/i
  ]
};

function detectSectionHeading(line) {
  if (!line || typeof line !== 'string') return null;

  const trimmed = line.trim();
  if (!trimmed) return null;

  const prefixStripped = trimmed.replace(/^[\u2022\-*\d.()\s]+/, '').trim();
  
  // Handle cases where section heading has extra content after it (separated by tab/multiple spaces)
  // e.g., "Technical Skills	Bangalore, Karnataka" or "Technical Skills: Python, SQL"
  let headingText = prefixStripped;
  let remainder = '';
  
  // First, check for colon separator
  const colonIndex = prefixStripped.indexOf(':');
  if (colonIndex >= 0) {
    headingText = prefixStripped.slice(0, colonIndex).trim();
    remainder = prefixStripped.slice(colonIndex + 1).trim();
  } else {
    // No colon; check for tab or multiple spaces indicating location/extra info
    // Split on tabs or 2+ consecutive spaces to isolate the heading
    const tabIndex = prefixStripped.indexOf('\t');
    const multiSpaceMatch = prefixStripped.match(/  +/);
    const multiSpaceIndex = multiSpaceMatch ? prefixStripped.indexOf(multiSpaceMatch[0]) : -1;
    
    if (tabIndex >= 0 || multiSpaceIndex >= 0) {
      const splitIndex = Math.max(tabIndex, multiSpaceIndex);
      headingText = prefixStripped.slice(0, splitIndex).trim();
      remainder = prefixStripped.slice(splitIndex).trim();
    }
  }
  
  const normalizedHeading = normalizeForMatch(headingText);

  if (!normalizedHeading || !SECTION_ALIASES[normalizedHeading]) return null;

  return {
    section: SECTION_ALIASES[normalizedHeading],
    remainder: remainder
  };
}

function parseResumeSections(text) {
  const lines = String(text || '').split('\n');
  const sections = {};
  const orderedSections = [];
  let currentSection = 'general';

  const pushLine = (section, content) => {
    if (!content) return;
    if (!sections[section]) {
      sections[section] = [];
      orderedSections.push(section);
    }
    sections[section].push(content);
  };

  lines.forEach(rawLine => {
    const line = rawLine.trim();
    if (!line) {
      pushLine(currentSection, '');
      return;
    }

    const heading = detectSectionHeading(line);
    if (heading) {
      currentSection = heading.section;
      if (!sections[currentSection]) {
        sections[currentSection] = [];
        orderedSections.push(currentSection);
      }
      if (heading.remainder) {
        sections[currentSection].push(heading.remainder);
      }
      return;
    }

    pushLine(currentSection, line);
  });

  const sectionTexts = {};
  orderedSections.forEach(section => {
    sectionTexts[section] = (sections[section] || [])
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  });

  return {
    sections: sectionTexts,
    orderedSections
  };
}

function findSkillMatches(text, source, sourceWeight) {
  const normalizedText = ` ${normalizeForMatch(text)} `;
  const matches = [];

  SKILL_INDEX.forEach(skill => {
    const matchedAlias = skill.aliases.find(alias => normalizedText.includes(` ${alias} `));
    if (matchedAlias) {
      matches.push({
        skill: skill.name,
        category: skill.category,
        source,
        sourceWeight,
        matchedAlias
      });
      return;
    }

    const heuristics = SKILL_HEURISTICS[skill.name] || [];
    if (heuristics.some(pattern => pattern.test(normalizedText))) {
      matches.push({
        skill: skill.name,
        category: skill.category,
        source,
        sourceWeight,
        matchedAlias: 'heuristic'
      });
    }
  });

  return matches;
}

function extractSkillAnalysis(text) {
  if (!text || typeof text !== 'string') {
    return {
      all: [],
      technical: [],
      soft: [],
      bySection: {},
      details: [],
      detectedSections: []
    };
  }

  const normalizedSourceText = normalizeResumeText(text);
  const sectionParse = parseResumeSections(normalizedSourceText);
  const matchesBySkill = new Map();
  const matchesBySection = {};

  console.log('[Resume Parser] === HYBRID SKILL EXTRACTION START ===');
  console.log('[Resume Parser] Detected sections:', sectionParse.orderedSections);

  const registerMatches = (source, sectionText, priority) => {
    if (!sectionText) return;

    const matches = findSkillMatches(sectionText, source, priority);
    matchesBySection[source] = matches.map(item => item.skill);

    if (matches.length > 0) {
      console.log(`[Resume Parser] Section "${source}" text preview:`, sectionText.substring(0, 300));
      console.log(`[Resume Parser] Section "${source}" matches:`, matches.map(item => item.skill));
    }

    matches.forEach(match => {
      const current = matchesBySkill.get(match.skill);
      if (!current || match.sourceWeight > current.sourceWeight) {
        matchesBySkill.set(match.skill, {
          skill: match.skill,
          category: match.category,
          source: match.source,
          sourceWeight: match.sourceWeight,
          matchedAlias: match.matchedAlias,
          sources: current ? Array.from(new Set([...(current.sources || []), match.source])) : [match.source]
        });
        return;
      }

      current.sources = Array.from(new Set([...(current.sources || []), match.source]));
      if (!current.source && match.source) {
        current.source = match.source;
      }
    });
  };

  ['skills', 'softSkills'].forEach(sectionName => {
    registerMatches(sectionName, sectionParse.sections[sectionName] || '', SECTION_PRIORITY[sectionName]);
  });

  ['projects', 'experience', 'certifications', 'summary'].forEach(sectionName => {
    registerMatches(sectionName, sectionParse.sections[sectionName] || '', SECTION_PRIORITY[sectionName]);
  });

  registerMatches('global', normalizedSourceText, SECTION_PRIORITY.global);

  const details = Array.from(matchesBySkill.values()).sort((left, right) => {
    if ((right.sourceWeight || 0) !== (left.sourceWeight || 0)) {
      return (right.sourceWeight || 0) - (left.sourceWeight || 0);
    }
    return left.skill.localeCompare(right.skill);
  });

  const all = details.map(item => item.skill);
  const technical = details.filter(item => item.category === 'technical').map(item => item.skill);
  const soft = details.filter(item => item.category === 'soft').map(item => item.skill);

  console.log('[Resume Parser] Globally matched skills:', matchesBySection.global || []);
  console.log('[Resume Parser] Final skills array:', all);
  console.log('[Resume Parser] Technical skills:', technical);
  console.log('[Resume Parser] Soft skills:', soft);
  console.log('[Resume Parser] === HYBRID SKILL EXTRACTION END ===');

  return {
    all,
    technical,
    soft,
    bySection: matchesBySection,
    details,
    detectedSections: sectionParse.orderedSections
  };
}

/**
 * Normalize text by removing punctuation, extra spaces, special characters
 * This aggressive normalization helps catch skills with varied formatting
 */
function normalizeText(text) {
  return normalizeForMatch(text);
}

/**
 * Get all normalized variations for a skill
 */
function getSkillVariations(skill) {
  const normalized = normalizeSkillAlias(skill);
  const variations = new Set();

  variations.add(normalized);
  variations.add(normalized.replace(/\s+/g, ''));
  variations.add(normalized.replace(/\s+/g, '-'));
  variations.add(normalized.replace(/\s+/g, '_'));

  return Array.from(variations);
}

/**
 * Extract text from a file path. Uses specialized parsers when available.
 * Returns { text, warning }
 */
async function extractTextFromFile(filePath, filename, mimetype) {
  if (!filePath || !fs.existsSync(filePath)) return { text: '', warning: 'No file content found.' };
  const ext = path.extname(String(filename || filePath)).toLowerCase();

  try {
    if (ext === '.txt' || mimetype === 'text/plain') {
      const txt = await fs.promises.readFile(filePath, 'utf-8');
      return { text: txt, warning: null };
    }

    if (ext === '.pdf' || mimetype === 'application/pdf') {
      const data = new Uint8Array(await fs.promises.readFile(filePath));
      try {
        const pdfjsLib = await loadPdfjsLib();
        if (!pdfjsLib) {
          return { text: '', warning: 'PDF parsing library not available.' };
        }

        const pdf = await pdfjsLib.getDocument({
          data,
          disableWorker: true,
          useWorkerFetch: false
        }).promise;
        let fullText = '';
        
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map(item => item.str).join(' ');
          fullText += pageText + '\n';
        }
        
        return { text: fullText.trim(), warning: null };
      } catch (pdfErr) {
        return { text: '', warning: `PDF parsing failed: ${pdfErr.message}` };
      }
    }

    if (ext === '.docx' || mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      if (!mammoth) {
        return { text: '', warning: 'DOCX parsing library not installed (mammoth).' };
      }
      const result = await mammoth.extractRawText({ path: filePath });
      return { text: result && result.value ? result.value : '', warning: null };
    }

    return { text: '', warning: 'Unsupported format. Supported: PDF, DOCX, TXT.' };
  } catch (error) {
    return { text: '', warning: `Parsing failed: ${error.message}` };
  }
}

/**
 * Extract skills from resume text with a hybrid ATS-style approach.
 */
function extractSkills(text) {
  return extractSkillAnalysis(text).all;
}

/**
 * Extract education from resume text
 */
function extractEducation(text) {
  if (!text || typeof text !== 'string') return [];
  
  const textLower = text.toLowerCase();
  const education = [];
  
  const educationKeywords = ['b.tech', 'b.e.', 'btech', 'bachelor', 'master', 'm.tech', 'mtech', 'mba', 'diploma', 'graduation'];
  const degreePatterns = ['b.tech', 'b.sc', 'b.a', 'b.e.', 'mba', 'm.tech', 'm.sc'];
  
  degreePatterns.forEach(pattern => {
    if (textLower.includes(pattern)) {
      education.push(pattern.toUpperCase());
    }
  });
  
  return education.length > 0 ? education : [];
}

/**
 * Extract experience years from resume text
 */
function extractExperience(text) {
  if (!text || typeof text !== 'string') return [];
  
  const matches = text.match(/(\d+)\s*\+?\s*years?\s+of\s+experience/i);
  if (matches) {
    return [parseInt(matches[1], 10)];
  }
  
  return [];
}

function extractCertifications(text) {
  if (!text || typeof text !== 'string') return [];
  const certs = [];
  const certKeywords = ['aws certified', 'azure', 'google cloud', 'pmp', 'scrum master', 'tableau certified', 'oracle certified'];
  const lower = text.toLowerCase();
  certKeywords.forEach(keyword => {
    if (lower.includes(keyword)) certs.push(keyword);
  });
  return certs;
}

/**
 * Parse resume file and extract all data
 */
/**
 * Parse resume from a file path. Returns safe object.
 */
async function parseResumeFromFile(filePath, filename, mimetype) {
  console.log('[Resume Parser] === FILE PARSING START ===');
  console.log('[Resume Parser] File:', filePath || filename || 'unknown');
  
  try {
    const { text, warning } = await extractTextFromFile(filePath, filename, mimetype);

    // Comprehensive text cleaning while preserving line structure for ATS-style section parsing.
    const cleaned = normalizeResumeText(text || '');

    // Remove possible site navigation fragments
    const navRemoved = cleaned.replace(/Job Automation System\s*\|\s*[^\n]+/gi, '').trim();

    console.log('[Resume Parser] Raw text length:', text.length);
    console.log('[Resume Parser] Normalized text length:', cleaned.length);
    console.log('[Resume Parser] Cleaned text length:', navRemoved.length);
    console.log('[Resume Parser] Text preview (first 400 chars):', navRemoved.substring(0, 400));

    // Extract all data
    const skillAnalysis = extractSkillAnalysis(navRemoved);
    const skills = skillAnalysis.all;
    const education = extractEducation(navRemoved);
    const experience = extractExperience(navRemoved);
    const certifications = extractCertifications(navRemoved);

    console.log('[Resume Parser] === EXTRACTION COMPLETE ===');
    console.log('[Resume Parser] Extracted:', {
      skills_count: skills.length,
      technical_skills_count: skillAnalysis.technical.length,
      soft_skills_count: skillAnalysis.soft.length,
      education_count: education.length,
      experience_years: experience.length > 0 ? experience[0] : 'N/A',
      certifications_count: certifications.length
    });

    return {
      success: true,
      warning,
      skills,
      technicalSkills: skillAnalysis.technical,
      softSkills: skillAnalysis.soft,
      skillBreakdown: {
        all: skillAnalysis.all,
        technical: skillAnalysis.technical,
        soft: skillAnalysis.soft,
        bySection: skillAnalysis.bySection,
        details: skillAnalysis.details,
        detectedSections: skillAnalysis.detectedSections
      },
      skillDetails: skillAnalysis.details,
      education,
      experience,
      certifications,
      text: navRemoved.substring(0, 5000),
      error: null
    };
  } catch (error) {
    console.error('[Resume Parser] === PARSING FAILED ===');
    console.error('[Resume Parser] Error:', error && error.message);
    
    return {
      success: false,
      error: error && error.message ? error.message : 'Unknown parsing error',
      skills: [],
      technicalSkills: [],
      softSkills: [],
      skillBreakdown: { all: [], technical: [], soft: [], bySection: {}, details: [], detectedSections: [] },
      skillDetails: [],
      education: [],
      experience: [],
      certifications: [],
      text: ''
    };
  }
}

module.exports = {
  parseResumeFromFile,
  extractSkills,
  extractSkillAnalysis,
  extractEducation,
  extractExperience,
  extractCertifications,
  COMMON_SKILLS: flattenSkillDatabase(MASTER_SKILLS)
};

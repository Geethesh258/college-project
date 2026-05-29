const fs = require('fs');
const path = require('path');
const utils = require('../utils/resumeParser');

function cleanResumeText(text) {
  if (!text || typeof text !== 'string') return '';

  // Normalize unicode and common LaTeX artifacts
  let t = text.replace(/\u2013|\u2014/g, '-');
  t = t.replace(/\u00A0/g, ' ');
  t = t.replace(/\s*\n\s*/g, '\n');

  // Remove repeated non-breaking spaces and weird bullets
  t = t.replace(/[\u2022\u2023\u25E6\u2043\u2219]/g, '-');

  // Merge very short lines that are likely column breaks
  const lines = t.split('\n');
  const merged = [];
  for (let i = 0; i < lines.length; i++) {
    const cur = lines[i].trim();
    if (!cur) { merged.push(''); continue; }
    if (cur.length < 40 && i + 1 < lines.length && lines[i + 1].trim().length < 60) {
      // join with next line if both are short (likely broken sentence)
      const next = lines[i + 1].trim();
      merged.push((cur + ' ' + next).replace(/\s+/g, ' '));
      i++;
      continue;
    }
    merged.push(cur);
  }
  t = merged.join('\n');

  // Normalize spaces and remove repeated newlines
  t = t.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

  return t;
}

function computeConfidence(parsed) {
  // parsed comes from utils.parseResumeFromFile
  const textLen = parsed && parsed.text ? parsed.text.length : 0;
  const skillsCount = parsed && parsed.skillBreakdown && Array.isArray(parsed.skillBreakdown.all) ? parsed.skillBreakdown.all.length : 0;
  const sections = parsed && parsed.skillBreakdown && parsed.skillBreakdown.detectedSections ? parsed.skillBreakdown.detectedSections.length : 0;

  let score = 0;
  if (textLen > 2000) score += 40;
  else if (textLen > 1000) score += 25;
  else if (textLen > 400) score += 10;

  if (skillsCount >= 8) score += 40;
  else if (skillsCount >= 4) score += 20;
  else if (skillsCount >= 1) score += 10;

  if (sections >= 3) score += 20;

  score = Math.min(100, score);
  let label = 'Low Confidence';
  if (score >= 75) label = 'High Confidence';
  else if (score >= 45) label = 'Medium Confidence';

  return { score, label };
}

async function parseResumeFromFile(filePath, filename, mimetype) {
  try {
    if (!filePath || !fs.existsSync(filePath)) {
      return { success: false, error: 'file_not_found', text: '', skills: [], skillBreakdown: { all: [] }, education: [], experience: [], certifications: [] };
    }

    // Delegate to existing parser which handles PDF/DOCX/TXT. This wrapper improves cleaning
    const parsed = await utils.parseResumeFromFile(filePath, filename, mimetype);

    // Clean extracted text more aggressively for LaTeX/Overleaf artifacts
    const cleaned = cleanResumeText(parsed && parsed.text ? parsed.text : '');

    // Re-run section parsing and skill extraction on cleaned text
    const skillAnalysis = utils.extractSkillAnalysis(cleaned);
    const education = utils.extractEducation(cleaned);
    const experience = utils.extractExperience(cleaned);
    const certifications = utils.extractCertifications(cleaned);

    const out = {
      success: parsed && parsed.success,
      warning: parsed && parsed.warning,
      skills: skillAnalysis.all,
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
      education,
      experience,
      certifications,
      text: cleaned.substring(0, 10000)
    };

    const confidence = computeConfidence(out);
    out.parsing_confidence = confidence.label;
    out.parsing_confidence_score = confidence.score;

    console.log('[ResumeParserService] parse summary:', {
      file: path.basename(filePath),
      extracted_len: (parsed && parsed.text ? parsed.text.length : 0),
      cleaned_len: out.text.length,
      skills_count: out.skills.length,
      sections: out.skillBreakdown.detectedSections.length,
      confidence: out.parsing_confidence_score
    });

    return out;
  } catch (error) {
    console.error('[ResumeParserService] Error parsing file:', error && error.message);
    return { success: false, error: error && error.message, skills: [], technicalSkills: [], softSkills: [], skillBreakdown: { all: [] }, education: [], experience: [], certifications: [], text: '' };
  }
}

module.exports = {
  parseResumeFromFile,
  cleanResumeText
};

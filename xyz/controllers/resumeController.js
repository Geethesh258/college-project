const Resume = require('../models/Resume');
const resumeParser = require('../utils/resumeParser');
const resumeParserService = require('../services/resumeParserService');
const atsEngineV2 = require('../services/atsEngineV2');
const rankingHelper = require('../utils/rankingHelper');
const recommendationController = require('./recommendationController');
const { uploadDir } = require('../middleware/uploadMiddleware');
const path = require('path');
const fs = require('fs');

function buildResumeInsights(parsed) {
  const skillBreakdown = parsed.skillBreakdown || {};
  const technicalSkills = Array.isArray(skillBreakdown.technical) ? skillBreakdown.technical : (Array.isArray(parsed.technicalSkills) ? parsed.technicalSkills : []);
  const softSkills = Array.isArray(skillBreakdown.soft) ? skillBreakdown.soft : (Array.isArray(parsed.softSkills) ? parsed.softSkills : []);
  const allSkills = Array.isArray(skillBreakdown.all) ? skillBreakdown.all : (Array.isArray(parsed.skills) ? parsed.skills : []);
  const skillCount = allSkills.length;
  const educationCount = (parsed.education || []).length;
  const certCount = (parsed.certifications || []).length;
  const expYears = Array.isArray(parsed.experience) && parsed.experience.length > 0 ? parsed.experience[0] : 0;
  const skillDetails = Array.isArray(parsed.skillDetails) ? parsed.skillDetails : (Array.isArray(skillBreakdown.details) ? skillBreakdown.details : []);
  const weightedSkillSignals = skillDetails.reduce((total, item) => total + (item.sourceWeight || 1), 0);

  // Improved scoring logic for realistic resume evaluation
  let score = 30; // Base score

  // Skills scoring (up to 40 points)
  if (technicalSkills.length >= 8) score += 28;
  else if (technicalSkills.length >= 5) score += 22;
  else if (technicalSkills.length >= 3) score += 15;
  else if (technicalSkills.length >= 1) score += 8;

  if (softSkills.length >= 4) score += 10;
  else if (softSkills.length >= 2) score += 6;
  else if (softSkills.length >= 1) score += 3;

  if (weightedSkillSignals >= 20) score += 8;
  else if (weightedSkillSignals >= 10) score += 6;
  else if (weightedSkillSignals >= 5) score += 3;

  // Education scoring (up to 15 points)
  if (educationCount >= 2) score += 15;
  else if (educationCount >= 1) score += 10;

  // Certification scoring (up to 10 points)
  if (certCount >= 3) score += 10;
  else if (certCount >= 2) score += 7;
  else if (certCount >= 1) score += 5;

  // Experience scoring (up to 15 points)
  if (expYears >= 5) score += 15;
  else if (expYears >= 3) score += 12;
  else if (expYears >= 1) score += 8;

  // Bonus for text length (indicates detailed resume) - up to 10 points
  const textLen = (parsed.text || '').length;
  if (textLen >= 3000) score += 10;
  else if (textLen >= 2000) score += 7;
  else if (textLen >= 1000) score += 3;

  // Cap score at 100
  score = Math.min(100, score);

  const suggestions = [];
  if (technicalSkills.length < 5) suggestions.push('Expand your technical skills section. Aim for 5+ relevant tools/languages.');
  if (softSkills.length < 3) suggestions.push('Add soft skills such as communication, teamwork, and analytical thinking.');
  if (!educationCount) suggestions.push('Include your educational background to strengthen your profile.');
  if (!certCount) suggestions.push('Add professional certifications (AWS, Google Cloud, Tableau Certified, etc.) to stand out.');
  if (!expYears) suggestions.push('Clearly mention your years of experience to help recruiters assess your seniority level.');
  if (textLen < 1000) suggestions.push('Add more detail to your resume: projects, achievements, and responsibilities.');

  return {
    resume_score: score,
    suggestions
  };
}

/**
 * Show Resume Lab page
 */
exports.showResumePage = async (req, res, next) => {
  try {
    const latestResume = await Resume.getLatest();
    const recommendationContext = await recommendationController.getRecommendationBlocks(req).catch(() => ({
      latestResume: null,
      recommendations: [],
      rolePredictions: [],
      usageMap: {},
      appliedCount: 0,
      jobsCount: 0
    }));
    const skillBreakdown = latestResume && latestResume.skill_breakdown ? latestResume.skill_breakdown : { all: [], technical: [], soft: [] };
    const baselineSkills = ['python', 'sql', 'excel', 'power bi', 'tableau', 'react', 'node.js'];
    const resumeSkills = Array.isArray(skillBreakdown.all) && skillBreakdown.all.length > 0
      ? skillBreakdown.all.map(s => String(s).toLowerCase())
      : (latestResume && Array.isArray(latestResume.skills) ? latestResume.skills.map(s => String(s).toLowerCase()) : []);
    const technicalSkills = Array.isArray(skillBreakdown.technical) ? skillBreakdown.technical : [];
    const softSkills = Array.isArray(skillBreakdown.soft) ? skillBreakdown.soft : [];
    const missingSkills = baselineSkills.filter(skill => !resumeSkills.includes(skill));
    const strength = technicalSkills.length >= 8 ? 'Strong' : (technicalSkills.length >= 4 ? 'Moderate' : 'Needs Improvement');

    res.render('resume', {
      title: 'Resume Lab',
      activePage: 'resume',
      resume: latestResume,
      resumeMessage: req.query.msg || '',
      resumeSkillStats: {
        total: resumeSkills.length,
        technical: technicalSkills.length,
        soft: softSkills.length,
        missing: missingSkills.length
      },
      resumeInsights: {
        missingSkills,
        strength,
        recommendations: latestResume && latestResume.resume_score >= 70
          ? ['Your resume is strong. Keep tailoring it per job description.']
          : [
              'Add measurable impact in project bullets.',
              'Highlight role-specific tools in summary.',
              'Include certifications and advanced BI/ML skills.'
            ]
      },
      recommendedJobs: recommendationContext.recommendations.slice(0, 4),
      recommendedRoles: recommendationContext.rolePredictions,
      recommendationMessage: latestResume ? '' : 'Upload your resume to unlock AI recommendations.',
      usageMap: recommendationContext.usageMap
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Upload resume file
 */
exports.uploadResume = async (req, res, next) => {
  try {
    console.log('[Resume] File received:', req.file ? req.file.originalname : 'none');

    if (!req.file) {
      console.warn('[Resume] No file in request');
      return res.status(400).json({ success: false, message: 'Please upload a resume file.' });
    }

    const originalName = req.file.originalname || 'resume-upload';
    const savedName = `${Date.now()}-${originalName.replace(/\s+/g, '-')}`;
    const filePath = path.join(uploadDir, savedName);

    // Ensure upload directory exists
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
      console.log('[Resume] Created upload directory:', uploadDir);
    }

    // Persist uploaded file (req.file.buffer available because multer memoryStorage used)
    try {
      fs.writeFileSync(filePath, req.file.buffer);
      console.log('[Resume] Stored at:', filePath);
    } catch (fsErr) {
      console.error('[Resume] Failed to write file to disk:', fsErr.message);
      return res.status(500).json({ success: false, message: 'Failed to save uploaded file.' });
    }

    // Parse resume from saved file path (preferred) — logs for source
    let parseResult = { success: false, skills: [], education: [], experience: [], certifications: [], text: '', warning: null };
      try {
      console.log('[Resume] Parser input file:', filePath, 'mime:', req.file.mimetype, 'using resumeParserService');
      if (typeof resumeParserService.parseResumeFromFile === 'function') {
        parseResult = await resumeParserService.parseResumeFromFile(filePath, originalName, req.file.mimetype) || parseResult;
      } else if (typeof resumeParser.parseResumeFromFile === 'function') {
        parseResult = await resumeParser.parseResumeFromFile(filePath, originalName, req.file.mimetype) || parseResult;
      } else if (typeof resumeParser.parseResume === 'function') {
        // backward-compat
        parseResult = resumeParser.parseResume(req.file.buffer, originalName) || parseResult;
      }
      console.log('[Resume] Parser status:', parseResult.success ? 'success' : 'fallback');
      if (!parseResult.success) console.warn('[Resume] Parser error:', parseResult.error || '(no details)');
    } catch (parseErr) {
      console.error('[Resume] Parser threw error:', parseErr && parseErr.message);
      parseResult = { success: false, skills: [], education: [], experience: [], certifications: [], text: '', error: parseErr && parseErr.message };
    }

    const insights = buildResumeInsights(parseResult);

    // Save to DB (safe) with detailed pre-insert logging
    let resumeId = null;
    try {
      console.log('[Resume] Saving metadata to DB — preview:', {
        filename: originalName,
        saved_path: filePath,
        skills: (parseResult.skills || []).slice(0, 8),
        extracted_text_len: (parseResult.text || '').length,
        user_id: req.user ? req.user.id : null
      });

      resumeId = await Resume.save({
        filename: originalName,
        file_path: filePath,
        skills: parseResult.skills || [],
        skill_breakdown: parseResult.skillBreakdown || { all: parseResult.skills || [], technical: [], soft: [], bySection: {}, details: [], detectedSections: [] },
        education: parseResult.education || [],
        experience: parseResult.experience || [],
        certifications: parseResult.certifications || [],
        resume_score: insights.resume_score,
        extracted_text: parseResult.text || '',
        parsing_confidence: parseResult.parsing_confidence || null,
        parsing_confidence_score: parseResult.parsing_confidence_score || null,
        source: req.body && req.body.source ? String(req.body.source).slice(0,200) : 'Uploaded'
      });
      console.log(`[Resume] Uploaded: ${originalName} (ID: ${resumeId})`);
    } catch (dbErr) {
      console.error('[Resume] DB save failed:', dbErr && dbErr.message);
      // include stack for debugging in logs
      console.error(dbErr && dbErr.stack);
      return res.status(500).json({ success: false, message: 'Failed to persist resume metadata.' });
    }

    // Respond JSON (always)
    return res.json({
      success: true,
      message: parseResult.warning || 'Resume uploaded successfully',
      warning: parseResult.warning || null,
      resume: {
        id: resumeId,
        filename: originalName,
        skills: parseResult.skills || [],
        skillBreakdown: parseResult.skillBreakdown || { all: parseResult.skills || [], technical: [], soft: [] },
        education: parseResult.education || [],
        experience: parseResult.experience || [],
        certifications: parseResult.certifications || [],
        resume_score: insights.resume_score,
        suggestions: insights.suggestions
      },
      parseStatus: parseResult.success ? 'success' : 'fallback'
    });
  } catch (error) {
    console.error('[Resume] Upload unexpected failure:', error && error.message);
    // Always return JSON for AJAX callers
    return res.status(500).json({ success: false, message: 'Unexpected server error during upload.' });
  }
};

/**
 * Analyze resume vs job
 */
exports.analyzeResumeVsJob = async (req, res, next) => {
  try {
    const jobId = req.params.jobId;

    // Get latest resume
    const resume = await Resume.getLatest();
    if (!resume) {
      return res.status(200).json({ 
        success: false, 
        message: 'Upload your resume to unlock AI matching insights.' 
      });
    }

    // Get job
    const connection = await require('../config/database').getConnection();
    const [jobs] = await connection.query('SELECT * FROM jobs WHERE id = ?', [jobId]);
    connection.release();

    if (!jobs || jobs.length === 0) {
      return res.status(404).json({ success: false, message: 'Job not found' });
    }

    const job = jobs[0];
    // Use ATS Engine V2 for a richer scoring and explanation
    try {
      const atsResult = atsEngineV2.scoreResumeAgainstJob(resume, job);
      const ranking = rankingHelper.calculateFinalScore(job, {
        skills: resume.skills || [],
        title: job.title,
        location: job.location
      });

      res.json({
        success: true,
        analysis: {
          job_title: job.title,
          resume_skills: (resume.skills || []).length,
          matched_skills: atsResult.matchedSkills,
          missing_skills: atsResult.missingSkills,
          match_percentage: Math.round(atsResult.matchedSkills.length / (job.skills ? job.skills.split(',').filter(Boolean).length : 1) * 100) || 0,
          recommendation_score: ranking.final_score,
          recommendation: atsResult.explanation.join(' | '),
          resume_strength: Array.isArray(resume.experience) && resume.experience.length ? `${resume.experience[0]}+ years experience` : 'Fresher',
          career_recommendations: atsResult.explanation,
          resume_score: resume.resume_score || 0,
          ats_score: atsResult.score,
          ats_grade: atsResult.grade
        }
      });
    } catch (e) {
      console.error('[Resume] ATS V2 failed:', e && e.message);
      return res.status(500).json({ success: false, message: 'Failed to compute ATS scoring.' });
    }
  } catch (error) {
    console.error('[Resume] Analyze failed:', error && error.message);
    return res.status(500).json({ success: false, message: 'Failed to analyze resume vs job.' });
  }
};

module.exports = exports;

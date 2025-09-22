
'use server';

import dbConnect from '@/lib/mongodb';
import Session from '@/models/Session';
import PracticeSession from '@/models/PracticeSession';
import SectionState from '@/models/SectionState';
import { weakestSection, nextDifficulty, updatePredictedBand } from '@/services/adaptiveEngine';
import { generateInitialTestQuestions } from '@/ai/flows/generate-initial-test-questions.js';
import { providePersonalizedFeedback } from '@/ai/flows/provide-personalized-feedback.js';
import { generateAudioFeedback } from '@/ai/flows/generate-audio-feedback.js';

// This function now takes adaptive parameters and passes them to the AI flow.
async function generatePracticeQuestions(section, difficulty, currentBand, targetBand, weaknesses, sessionId) {
  console.log(`Generating practice for section: ${section}, difficulty: ${difficulty}, currentBand: ${currentBand}, targetBand: ${targetBand}`);

  // Strategy: Use pre-generated JSON pool first for each user until exhausted, then fall back to AI
  // We track per-user consumption via SectionState.poolCursor[difficulty]
  let usePool = true;
  let poolIndex = 0;
  let sectionState = await SectionState.findOne({ sessionId, section }).lean();
  if (sectionState && sectionState.poolCursor && sectionState.poolCursor[difficulty] != null) {
    poolIndex = sectionState.poolCursor[difficulty];
  }

  try {
    if (usePool) {
      // For pool files, we support object with _history or array of variants
      const fsMod = await import('fs/promises');
      let json;
      try {
        const fsPath = `${process.cwd()}/public/${section}Data_${difficulty}.json`;
        const text = await fsMod.readFile(fsPath, 'utf-8');
        json = JSON.parse(text);
      } catch (e1) {
        // Backward compatibility: try unsuffixed pool file (e.g., readingData.json)
        const fallbackPath = `${process.cwd()}/public/${section}Data.json`;
        const text2 = await fsMod.readFile(fallbackPath, 'utf-8');
        json = JSON.parse(text2);
      }
      let variant;
      if (Array.isArray(json)) {
        if (poolIndex < json.length) {
          variant = json[poolIndex];
        }
      } else if (json && typeof json === 'object') {
        const history = Array.isArray(json._history) ? json._history : [];
        const variants = [json, ...history];
        if (poolIndex < variants.length) {
          variant = variants[poolIndex];
        }
      }
      if (variant) {
        // Increment cursor asynchronously (do not block return)
        SectionState.updateOne(
          { sessionId, section },
          { 
            $setOnInsert: { sessionId, section, createdAt: new Date() },
            $inc: { [`poolCursor.${difficulty}`]: 1 },
          },
          { upsert: true }
        ).catch(() => {});
        return variant;
      }
    }
  } catch (err) {
    console.warn('Pool read failed or exhausted, falling back to AI:', err?.message || err);
  }

  // Fallback to AI
  return await generateInitialTestQuestions({
    section,
    difficulty,
    currentBand,
    targetBand,
    weaknesses,
  });
}

export async function saveInitialScoresAction(data) {
    const { sessionId, scores } = data;
    if (!sessionId || !scores) {
        throw new Error('Session ID and scores are required.');
    }

    try {
        await dbConnect();
        await Session.findOneAndUpdate(
            { sessionId },
            { 
                $set: { initialScores: scores },
                $setOnInsert: { sessionId: sessionId, createdAt: new Date() }
            },
            { upsert: true, new: true }
        );
        return { ok: true };
    } catch (error) {
        console.error('Error saving initial scores:', error);
        return { ok: false, error: 'Failed to save initial scores.' };
    }
}

export async function saveTargetsAction(data) {
  const { sessionId, targetScores } = data;
  if (!sessionId || !targetScores) {
    throw new Error('Session ID and target scores are required.');
  }

  try {
    await dbConnect();
    await Session.findOneAndUpdate(
      { sessionId },
      { $set: { targetScores } },
      { upsert: true, new: true }
    );
    return { ok: true };
  } catch (error) {
    console.error('Error saving targets:', error);
    return { ok: false, error: 'Failed to save targets.' };
  }
}

export async function getPracticeQuestionsAction(input) {
  const { sessionId, section: requestedSection } = input;
  if (!sessionId) {
    throw new Error('Session ID is required.');
  }

  await dbConnect();
  
  let section = requestedSection;
  if (!section) {
    const sectionStates = await SectionState.find({ sessionId }).lean();
    section = weakestSection(sectionStates);
  }
  
  const [sessionData, sectionState] = await Promise.all([
    Session.findOne({ sessionId }).lean(),
    SectionState.findOne({ sessionId, section }).lean()
  ]);

  const weaknesses = sectionState?.weaknesses || [];
  const difficulty = sectionState?.lastDifficulty || 'medium';
  const currentBand = sectionState?.currentBand || sessionData?.initialScores?.[section] || 6.0;
  const targetBand = sessionData?.targetScores?.[section] || 7.5;

  const questions = await generatePracticeQuestions(section, difficulty, currentBand, targetBand, weaknesses, sessionId);

  const practiceSession = await PracticeSession.create({
    sessionId,
    section,
    difficulty,
    questions,
  });

  return {
    practiceSessionId: practiceSession._id.toString(),
    section: practiceSession.section,
    difficulty: practiceSession.difficulty,
    questions: JSON.parse(JSON.stringify(practiceSession.questions)),
  };
}

// Grade multiple choice questions
function gradeMcq(questions, userAnswers) {
  let correct = 0;
  if (!Array.isArray(questions) || !Array.isArray(userAnswers)) {
      console.error("Invalid input to gradeMcq:", { questions, userAnswers });
      return { correct: 0, total: 0, scorePercent: 0, questionResults: [] };
  }
  
  const questionResults = questions.map((q, i) => {
    const correctAnswer = q.correctAnswer || '';
    const userAnswer = userAnswers[i] || 'No Answer';
    const isCorrect = correctAnswer && userAnswer 
      ? userAnswer.trim().toUpperCase().startsWith(correctAnswer.trim().toUpperCase()) 
      : false;
      
    if (isCorrect) {
      correct++;
    }
    
    return {
      question: q.question,
      userAnswer: userAnswer,
      correctAnswer: q.correctAnswer,
      isCorrect: isCorrect,
      explanation: q.explanation,
      options: q.options
    };
  });

  const total = questions.length;
  const scorePercent = total > 0 ? Math.round((correct / total) * 100) : 0;
  return { correct, total, scorePercent, questionResults };
}


export async function submitPracticeAction(input) {
  const { practiceSessionId, userAnswers, speakingAnalysis } = input; // speakingAnalysis optional
  if (!practiceSessionId) {
    throw new Error('Practice session ID is required.');
  }
  await dbConnect();
  
  const practiceSession = await PracticeSession.findById(practiceSessionId).lean();
  if (!practiceSession) {
    throw new Error('Practice session not found.');
  }
  
  const session = await Session.findOne({ sessionId: practiceSession.sessionId }).lean();
  
  let gradingResult = { scorePercent: 0 };
  let feedback = null;
  const section = practiceSession.section;
  const targetBand = session?.targetScores?.[section] || 7.0;

  if (['listening', 'reading'].includes(section)) {
      const questions = practiceSession.questions.questions || [];
      const grade = gradeMcq(questions, userAnswers);
      gradingResult.scorePercent = grade.scorePercent;

      // Check if listening has multiple sections for part-wise feedback
      if (section === 'listening' && practiceSession.questions.sections && Array.isArray(practiceSession.questions.sections)) {
        const sections = practiceSession.questions.sections;
        const partWiseFeedback = {};
        let totalCorrect = 0;
        let totalQuestions = 0;
        let currentQuestionIndex = 0;

        // Generate feedback for each part
        for (let i = 0; i < sections.length; i++) {
          const sectionData = sections[i];
          const sectionQuestions = sectionData.questions || [];
          const partNumber = sectionData.sectionNumber || (i + 1);
          
          // Extract user answers for this part
          const partUserAnswers = userAnswers.slice(currentQuestionIndex, currentQuestionIndex + sectionQuestions.length);
          const partGrade = gradeMcq(sectionQuestions, partUserAnswers);
          
          totalCorrect += partGrade.correct || 0;
          totalQuestions += sectionQuestions.length;
          
          const userResponseText = partGrade.questionResults.map((qr, qi) => 
            `Q${qi+1}: ${qr.userAnswer} (${qr.isCorrect ? 'Correct' : 'Incorrect'})`
          ).join('\n');

          const partFeedback = await providePersonalizedFeedback({
            question: `The user was evaluated on listening section ${partNumber}. Here is the audio transcript:\n\n${sectionData.audioTranscript}`,
            userResponse: userResponseText,
            section: section,
            targetBand: targetBand,
          });

          partFeedback.questionResults = partGrade.questionResults.map((qr, qi) => ({
            ...qr,
            globalIndex: currentQuestionIndex + qi
          }));
          partFeedback.audioTranscript = sectionData.audioTranscript;
          partFeedback.audioUrl = sectionData.audioUrl;

          partWiseFeedback[`part${partNumber}`] = partFeedback;
          currentQuestionIndex += sectionQuestions.length;
        }

        feedback = { partWiseFeedback };
        // Calculate overall score from all parts
        gradingResult.scorePercent = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
        
        // Calculate average estimated band from all parts
        const validParts = Object.values(partWiseFeedback).filter(p => p && p.estimatedBand);
        if (validParts.length > 0) {
          const averageBand = validParts.reduce((sum, p) => sum + p.estimatedBand, 0) / validParts.length;
          feedback.estimatedBand = averageBand;
        }
      } 
      // Check if reading has multiple passages for part-wise feedback
      else if (section === 'reading' && practiceSession.questions.passages && Array.isArray(practiceSession.questions.passages)) {
        const passages = practiceSession.questions.passages;
        const partWiseFeedback = {};
        let totalCorrect = 0;
        let totalQuestions = 0;
        let currentQuestionIndex = 0;

        // Generate feedback for each passage
        for (let i = 0; i < passages.length; i++) {
          const passageData = passages[i];
          const passageQuestions = passageData.questions || [];
          const partNumber = i + 1;
          
          // Extract user answers for this passage
          const partUserAnswers = userAnswers.slice(currentQuestionIndex, currentQuestionIndex + passageQuestions.length);
          const partGrade = gradeMcq(passageQuestions, partUserAnswers);
          
          totalCorrect += partGrade.correct || 0;
          totalQuestions += passageQuestions.length;
          
          const userResponseText = partGrade.questionResults.map((qr, qi) => 
            `Q${qi+1}: ${qr.userAnswer} (${qr.isCorrect ? 'Correct' : 'Incorrect'})`
          ).join('\n');

          const partFeedback = await providePersonalizedFeedback({
            question: `The user was evaluated on reading passage ${partNumber}: "${passageData.passageTitle}". Here is the passage text:\n\n${passageData.passageText}`,
            userResponse: userResponseText,
            section: section,
            targetBand: targetBand,
          });

          partFeedback.questionResults = partGrade.questionResults.map((qr, qi) => ({
            ...qr,
            globalIndex: currentQuestionIndex + qi
          }));
          partFeedback.passageTitle = passageData.passageTitle;
          partFeedback.passageText = passageData.passageText;

          partWiseFeedback[`part${partNumber}`] = partFeedback;
          currentQuestionIndex += passageQuestions.length;
        }

        feedback = { partWiseFeedback };
        // Calculate overall score from all parts
        gradingResult.scorePercent = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
        
        // Calculate average estimated band from all parts
        const validParts = Object.values(partWiseFeedback).filter(p => p && p.estimatedBand);
        if (validParts.length > 0) {
          const averageBand = validParts.reduce((sum, p) => sum + p.estimatedBand, 0) / validParts.length;
          feedback.estimatedBand = averageBand;
        }
      } else {
        // Single section feedback (legacy)
        const userResponseText = grade.questionResults.map((qr, i) => 
          `Q${i+1}: ${qr.userAnswer} (${qr.isCorrect ? 'Correct' : 'Incorrect'})`
        ).join('\n');
        
        const questionText = section === 'listening' 
          ? practiceSession.questions.audioTranscript 
          : practiceSession.questions.passage;

        feedback = await providePersonalizedFeedback({
            question: `The user was evaluated on a ${section} task. Here is the source material:\n\n${questionText}`,
            userResponse: userResponseText,
            section: section,
            targetBand: targetBand,
        });

        feedback.questionResults = grade.questionResults;
        if (section === 'listening') {
          feedback.audioTranscript = practiceSession.questions.audioTranscript;
        }
      }
      
  } else if (section === 'speaking') {
      if (speakingAnalysis) {
        feedback = { partWiseFeedback: speakingAnalysis };
        const validParts = Object.values(speakingAnalysis).filter(p => p && p.estimatedBand);
        if (validParts.length > 0) {
            const averageBand = validParts.reduce((sum, p) => sum + p.estimatedBand, 0) / validParts.length;
            feedback.estimatedBand = averageBand;
            gradingResult.scorePercent = Math.max(0, Math.round(((averageBand - 4) / 5) * 100));
        } else {
            feedback.estimatedBand = 5.0; // Fallback
            gradingResult.scorePercent = 20;
        }
      } else {
        // Handle case where speaking analysis failed or was not provided
        feedback = await providePersonalizedFeedback({
            question: "A user completed a speaking practice but the audio could not be analyzed.",
            userResponse: "No Response Provided",
            section: "speaking",
            targetBand: targetBand,
        });
        feedback.estimatedBand = 4.0;
        gradingResult.scorePercent = 0;
      }
  } else { // Writing 
    // Check if writing has multiple tasks for part-wise feedback
    if ((practiceSession.questions.task1 && practiceSession.questions.task2) || 
        (practiceSession.questions.tasks && Array.isArray(practiceSession.questions.tasks) && practiceSession.questions.tasks.length > 1)) {
      
      let tasks = [];
      if (practiceSession.questions.task1 && practiceSession.questions.task2) {
        // New schema: { task1: { taskPrompt, wordLimit }, task2: {...} }
        tasks = [
          {
            taskNumber: 1,
            taskPrompt: practiceSession.questions.task1.taskPrompt || '',
            wordLimit: practiceSession.questions.task1.wordLimit || '150 words minimum',
            title: 'Writing Task 1'
          },
          {
            taskNumber: 2,
            taskPrompt: practiceSession.questions.task2.taskPrompt || '',
            wordLimit: practiceSession.questions.task2.wordLimit || '250 words minimum',
            title: 'Writing Task 2'
          }
        ];
      } else if (practiceSession.questions.tasks && Array.isArray(practiceSession.questions.tasks)) {
        // Array of tasks
        tasks = practiceSession.questions.tasks.map((task, i) => ({
          taskNumber: i + 1,
          taskPrompt: task.taskPrompt || task.prompt || task.task || '',
          wordLimit: task.wordLimit || `${i === 0 ? '150' : '250'} words minimum`,
          title: task.title || `Writing Task ${i + 1}`
        }));
      }

      const partWiseFeedback = {};
      let totalScore = 0;
      let validTasks = 0;

      // Generate feedback for each task
      for (let i = 0; i < tasks.length; i++) {
        const taskData = tasks[i];
        const taskNumber = taskData.taskNumber;
        const userResponse = Array.isArray(userAnswers) ? (userAnswers[i] || '') : '';
        
        if (userResponse.trim()) {
          const partFeedback = await providePersonalizedFeedback({
            question: `The user was evaluated on ${taskData.title}. Here is the task prompt:\n\n${taskData.taskPrompt}\n\nWord limit: ${taskData.wordLimit}`,
            userResponse: userResponse,
            section: section,
            targetBand: targetBand,
          });

          partFeedback.taskPrompt = taskData.taskPrompt;
          partFeedback.wordLimit = taskData.wordLimit;
          partFeedback.title = taskData.title;
          partFeedback.userResponse = userResponse;
          partFeedback.wordCount = userResponse.trim().split(/\s+/).length;

          partWiseFeedback[`part${taskNumber}`] = partFeedback;

          if (partFeedback.estimatedBand) {
            totalScore += partFeedback.estimatedBand;
            validTasks++;
          }
        }
      }

      feedback = { partWiseFeedback };
      
      // Calculate overall score from all tasks
      if (validTasks > 0) {
        const averageBand = totalScore / validTasks;
        feedback.estimatedBand = averageBand;
        gradingResult.scorePercent = Math.max(0, Math.round(((averageBand - 4) / 5) * 100));
      } else {
        feedback.estimatedBand = 4.0;
        gradingResult.scorePercent = 0;
      }
    } else {
      // Single task feedback (legacy)
      const userResponseText = Array.isArray(userAnswers) ? userAnswers[0] : '';
      feedback = await providePersonalizedFeedback({
          question: practiceSession.questions.task || JSON.stringify(practiceSession.questions),
          userResponse: userResponseText,
          section: section,
          targetBand: targetBand,
      });
      if (feedback && feedback.estimatedBand) {
          gradingResult.scorePercent = Math.max(0, Math.round(((feedback.estimatedBand - 4) / 5) * 100));
      } else {
          gradingResult.scorePercent = 50;
      }
    }
  }
  
  // Update the practice session document with the results
  await PracticeSession.findByIdAndUpdate(practiceSessionId, {
    userAnswers: userAnswers,
    scorePercent: gradingResult.scorePercent,
    feedback: feedback,
    endedAt: new Date(),
  });

  // Update the user's overall state for that section
  let sectionState = await SectionState.findOne({ sessionId: practiceSession.sessionId, section: section });
  if (!sectionState) {
    sectionState = new SectionState({
        sessionId: practiceSession.sessionId,
        section: section,
        currentBand: session?.initialScores?.[section] || 6.0,
        lastDifficulty: 'medium',
        history: [],
    });
  }
  
  const prevBand = sectionState.currentBand;
  const newPredictedBand = updatePredictedBand(prevBand, gradingResult.scorePercent);
  const newDifficulty = nextDifficulty(sectionState.lastDifficulty, gradingResult.scorePercent);

  sectionState.currentBand = newPredictedBand;
  sectionState.lastDifficulty = newDifficulty;
  sectionState.history.push({
    at: new Date(),
    scorePercent: gradingResult.scorePercent,
    band: newPredictedBand,
    difficulty: practiceSession.difficulty,
  });
  sectionState.updatedAt = new Date();
  
  await sectionState.save();

  return {
    scorePercent: gradingResult.scorePercent,
    predictedBand: newPredictedBand,
    nextDifficulty: newDifficulty,
    lastSection: section,
    feedback: feedback,
  };
}


export async function getInitialTestQuestionsAction(input) {
  const { sessionId, section, difficulty, currentBand, targetBand, weaknesses } = input;
  // If we have a sessionId, use the same pool-first strategy as practice
  if (sessionId) {
    return await generatePracticeQuestions(
      section,
      difficulty || 'medium',
      currentBand,
      targetBand,
      weaknesses,
      sessionId
    );
  }
  // Fallback: direct AI generation (legacy path)
  return await generateInitialTestQuestions({
    section,
    difficulty: difficulty || 'medium',
    currentBand,
    targetBand,
    weaknesses,
  });
}

async function calculateStreak(sessionId) {
  const sessions = await PracticeSession.find({ sessionId }).sort({ startedAt: 'desc' }).lean();
  if (sessions.length === 0) return 0;

  let uniqueDays = [...new Set(sessions.map(s => s.startedAt.toISOString().split('T')[0]))];
  uniqueDays.sort().reverse(); // Sort days descending

  if (uniqueDays.length === 0) return 0;

  let streak = 0;
  let currentDate = new Date();
  
  // Check if there was a session today or yesterday to start the streak
  const todayStr = currentDate.toISOString().split('T')[0];
  currentDate.setDate(currentDate.getDate() - 1);
  const yesterdayStr = currentDate.toISOString().split('T')[0];

  let lastSessionDay = uniqueDays[0];

  if (lastSessionDay === todayStr || lastSessionDay === yesterdayStr) {
      streak = 1;
      let lastDate = new Date(lastSessionDay);
      for (let i = 1; i < uniqueDays.length; i++) {
          let currentDay = new Date(uniqueDays[i]);
          let expectedPreviousDay = new Date(lastDate);
          expectedPreviousDay.setDate(lastDate.getDate() - 1);

          if (currentDay.toISOString().split('T')[0] === expectedPreviousDay.toISOString().split('T')[0]) {
              streak++;
              lastDate = currentDay;
          } else {
              break; // Streak broken
          }
      }
  }
  
  return streak;
}


export async function getDashboardDataAction(sessionId) {
    if (!sessionId) {
        throw new Error('Session ID is required.');
    }
    
    await dbConnect();
    
    const [session, sectionStates, streak] = await Promise.all([
        Session.findOne({ sessionId }).lean(),
        SectionState.find({ sessionId }).lean(),
        calculateStreak(sessionId)
    ]);
    
    const sections = ['listening', 'reading', 'writing', 'speaking'];
    const dashboardData = {
        targetScores: session?.targetScores || {},
        sectionDetails: {},
        streak: streak,
    };
    
    let totalPredictedBand = 0;
    let sectionsWithScores = 0;

    for (const section of sections) {
        const state = sectionStates.find(s => s.section === section);
        const initialScore = session?.initialScores?.[section] || 0;
        const predictedBand = state?.currentBand || initialScore;
        
        if (predictedBand > 0) {
            totalPredictedBand += predictedBand;
            sectionsWithScores++;
        }

        dashboardData.sectionDetails[section] = {
            predictedBand: predictedBand,
            targetBand: session?.targetScores?.[section] || 0,
            // Get last 5 scores from history, and ensure there's always at least one data point if a score exists
            history: (state?.history || []).slice(-5).map(h => ({ score: h.band })),
        };
    }
    
    dashboardData.overallPredicted = sectionsWithScores > 0 
        ? totalPredictedBand / sectionsWithScores 
        : 0;

    return JSON.parse(JSON.stringify(dashboardData));
}

// Bridge full test sections to existing practice grading
export async function submitFullTestSectionAction({ sessionId, section, questions, userAnswers, speakingAnalysis }) {
  if (!sessionId || !section) {
    throw new Error('sessionId and section are required.');
  }
  
  await dbConnect();

  // Create a temporary practice session (reuse existing flow)
  const tempSession = await PracticeSession.create({
    sessionId,
    section,
    difficulty: 'medium', // full test is always medium difficulty
    questions,
    startedAt: new Date(),
    context: 'full-test' // Mark as full test from the start
  });

  // Use your existing practice grading (no new code!)
  const result = await submitPracticeAction({
    practiceSessionId: tempSession._id,
    userAnswers,
    speakingAnalysis
  });

  return result;
}

// Add realistic IELTS band calculation
function calculateRealisticBand(section, scorePercent, totalQuestions = 40) {
  const correctAnswers = Math.round((scorePercent / 100) * totalQuestions);
  
  if (section === 'listening') {
    // IELTS Listening band score conversion
    if (correctAnswers >= 39) return 9.0;
    if (correctAnswers >= 37) return 8.5;
    if (correctAnswers >= 35) return 8.0;
    if (correctAnswers >= 32) return 7.5;
    if (correctAnswers >= 30) return 7.0;
    if (correctAnswers >= 26) return 6.5;
    if (correctAnswers >= 23) return 6.0;
    if (correctAnswers >= 18) return 5.5;
    if (correctAnswers >= 16) return 5.0;
    if (correctAnswers >= 13) return 4.5;
    if (correctAnswers >= 10) return 4.0;
    return 3.5;
  }
  
  if (section === 'reading') {
    // IELTS Academic Reading band score conversion
    if (correctAnswers >= 39) return 9.0;
    if (correctAnswers >= 37) return 8.5;
    if (correctAnswers >= 35) return 8.0;
    if (correctAnswers >= 33) return 7.5;
    if (correctAnswers >= 30) return 7.0;
    if (correctAnswers >= 27) return 6.5;
    if (correctAnswers >= 23) return 6.0;
    if (correctAnswers >= 19) return 5.5;
    if (correctAnswers >= 15) return 5.0;
    if (correctAnswers >= 13) return 4.5;
    if (correctAnswers >= 10) return 4.0;
    return 3.5;
  }
  
  // For writing/speaking, use reasonable scaling
  if (scorePercent >= 90) return 8.0;
  if (scorePercent >= 80) return 7.5;
  if (scorePercent >= 70) return 7.0;
  if (scorePercent >= 60) return 6.5;
  if (scorePercent >= 50) return 6.0;
  if (scorePercent >= 40) return 5.5;
  if (scorePercent >= 30) return 5.0;
  if (scorePercent >= 20) return 4.5;
  return 4.0;
}


export async function generateAudioFeedbackAction(text) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        return { audioContent: null, error: 'Invalid input text.' };
    }
    
    try {
        const audioContent = await generateAudioFeedback(text);
        return { audioContent };
    } catch (error) {
        console.error('Error in generateAudioFeedbackAction:', error);
        return { error: 'Failed to generate audio feedback.' };
    }
}

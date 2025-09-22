
'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Award, TrendingUp, RefreshCw, Home, Sparkles, Pencil, ThumbsUp, Lightbulb, MessageSquareQuote, Volume2, Loader2, CheckCircle2, XCircle, FileText } from 'lucide-react';
import { generateAudioFeedbackAction } from '@/lib/actions';
import { useToast } from '@/hooks/use-toast';


function HeatmapTranscript({ transcript }) {
    const { toast } = useToast();
    const [isGeneratingAudio, setIsGeneratingAudio] = React.useState(false);
    const [audioUrl, setAudioUrl] = React.useState(null);

    if (!transcript || transcript.length === 0) return null;

    const getColorForScore = (score) => {
        if (score >= 90) return 'text-green-600 bg-green-500/10';
        if (score >= 80) return 'text-lime-600 bg-lime-500/10';
        if (score >= 70) return 'text-yellow-600 bg-yellow-500/10';
        if (score >= 50) return 'text-orange-600 bg-orange-500/10';
        return 'text-red-600 bg-red-500/10';
    };

    const handleListenToTranscript = async () => {
        setIsGeneratingAudio(true);
        setAudioUrl(null);
        try {
            const textToSpeak = transcript.map(t => t.word).join(' ');
            if (!textToSpeak.trim()) {
                toast({ variant: 'destructive', title: 'Empty Transcript', description: 'There is no text to generate audio for.' });
                return;
            }
            const result = await generateAudioFeedbackAction(textToSpeak);
             if (result?.audioContent) {
                const url = `data:audio/wav;base64,${result.audioContent}`;
                setAudioUrl(url);
            } else {
                 toast({ variant: 'destructive', title: 'Audio generation failed', description: result?.error || 'Could not generate audio for the transcript.' });
            }
        } catch (error) {
            console.error('Failed to generate transcript audio:', error);
            toast({ variant: 'destructive', title: 'Audio generation failed', description: error.message });
        } finally {
            setIsGeneratingAudio(false);
        }
    };

    return (
         <Card className="mt-4 bg-background/50">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex-col">
                        <CardTitle className="flex items-center gap-2 text-xl font-headline">
                            <MessageSquareQuote className="h-6 w-6 text-primary" />
                            Transcript Analysis
                        </CardTitle>
                        <CardDescription>
                            Review your speech with word-by-word pronunciation feedback.
                        </CardDescription>
                    </div>
                     <Button onClick={handleListenToTranscript} size="sm" variant="outline" disabled={isGeneratingAudio}>
                        {isGeneratingAudio ? (
                            <><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Generating...</>
                        ) : (
                             <><Volume2 className="mr-2 h-4 w-4"/>Listen to Transcript</>
                        )}
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                 {audioUrl && <audio controls autoPlay src={audioUrl} className="w-full mb-4" />}
                <div className="flex flex-wrap gap-x-1 gap-y-2 leading-relaxed">
                {transcript.map((item, index) => (
                    <span key={index} className={`px-1.5 py-0.5 rounded-md ${getColorForScore(item.pronunciationScore)}`}>
                        {item.word}
                    </span>
                ))}
                </div>
                 <div className="flex justify-end items-center gap-4 text-xs mt-4 text-muted-foreground">
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500/20 border border-red-600"></span>Needs Work</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-orange-500/20 border border-orange-600"></span>Okay</span>
                     <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-yellow-500/20 border border-yellow-600"></span>Good</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500/20 border border-green-600"></span>Excellent</span>
                </div>
            </CardContent>
        </Card>
    );
}

function WritingHeatmap({ userResponse, criteria }) {
    if (!userResponse || typeof userResponse !== 'string' || userResponse.trim() === '') return null;

    const getColorForScore = (score) => {
        if (score >= 8.0) return 'text-green-600 bg-green-500/10 border-green-500/30';
        if (score >= 7.0) return 'text-lime-600 bg-lime-500/10 border-lime-500/30';
        if (score >= 6.0) return 'text-yellow-600 bg-yellow-500/10 border-yellow-500/30';
        if (score >= 5.0) return 'text-orange-600 bg-orange-500/10 border-orange-500/30';
        return 'text-red-600 bg-red-500/10 border-red-500/30';
    };

    // Mock analysis function - in a real implementation, this would use AI analysis
    const analyzeText = (text) => {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
        const words = text.split(/\s+/).filter(w => w.trim().length > 0);
        const wordCount = words.length;
        
        // Advanced linking words and phrases
        const linkingWords = ['however', 'therefore', 'furthermore', 'moreover', 'consequently', 'nevertheless', 'in addition', 'on the other hand', 'in contrast', 'firstly', 'secondly', 'finally', 'in conclusion'];
        const sophisticatedVocab = ['demonstrate', 'indicate', 'significant', 'substantial', 'comprehensive', 'fundamental', 'considerable', 'phenomenon', 'predominantly', 'subsequently'];
        const complexStructures = ['which', 'that', 'although', 'whereas', 'provided that', 'despite', 'owing to', 'in spite of'];
        
        return sentences.map((sentence, index) => {
            const sentenceWords = sentence.trim().split(/\s+/);
            const sentenceLower = sentence.toLowerCase();
            
            // Task Response scoring (4-9 scale)
            let taskResponse = 5.0;
            if (sentenceWords.length > 15) taskResponse += 1.0; // Complex sentences
            if (linkingWords.some(word => sentenceLower.includes(word.toLowerCase()))) taskResponse += 0.5;
            if (index === 0 && sentenceLower.includes('introduction')) taskResponse += 0.5; // Good introduction
            if (index === sentences.length - 1 && sentenceLower.includes('conclusion')) taskResponse += 0.5; // Good conclusion
            
            // Coherence and Cohesion scoring
            let coherence = 5.0;
            if (index > 0) coherence += 0.5; // Not first sentence, shows progression
            if (linkingWords.some(word => sentenceLower.includes(word.toLowerCase()))) coherence += 1.5;
            if (sentence.includes(',') && sentence.includes(';')) coherence += 0.5; // Complex punctuation
            if (sentenceWords.length > 12 && sentenceWords.length < 25) coherence += 0.5; // Appropriate length
            
            // Lexical Resource scoring
            let lexical = 5.0;
            const uniqueWords = [...new Set(sentenceWords.map(w => w.toLowerCase()))];
            if (uniqueWords.length / sentenceWords.length > 0.8) lexical += 1.0; // Good vocabulary diversity
            if (sophisticatedVocab.some(word => sentenceLower.includes(word.toLowerCase()))) lexical += 1.5;
            if (sentenceWords.some(w => w.length > 8)) lexical += 0.5; // Long words
            
            // Grammatical Range and Accuracy scoring
            let grammar = 5.0;
            if (sentence.includes(',')) grammar += 0.5; // Uses commas
            if (complexStructures.some(struct => sentenceLower.includes(struct.toLowerCase()))) grammar += 1.5;
            if (sentenceWords.length > 10 && sentenceWords.length < 30) grammar += 0.5; // Appropriate complexity
            if (!sentence.match(/\b(a|an|the)\s+(a|an|the)\b/)) grammar += 0.5; // No repeated articles
            if (sentence.match(/[A-Z][a-z]+ing\b/)) grammar += 0.5; // Uses gerunds/participles
            
            // Cap scores at 9.0
            return {
                sentence: sentence.trim(),
                scores: {
                    'Task Response': Math.min(9.0, taskResponse),
                    'Coherence and Cohesion': Math.min(9.0, coherence),
                    'Lexical Resource': Math.min(9.0, lexical),
                    'Grammatical Range and Accuracy': Math.min(9.0, grammar)
                }
            };
        });
    };

    const [selectedCriterion, setSelectedCriterion] = React.useState('Task Response');
    const analysisData = analyzeText(userResponse);
    
    const criteriaList = [
        'Task Response',
        'Coherence and Cohesion', 
        'Lexical Resource',
        'Grammatical Range and Accuracy'
    ];

    return (
        <Card className="mt-4 bg-background/50">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl font-headline">
                    <Pencil className="h-6 w-6 text-primary" />
                    Writing Analysis Heatmap
                </CardTitle>
                <CardDescription>
                    Review your writing with sentence-by-sentence evaluation based on IELTS criteria.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Writing Stats */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-3 bg-secondary/50 rounded-md">
                    <div className="text-center">
                        <div className="font-semibold text-lg">{userResponse.split(/\s+/).length}</div>
                        <div className="text-xs text-muted-foreground">Words</div>
                    </div>
                    <div className="text-center">
                        <div className="font-semibold text-lg">{analysisData.length}</div>
                        <div className="text-xs text-muted-foreground">Sentences</div>
                    </div>
                    <div className="text-center">
                        <div className="font-semibold text-lg">{(userResponse.split(/\s+/).length / analysisData.length).toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">Avg Words/Sentence</div>
                    </div>
                    <div className="text-center">
                        <div className="font-semibold text-lg">{(analysisData.reduce((sum, item) => sum + Object.values(item.scores).reduce((s, v) => s + v, 0), 0) / (analysisData.length * 4)).toFixed(1)}</div>
                        <div className="text-xs text-muted-foreground">Overall Score</div>
                    </div>
                </div>

                {/* Criteria Selector */}
                <div className="flex flex-wrap gap-2">
                    <span className="text-sm font-medium text-muted-foreground mr-2">Evaluation Criteria:</span>
                    {criteriaList.map((criterion) => (
                        <Button
                            key={criterion}
                            variant={selectedCriterion === criterion ? "default" : "outline"}
                            size="sm"
                            onClick={() => setSelectedCriterion(criterion)}
                            className="text-xs"
                        >
                            {criterion}
                        </Button>
                    ))}
                </div>

                {/* Heatmap Display */}
                <div className="space-y-3">
                    {analysisData.map((item, index) => {
                        const score = item.scores[selectedCriterion];
                        return (
                            <div 
                                key={index} 
                                className={`p-3 rounded-md border transition-all duration-200 hover:shadow-md cursor-pointer ${getColorForScore(score)}`}
                                title={`Click to see all scores for this sentence`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <p className="text-sm leading-relaxed flex-1">{item.sentence}</p>
                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        <span className="text-xs font-medium px-2 py-1 rounded-full bg-background/50">
                                            {score.toFixed(1)}
                                        </span>
                                    </div>
                                </div>
                                
                                {/* Show all scores on hover */}
                                <div className="mt-2 pt-2 border-t border-current/10 opacity-0 hover:opacity-100 transition-opacity duration-200">
                                    <div className="grid grid-cols-2 gap-1 text-xs">
                                        {Object.entries(item.scores).map(([criterion, score]) => (
                                            <div key={criterion} className="flex justify-between">
                                                <span className="truncate">{criterion.split(' ')[0]}:</span>
                                                <span className="font-medium">{score.toFixed(1)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Legend */}
                <div className="flex justify-end items-center gap-4 text-xs text-muted-foreground pt-2 border-t">
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-sm bg-red-500/20 border border-red-600"></span>
                        Band 4-5
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-sm bg-orange-500/20 border border-orange-600"></span>
                        Band 5-6
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-sm bg-yellow-500/20 border border-yellow-600"></span>
                        Band 6-7
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-sm bg-lime-500/20 border border-lime-600"></span>
                        Band 7-8
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-3 h-3 rounded-sm bg-green-500/20 border border-green-600"></span>
                        Band 8-9
                    </span>
                </div>

                {/* Overall Scores Summary */}
                <div className="mt-4 p-3 bg-secondary/50 rounded-md">
                    <h4 className="font-semibold text-sm mb-2">Overall Estimated Scores</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                        {criteriaList.map((criterion) => {
                            const avgScore = analysisData.reduce((sum, item) => sum + item.scores[criterion], 0) / analysisData.length;
                            return (
                                <div key={criterion} className="flex justify-between">
                                    <span className="text-muted-foreground">{criterion}:</span>
                                    <span className="font-medium">{avgScore.toFixed(1)}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}

function QuestionFeedback({ questions }) {
  if (!questions || questions.length === 0) return null;

  const findCorrectAnswerText = (q) => {
    if (!q.options || !q.correctAnswer) return q.correctAnswer;
    const correctOpt = q.options.find(opt => opt.startsWith(q.correctAnswer));
    return correctOpt || q.correctAnswer;
  }

  return (
    <Card className="mt-4 bg-background/50">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl font-headline">
          <Pencil className="h-6 w-6 text-primary" />
          Question Breakdown
        </CardTitle>
        <CardDescription>
          Review each question to understand your performance.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Accordion type="multiple" className="w-full">
          {questions.map((q, index) => (
            <AccordionItem value={`item-${index}`} key={index}>
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                  {q.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-500" />
                  )}
                  <span className="text-left">Question {index + 1}</span>
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4">
                  <p className="font-semibold">{q.question}</p>
                  <div className="rounded-md border p-3 space-y-2">
                     <p className="text-sm"><strong>Your Answer:</strong> <span className={q.isCorrect ? 'text-green-600' : 'text-red-600'}>{q.userAnswer}</span></p>
                    {!q.isCorrect && (
                      <p className="text-sm"><strong>Correct Answer:</strong> <span className="text-green-600">{findCorrectAnswerText(q)}</span></p>
                    )}
                  </div>
                   {q.explanation && (
                    <div className="rounded-md bg-secondary p-3 space-y-2">
                      <h4 className="font-semibold text-sm">Explanation</h4>
                      <p className="text-sm text-muted-foreground">{q.explanation}</p>
                    </div>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </CardContent>
    </Card>
  )
}

function PartFeedback({ partNumber, feedback }) {
    const estBand = Number(feedback.estimatedBand);
    return (
        <div className="space-y-4">
             <div className="text-center rounded-lg bg-background/50 p-2">
                <span className="text-sm font-medium text-muted-foreground">Estimated Band for this Part: </span>
                <span className="font-bold text-lg text-primary">{Number.isFinite(estBand) ? estBand.toFixed(1) : '—'}</span>
            </div>

            {/* Audio player for listening parts */}
            {feedback.audioUrl && (
                <Card className="bg-background/50">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg font-headline">
                            <Volume2 className="h-5 w-5 text-primary" />
                            Audio for Part {partNumber}
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <audio controls src={feedback.audioUrl} className="w-full">
                            Your browser does not support the audio element.
                        </audio>
                    </CardContent>
                </Card>
            )}

            {/* Transcript for listening parts */}
            {feedback.audioTranscript && (
                <Card className="bg-background/50">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg font-headline">
                            <FileText className="h-5 w-5 text-primary" />
                            Transcript for Part {partNumber}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="prose prose-sm dark:prose-invert max-h-48 overflow-y-auto">
                        <p className="whitespace-pre-wrap">{feedback.audioTranscript}</p>
                    </CardContent>
                </Card>
            )}

            {/* Reading passage for reading parts */}
            {feedback.passageTitle && feedback.passageText && (
                <Card className="bg-background/50">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg font-headline">
                            <FileText className="h-5 w-5 text-primary" />
                            {feedback.passageTitle}
                        </CardTitle>
                        <CardDescription>Reading Passage {partNumber}</CardDescription>
                    </CardHeader>
                    <CardContent className="prose prose-sm dark:prose-invert max-h-64 overflow-y-auto">
                        <div className="whitespace-pre-wrap text-sm leading-relaxed">
                            {feedback.passageText}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Writing task for writing parts */}
            {feedback.taskPrompt && (
                <Card className="bg-background/50">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg font-headline">
                            <Pencil className="h-5 w-5 text-primary" />
                            {feedback.title || `Writing Task ${partNumber}`}
                        </CardTitle>
                        <CardDescription>
                            {feedback.wordLimit && `Word limit: ${feedback.wordLimit}`}
                            {feedback.wordCount && ` • Word count: ${feedback.wordCount} words`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="prose prose-sm dark:prose-invert">
                            <h4 className="font-semibold">Task Prompt:</h4>
                            <div className="whitespace-pre-wrap text-sm leading-relaxed border rounded-md p-3 bg-background">
                                {feedback.taskPrompt}
                            </div>
                        </div>
                        {feedback.userResponse && (
                            <div className="prose prose-sm dark:prose-invert">
                                <h4 className="font-semibold">Your Response:</h4>
                                <div className="whitespace-pre-wrap text-sm leading-relaxed border rounded-md p-3 bg-background max-h-64 overflow-y-auto">
                                    {feedback.userResponse}
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {/* Writing Analysis Heatmap for writing parts */}
            {feedback.taskPrompt && feedback.userResponse && (
                <WritingHeatmap 
                    userResponse={feedback.userResponse}
                    criteria={feedback.evaluationCriteria || []}
                />
            )}

            {/* Speaking section content */}
            {feedback.transcript && Array.isArray(feedback.transcript) && feedback.transcript.length > 0 && (
                <Card className="bg-background/50">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-lg font-headline">
                            <Volume2 className="h-5 w-5 text-primary" />
                            Speaking Part {partNumber} Analysis
                        </CardTitle>
                        <CardDescription>
                            {partNumber === '1' && 'Introduction and Interview'}
                            {partNumber === '2' && 'Individual Long Turn (Cue Card)'}
                            {partNumber === '3' && 'Two-way Discussion'}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="prose prose-sm dark:prose-invert">
                            <h4 className="font-semibold mb-2">Your Speech Transcript with Pronunciation Analysis:</h4>
                        </div>
                        <HeatmapTranscript transcript={feedback.transcript} />
                    </CardContent>
                </Card>
            )}

            {/* Question results for this part */}
            <QuestionFeedback questions={feedback.questionResults} />

            <Accordion type="single" collapsible defaultValue="item-1" className="w-full">
                <AccordionItem value="item-1">
                    <AccordionTrigger className="font-semibold">
                        <div className="flex items-center gap-2">
                            <ThumbsUp className="h-5 w-5 text-green-500"/> What Went Well
                        </div>
                    </AccordionTrigger>
                    <AccordionContent className="prose prose-sm dark:prose-invert">
                        <ul className="list-disc pl-5">{(feedback.strengths || []).map((item,i) => <li key={i}>{item}</li>)}</ul>
                    </AccordionContent>
                </AccordionItem>
                <AccordionItem value="item-2">
                    <AccordionTrigger className="font-semibold">
                        <div className="flex items-center gap-2">
                            <Lightbulb className="h-5 w-5 text-yellow-500"/> Areas for Improvement
                        </div>
                    </AccordionTrigger>
                    <AccordionContent>
                        <ul className="space-y-4">
                            {(feedback.improvementAreas || []).map((area, index) => (
                                <li key={index} className="p-3 rounded-md border bg-background/50">
                                    <h4 className="font-semibold">{area.area}</h4>
                                    <p className="text-muted-foreground">{area.feedback}</p>
                                    {area.example && (
                                        <div className="mt-2 text-xs">
                                            <span className="font-bold">Example: </span>
                                            <span className="italic text-green-600">"{area.example}"</span>
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
            
            {/* HeatmapTranscript for non-speaking parts only */}
            {feedback.transcript && !Array.isArray(feedback.transcript) && (
                <HeatmapTranscript transcript={feedback.transcript} />
            )}
        </div>
    );
}

function FeedbackDisplay({ feedback }) {
    if (!feedback) return null;
    const { toast } = useToast();
    const [isGeneratingAudio, setIsGeneratingAudio] = React.useState(false);
    const [audioUrl, setAudioUrl] = React.useState(null);

    const asText = (val) => {
        if (val == null) return '';
        if (typeof val === 'string') return val;
        if (React.isValidElement(val)) return val;
        if (Array.isArray(val)) return val.join(' ');
        try { return JSON.stringify(val); } catch { return String(val); }
    };
    
    const handleListenToFeedback = async () => {
        setIsGeneratingAudio(true);
        setAudioUrl(null);
        
        try {
            const textToSpeak = `
                Based on your response, your estimated band is ${feedback.estimatedBand}.
                Here's what went well: ${feedback.positiveFeedback}.
                Here are some areas for improvement: ${feedback.improvementAreas.map(a => `${a.area}: ${a.feedback}`).join('. ')}
            `;
            
            const result = await generateAudioFeedbackAction(textToSpeak);
            if (result?.audioContent) {
                const url = `data:audio/wav;base64,${result.audioContent}`;
                setAudioUrl(url);
            } else {
                 toast({ variant: 'destructive', title: 'Audio generation failed', description: result?.error || 'Could not generate audio feedback.' });
            }
        } catch (error) {
            console.error('Failed to generate audio feedback:', error);
            toast({ variant: 'destructive', title: 'Audio generation failed', description: error.message });
        } finally {
            setIsGeneratingAudio(false);
        }
    };

    const estBand = Number(feedback.estimatedBand);
    const hasPartWiseFeedback = feedback.partWiseFeedback && Object.values(feedback.partWiseFeedback).some(p => p !== null);

    return (
        <Card className="mt-6 bg-secondary/50">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-xl font-headline">
                        <Sparkles className="h-6 w-6 text-primary" />
                        AI Feedback Report
                    </CardTitle>
                    {!hasPartWiseFeedback && (
                        <Button onClick={handleListenToFeedback} size="sm" variant="outline" disabled={isGeneratingAudio}>
                            {isGeneratingAudio ? (
                                <><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Generating...</>
                            ) : (
                                <><Volume2 className="mr-2 h-4 w-4"/>Listen to Feedback</>
                            )}
                        </Button>
                    )}
                </div>
                <CardDescription>
                    Here's a detailed breakdown of your performance. 
                    {!hasPartWiseFeedback && `Estimated Band: `}
                    <span className="font-bold text-primary">{!hasPartWiseFeedback && (Number.isFinite(estBand) ? estBand.toFixed(1) : '—')}</span>
                </CardDescription>
                 {audioUrl && <audio controls autoPlay src={audioUrl} className="w-full mt-4" />}
            </CardHeader>
            <CardContent>
                {hasPartWiseFeedback ? (
                    <Tabs defaultValue="summary" className="w-full">
                        <TabsList className={`grid w-full ${
                            Object.keys(feedback.partWiseFeedback).length === 4 
                                ? 'grid-cols-5' 
                                : Object.keys(feedback.partWiseFeedback).length === 3 
                                    ? 'grid-cols-4' 
                                    : 'grid-cols-4'
                        }`}>
                            <TabsTrigger value="summary">
                                Summary
                            </TabsTrigger>
                            {Object.keys(feedback.partWiseFeedback).map((partKey, i) => (
                                <TabsTrigger key={partKey} value={partKey} disabled={!feedback.partWiseFeedback[partKey]}>
                                    Part {i + 1}
                                </TabsTrigger>
                            ))}
                        </TabsList>
                        
                        <TabsContent value="summary">
                            <div className="space-y-6">
                                <div className="text-center rounded-lg bg-background/50 p-4">
                                    <span className="text-sm font-medium text-muted-foreground">Overall Estimated Band: </span>
                                    <span className="font-bold text-2xl text-primary">{Number.isFinite(estBand) ? estBand.toFixed(1) : '—'}</span>
                                </div>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {Object.entries(feedback.partWiseFeedback).map(([partKey, partFeedback]) => {
                                        if (!partFeedback) return null;
                                        const partNumber = partKey.replace('part', '');
                                        const partBand = Number(partFeedback.estimatedBand);
                                        const correctAnswers = partFeedback.questionResults?.filter(q => q.isCorrect).length || 0;
                                        const totalQuestions = partFeedback.questionResults?.length || 0;
                                        const partScore = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
                                        
                                        // Determine part title based on type
                                        let partTitle = `Part ${partNumber}`;
                                        let partInfo = null;
                                        
                                        if (partFeedback.passageTitle) {
                                            partTitle = partFeedback.passageTitle;
                                        } else if (partFeedback.audioTranscript) {
                                            partTitle = `Listening Section ${partNumber}`;
                                        } else if (partFeedback.title || partFeedback.taskPrompt) {
                                            partTitle = partFeedback.title || `Writing Task ${partNumber}`;
                                            if (partFeedback.wordCount) {
                                                partInfo = `${partFeedback.wordCount} words`;
                                            }
                                        } else if (partFeedback.transcript && Array.isArray(partFeedback.transcript)) {
                                            // Speaking part
                                            if (partNumber === '1') {
                                                partTitle = 'Part 1: Introduction & Interview';
                                            } else if (partNumber === '2') {
                                                partTitle = 'Part 2: Individual Long Turn';
                                            } else if (partNumber === '3') {
                                                partTitle = 'Part 3: Two-way Discussion';
                                            }
                                            
                                            // Calculate transcript length for speaking
                                            const transcriptLength = partFeedback.transcript.length;
                                            if (transcriptLength > 0) {
                                                partInfo = `${transcriptLength} words spoken`;
                                            }
                                        }
                                        
                                        return (
                                            <Card key={partKey} className="p-4 bg-background/50">
                                                <h3 className="font-semibold text-lg mb-2 line-clamp-2" title={partTitle}>
                                                    {partTitle}
                                                </h3>
                                                <div className="space-y-2">
                                                    {/* Show score only for reading/listening */}
                                                    {totalQuestions > 0 && (
                                                        <div className="flex justify-between">
                                                            <span className="text-sm text-muted-foreground">Score:</span>
                                                            <span className="font-medium">{partScore}%</span>
                                                        </div>
                                                    )}
                                                    <div className="flex justify-between">
                                                        <span className="text-sm text-muted-foreground">Band:</span>
                                                        <span className="font-medium">{Number.isFinite(partBand) ? partBand.toFixed(1) : '—'}</span>
                                                    </div>
                                                    {/* Show correct answers for reading/listening */}
                                                    {totalQuestions > 0 && (
                                                        <div className="flex justify-between">
                                                            <span className="text-sm text-muted-foreground">Correct:</span>
                                                            <span className="font-medium">{correctAnswers}/{totalQuestions}</span>
                                                        </div>
                                                    )}
                                                    {/* Show additional info for writing/speaking */}
                                                    {partInfo && (
                                                        <div className="flex justify-between">
                                                            <span className="text-sm text-muted-foreground">
                                                                {partInfo.includes('words spoken') ? 'Speech:' : 'Words:'}
                                                            </span>
                                                            <span className="font-medium">{partInfo}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </Card>
                                        );
                                    })}
                                </div>
                            </div>
                        </TabsContent>
                        
                        {Object.entries(feedback.partWiseFeedback).map(([partKey, partFeedback]) => (
                            partFeedback && (
                                <TabsContent key={partKey} value={partKey}>
                                    <PartFeedback partNumber={partKey.replace('part', '')} feedback={partFeedback} />
                                </TabsContent>
                            )
                        ))}
                    </Tabs>
                ) : (
                    <>
                        <HeatmapTranscript transcript={feedback.transcript} />
                        <QuestionFeedback questions={feedback.questionResults} />

                        {feedback.audioTranscript && (
                          <Card className="mt-4 bg-background/50">
                            <CardHeader>
                              <CardTitle className="flex items-center gap-2 text-xl font-headline">
                                <FileText className="h-6 w-6 text-primary" />
                                Listening Transcript
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="prose prose-sm dark:prose-invert max-h-48 overflow-y-auto">
                              <p>{feedback.audioTranscript}</p>
                            </CardContent>
                          </Card>
                        )}

                        <Accordion type="single" collapsible defaultValue="item-1" className="w-full mt-4">
                            <AccordionItem value="item-1">
                                <AccordionTrigger className="font-semibold text-lg">
                                    <div className="flex items-center gap-2">
                                        <ThumbsUp className="h-5 w-5 text-green-500"/> What Went Well
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent className="prose prose-sm dark:prose-invert">
                                   {Array.isArray(feedback.strengths) 
                                       ? <ul className="list-disc pl-5">{(feedback.strengths).map((item,i) => <li key={i}>{asText(item)}</li>)}</ul> 
                                       : <p>{asText(feedback.positiveFeedback)}</p>}
                                </AccordionContent>
                            </AccordionItem>
                            <AccordionItem value="item-2">
                                <AccordionTrigger className="font-semibold text-lg">
                                   <div className="flex items-center gap-2">
                                        <Lightbulb className="h-5 w-5 text-yellow-500"/> Areas for Improvement
                                    </div>
                                </AccordionTrigger>
                                <AccordionContent>
                                    <ul className="space-y-4">
                                        {(Array.isArray(feedback.improvementAreas) ? feedback.improvementAreas : []).map((area, index) => (
                                            <li key={index} className="p-3 rounded-md border bg-background/50">
                                                <h4 className="font-semibold">{area.area}</h4>
                                                <p className="text-muted-foreground">{asText(area.feedback)}</p>
                                                {area.example && (
                                                    <div className="mt-2 text-xs">
                                                        <span className="font-bold">Example: </span>
                                                        <span className="italic text-green-600">"{asText(area.example)}"</span>
                                                    </div>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                </AccordionContent>
                            </AccordionItem>
                            {asText(feedback.modelAnswer) && (
                                <AccordionItem value="item-3">
                                    <AccordionTrigger className="font-semibold text-lg">
                                        <div className="flex items-center gap-2">
                                            <Pencil className="h-5 w-5 text-blue-500"/> Model Answer
                                        </div>
                                    </AccordionTrigger>
                                    <AccordionContent className="prose prose-sm dark:prose-invert border-l-4 border-primary pl-4">
                                        <p>{asText(feedback.modelAnswer)}</p>
                                    </AccordionContent>
                                </AccordionItem>
                            )}
                        </Accordion>
                    </>
                )}
            </CardContent>
        </Card>
    );
}


export function PracticeResults({ result, onTryAgain, onNewSession }) {
    const { scorePercent, predictedBand, nextDifficulty, feedback, lastSection } = result || {};
    const safePredBand = Number.isFinite(Number(predictedBand)) ? Number(predictedBand) : 0;
    const safeScore = Number.isFinite(Number(scorePercent)) ? Number(scorePercent) : 0;

  const getFeedbackMessage = () => {
    if (scorePercent >= 85) return "Excellent work! You're ready for a greater challenge.";
    if (scorePercent >= 60) return "Good job! You're making steady progress.";
    if (scorePercent >= 40) return "You're on the right track. A little more practice will help.";
    return "Don't worry, practice is key. Let's review and try again.";
  };

  return (
    <div className="flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl">
        <CardHeader className="text-center">
          <Award className="mx-auto h-16 w-16 text-yellow-500 mb-4" />
          <CardTitle className="text-3xl font-headline">Practice Complete!</CardTitle>
          <CardDescription>{getFeedbackMessage()}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 bg-secondary rounded-lg text-center">
              <p className="text-sm text-muted-foreground">Your Score</p>
              <p className="text-4xl font-bold text-primary">{safeScore}%</p>
            </div>
            <div className="p-4 bg-secondary rounded-lg text-center">
              <p className="text-sm text-muted-foreground">New Predicted Band</p>
              <p className="text-4xl font-bold text-primary">{safePredBand.toFixed(1)}</p>
            </div>
          </div>
          <div className="flex items-center justify-center gap-2 text-muted-foreground mt-4">
             <TrendingUp className="h-5 w-5"/>
             <span>Your next session will be at <strong>{nextDifficulty}</strong> difficulty.</span>
          </div>
          
          <FeedbackDisplay feedback={feedback} />

        </CardContent>
        <CardFooter className="flex flex-col sm:flex-row gap-2 justify-center mt-6">
            <Button onClick={onNewSession} variant="outline">
                <Home className="mr-2 h-4 w-4"/>
                Back to Practice Hub
            </Button>
            <Button onClick={() => onTryAgain(lastSection)}>
                <RefreshCw className="mr-2 h-4 w-4"/>
                Practice This Section Again
            </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

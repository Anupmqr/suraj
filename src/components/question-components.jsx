import * as React from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function QuestionCard({ question, index, children, className = "" }) {
  return (
    <div className={`space-y-2 rounded-lg border p-4 ${className}`}>
      <p className="font-medium">{index + 1}. {question}</p>
      {children}
    </div>
  );
}

export function MCQQuestion({ options, questionIndex, onAnswerChange }) {
  const currentOptions = Array.isArray(options) ? options : [];
  return (
    <RadioGroup onValueChange={(value) => onAnswerChange(questionIndex, value)}>
      {currentOptions.map((opt, i) => (
        <div key={i} className="flex items-center space-x-2">
          <RadioGroupItem value={opt} id={`q${questionIndex}-opt${i}`} />
          <Label htmlFor={`q${questionIndex}-opt${i}`}>{opt}</Label>
        </div>
      ))}
    </RadioGroup>
  );
}

export function TextQuestion({ placeholder = "Your answer...", rows = 3, questionIndex, onAnswerChange, value = "" }) {
  return (
    <Textarea 
      placeholder={placeholder}
      rows={rows}
      value={value}
      onChange={(e) => onAnswerChange(questionIndex, e.target.value)}
    />
  );
}

export function MixedQuestion({ question, index, onAnswerChange, value = "" }) {
  const qText =
    typeof question === 'string'
      ? question
      : (question?.question ?? question?.prompt ?? 'Question');
  const options = Array.isArray(question?.options) ? question.options : [];
  return (
    <QuestionCard question={qText} index={index}>
      {options.length > 0 ? (
        <MCQQuestion
          options={options}
          questionIndex={index}
          onAnswerChange={onAnswerChange}
        />
      ) : (
        <TextQuestion
          placeholder="Your answer..."
          questionIndex={index}
          onAnswerChange={onAnswerChange}
          value={value}
        />
      )}
    </QuestionCard>
  );
}
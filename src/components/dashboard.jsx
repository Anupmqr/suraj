'use client';

import * as React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Target, Ear, BookOpen, Pencil, Mic, Flame } from 'lucide-react';
import { useRouter } from 'next/navigation';

function SectionCard({ section }) {
    const router = useRouter();
    const { title, icon: Icon, predictedBand, targetBand, history } = section;
    
    const progress = targetBand > 0 ? (predictedBand / targetBand) * 100 : 0;

    return (
        <Card>
            <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Icon className="h-6 w-6 text-primary" />
                        <CardTitle className="text-lg">{title}</CardTitle>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => router.push('/practice')}>Practice</Button>
                </div>
            </CardHeader>
            <CardContent className="space-y-3">
                <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold">{predictedBand.toFixed(1)}</span>
                    <span className="text-sm text-muted-foreground">/ {targetBand.toFixed(1)} Target</span>
                </div>
                <Progress value={progress} />
                <div className="h-16 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                         <LineChart data={history}>
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: 'hsl(var(--background))',
                                    borderColor: 'hsl(var(--border))',
                                    fontSize: '12px',
                                    padding: '2px 8px',
                                }}
                                labelStyle={{ display: 'none' }}
                                wrapperStyle={{ outline: 'none' }}
                            />
                            <Line type="monotone" dataKey="score" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 2 }} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </CardContent>
        </Card>
    )
}

export function Dashboard({ dashboardData, history }) {
  const router = useRouter();

  if (!dashboardData) {
      return (
           <div className="flex flex-col items-center justify-center text-center">
                <p className="font-medium">No dashboard data yet.</p>
                <p className="text-sm text-muted-foreground">Complete a practice session to see your progress.</p>
                <Button className="mt-4" onClick={() => router.push('/practice')}>Start Practice</Button>
            </div>
      )
  }

  const { targetScores, sectionDetails, overallPredicted, streak } = dashboardData;
  const overallTarget = targetScores?.overall || 0;
  const overallProgress = overallTarget > 0 ? (overallPredicted / overallTarget) * 100 : 0;
  
  const sections = [
      { title: 'Listening', icon: Ear, ...sectionDetails.listening },
      { title: 'Reading', icon: BookOpen, ...sectionDetails.reading },
      { title: 'Writing', icon: Pencil, ...sectionDetails.writing },
      { title: 'Speaking', icon: Mic, ...sectionDetails.speaking },
  ];

  return (
    <div className="flex flex-col space-y-6">
      <header>
        <h1 className="text-3xl font-bold font-headline">Dashboard</h1>
        <p className="text-muted-foreground">Welcome back! Here's your progress overview.</p>
      </header>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
            <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                    <Target className="h-8 w-8 text-primary" />
                    <CardTitle>Overall Readiness</CardTitle>
                </div>
            </CardHeader>
            <CardContent className="space-y-2">
                <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold">{overallPredicted.toFixed(1)}</span>
                    <span className="text-sm text-muted-foreground">/ {overallTarget.toFixed(1)} Target</span>
                </div>
                <Progress value={overallProgress} />
                <p className="text-sm text-muted-foreground pt-2">This is your average predicted band score.</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader className="pb-4">
                <div className="flex items-center gap-3">
                    <Flame className="h-8 w-8 text-orange-500" />
                    <CardTitle>Day Streak</CardTitle>
                </div>
            </CardHeader>
            <CardContent className="space-y-2">
                 <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold">{streak}</span>
                    <span className="text-muted-foreground">day{streak !== 1 && 's'}</span>
                </div>
                 <div className="h-[28px]"></div>
                <p className="text-sm text-muted-foreground">Practice every day to keep your streak going!</p>
            </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {sections.map(section => (
            <SectionCard key={section.title} section={section} />
        ))}
      </div>

      <Card>
          <CardHeader>
            <CardTitle>Full Test History</CardTitle>
            <CardDescription>Your scores from full test simulations.</CardDescription>
          </CardHeader>
          <CardContent className="h-[250px] w-full">
            <ResponsiveContainer>
              {history && history.length > 0 ? (
                <BarChart data={history} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                  <XAxis dataKey="date" fontSize={12} tickLine={false} axisLine={false}/>
                  <YAxis domain={[4, 9]} fontSize={12} tickLine={false} axisLine={false}/>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--background))',
                      borderColor: 'hsl(var(--border))'
                    }}
                  />
                  <Bar dataKey="score" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              ) : (
                <div className="flex h-full flex-col items-center justify-center text-center">
                    <p className="font-medium">No full test history yet.</p>
                    <p className="text-sm text-muted-foreground">Complete a full test simulation to track your overall progress.</p>
                     <Button className="mt-4" onClick={() => router.push('/test')}>Take a Full Test</Button>
                </div>
              )}
            </ResponsiveContainer>
          </CardContent>
        </Card>
    </div>
  );
}

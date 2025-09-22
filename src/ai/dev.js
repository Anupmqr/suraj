import { config } from 'dotenv';
config();

// This file can be used to manually test AI flows during development.
// For example:
// import { providePersonalizedFeedback } from './flows/provide-personalized-feedback.js';
//
// async function testFeedback() {
//   const feedback = await providePersonalizedFeedback({
//     question: 'Describe your hometown.',
//     userResponse: 'My hometown is a place where I was born. It is very nice.',
//     section: 'speaking',
//     targetBand: 7.5,
//   });
//   console.log(JSON.stringify(feedback, null, 2));
// }
//
// testFeedback();
